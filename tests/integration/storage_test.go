package integration_test

import (
	"time"
	"uuid"

	"github.com/jackc/pgx/v5"
	"google.golang.org/genproto/googleapis/type/date"

	"github.com/samuraivf/habit/internal/domain/period"
	habitv1 "github.com/samuraivf/habit/internal/gen/habit/v1"
)

func (s *Suite) storedEntries(boardID string) int {
	var count int

	s.Require().NoError(s.db.QueryRow(
		s.T().Context(),
		`SELECT COUNT(*) FROM entry WHERE board_id = $1`,
		boardID,
	).Scan(&count))

	return count
}

type storedBoard struct {
	name     string
	version  int64
	archived bool
}

func (s *Suite) storedBoard(boardID string) storedBoard {
	var board storedBoard

	s.Require().NoError(s.db.QueryRow(
		s.T().Context(),
		`SELECT name, version, archived_at IS NOT NULL FROM board WHERE id = $1`,
		boardID,
	).Scan(&board.name, &board.version, &board.archived))

	return board
}

func (s *Suite) storedTimezone(c *client) string {
	var timezone string

	s.Require().NoError(s.db.QueryRow(
		s.T().Context(),
		`SELECT timezone FROM workspace WHERE id = $1`,
		c.currentSession().GetWorkspace().GetId(),
	).Scan(&timezone))

	return timezone
}

func (s *Suite) storedOperations(c *client) int {
	var count int

	s.Require().NoError(s.db.QueryRow(
		s.T().Context(),
		`SELECT COUNT(*) FROM operation_receipt WHERE workspace_id = $1`,
		c.currentSession().GetWorkspace().GetId(),
	).Scan(&count))

	return count
}

func (s *Suite) ageOperation(requestID string, age time.Duration) {
	tag, err := s.db.Exec(
		s.T().Context(),
		`UPDATE operation_receipt SET created_at = $2 WHERE request_id = $1`,
		requestID,
		time.Now().Add(-age),
	)
	s.Require().NoError(err)
	s.Require().Equal(int64(1), tag.RowsAffected())
}

func (s *Suite) operationStored(requestID string) bool {
	var stored bool

	s.Require().NoError(s.db.QueryRow(
		s.T().Context(),
		`SELECT EXISTS (SELECT 1 FROM operation_receipt WHERE request_id = $1)`,
		requestID,
	).Scan(&stored))

	return stored
}

func (s *Suite) startTargetsOn(boardID string, day time.Time) {
	_, err := s.db.Exec(
		s.T().Context(),
		`UPDATE target SET starts_on = $2 WHERE board_id = $1`,
		boardID,
		day,
	)
	s.Require().NoError(err)
}

type storedEntry struct {
	amount  int64
	day     string
	version int64
}

func (s *Suite) storedEntry(entryID string) storedEntry {
	var entry storedEntry

	s.Require().NoError(s.db.QueryRow(
		s.T().Context(),
		`SELECT amount, activity_date::TEXT, version FROM entry WHERE id = $1`,
		entryID,
	).Scan(&entry.amount, &entry.day, &entry.version))

	return entry
}

func (s *Suite) storedTargetStarts(boardID string) []time.Time {
	rows, err := s.db.Query(
		s.T().Context(),
		`SELECT starts_on FROM target WHERE board_id = $1 ORDER BY starts_on`,
		boardID,
	)
	s.Require().NoError(err)

	starts, err := pgx.CollectRows(rows, pgx.RowTo[time.Time])
	s.Require().NoError(err)

	return starts
}

func (s *Suite) storedDays(entries []*habitv1.Entry) []string {
	days := make([]string, 0, len(entries))

	for _, entry := range entries {
		days = append(days, s.storedEntry(entry.GetId()).day)
	}

	return days
}

func (s *Suite) storeTarget(boardID string, startsOn *date.Date, target *habitv1.Target) {
	_, err := s.db.Exec(
		s.T().Context(),
		`INSERT INTO target (workspace_id, board_id, starts_on, period, amount, created_at, updated_at)
		SELECT workspace_id, id, $2, $3, $4, now(), now() FROM board WHERE id = $1`,
		boardID,
		isoDate(startsOn),
		storedPeriods[target.GetPeriod()],
		target.GetAmount(),
	)
	s.Require().NoError(err)
}

var storedPeriods = map[habitv1.Period]string{
	habitv1.Period_PERIOD_DAY:   string(period.Day),
	habitv1.Period_PERIOD_WEEK:  string(period.Week),
	habitv1.Period_PERIOD_MONTH: string(period.Month),
	habitv1.Period_PERIOD_YEAR:  string(period.Year),
}

func (s *Suite) TestDeletingAnAccountRemovesItsWorkspaceData() {
	owner := s.signIn()
	request := newBoard()
	request.Target = &habitv1.Target{Period: habitv1.Period_PERIOD_WEEK, Amount: 5 * tenth}
	board := owner.createBoardWith(request)

	owner.recordToday(board)

	workspaceID := owner.currentSession().GetWorkspace().GetId()

	_, err := s.db.Exec(
		s.T().Context(),
		`DELETE FROM account WHERE id = (SELECT account_id FROM workspace WHERE id = $1)`,
		workspaceID,
	)
	s.Require().NoError(err)

	var remaining int

	s.Require().NoError(s.db.QueryRow(
		s.T().Context(),
		`SELECT
			(SELECT COUNT(*) FROM workspace WHERE id = $1)
			+ (SELECT COUNT(*) FROM session WHERE workspace_id = $1)
			+ (SELECT COUNT(*) FROM board WHERE workspace_id = $1)
			+ (SELECT COUNT(*) FROM entry WHERE workspace_id = $1)
			+ (SELECT COUNT(*) FROM target WHERE workspace_id = $1)
			+ (SELECT COUNT(*) FROM operation_receipt WHERE workspace_id = $1)`,
		workspaceID,
	).Scan(&remaining))
	s.Require().Zero(remaining)
}

func (s *Suite) TestSigningInRemovesExpiredSessionsOfItsWorkspace() {
	owner := s.signIn()
	workspaceID := owner.currentSession().GetWorkspace().GetId()

	_, err := s.db.Exec(
		s.T().Context(),
		`INSERT INTO session (token_hash, workspace_id, csrf_token, expires_at, created_at, updated_at)
		VALUES ('\x00', $1, 'expired', now() - INTERVAL '1 day', now(), now())`,
		workspaceID,
	)
	s.Require().NoError(err)

	s.signIn()
	s.Require().Equal(1, s.expiredSessions(workspaceID))

	s.signInAs(owner.subject, "UTC")
	s.Require().Zero(s.expiredSessions(workspaceID))
	owner.currentSession()
}

func (s *Suite) expiredSessions(workspaceID string) int {
	var expired int

	s.Require().NoError(s.db.QueryRow(
		s.T().Context(),
		`SELECT COUNT(*) FROM session WHERE workspace_id = $1 AND expires_at <= now()`,
		workspaceID,
	).Scan(&expired))

	return expired
}

func (s *Suite) TestRecordingRemovesOnlyItsWorkspacesOldOperations() {
	owner, stranger := s.signIn(), s.signIn()
	board, strangersBoard := owner.createBoard(), stranger.createBoard()
	expired, recent, foreign := uuid.NewV4().String(), uuid.NewV4().String(), uuid.NewV4().String()

	_, err := owner.record(board, expired)
	s.Require().NoError(err)

	_, err = owner.record(board, recent)
	s.Require().NoError(err)

	_, err = stranger.record(strangersBoard, foreign)
	s.Require().NoError(err)

	s.ageOperation(expired, 25*time.Hour)
	s.ageOperation(recent, 23*time.Hour)
	s.ageOperation(foreign, 25*time.Hour)

	owner.recordToday(board)

	s.Require().False(s.operationStored(expired))
	s.Require().True(s.operationStored(recent))
	s.Require().True(s.operationStored(foreign))

	_, err = owner.record(board, recent)
	s.Require().NoError(err)
	s.Require().Equal(3, s.storedEntries(board.GetId()))
}
