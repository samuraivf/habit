package integration_test

import (
	"errors"
	"sync"
	"time"
	"uuid"

	"connectrpc.com/connect/v2"
	"google.golang.org/genproto/googleapis/type/date"

	habitv1 "github.com/samuraivf/habit/internal/gen/habit/v1"
)

func (s *Suite) TestRetriedClickAddsOneEntryAndASecondClickAddsAnother() {
	owner := s.signIn()
	board := owner.createBoard()
	requestID := uuid.NewV4().String()

	first, err := owner.record(board, requestID)
	s.Require().NoError(err)

	retried, err := owner.record(board, requestID)
	s.Require().NoError(err)
	s.Require().Equal(first.GetId(), retried.GetId())
	s.Require().Equal(1, s.storedEntries(board.GetId()))

	owner.recordToday(board)

	s.Require().Equal(2, s.storedEntries(board.GetId()))
	s.Require().Len(owner.entriesToday(board.GetId()), 2)
}

func (s *Suite) TestConcurrentRetriesOfOneClickAddOneEntry() {
	owner := s.signIn()
	board := owner.createBoard()
	requestID := uuid.NewV4().String()
	ids := make([]string, 8)
	failures := make([]error, len(ids))

	var group sync.WaitGroup

	for index := range ids {
		group.Go(func() {
			entry, err := owner.record(board, requestID)

			ids[index], failures[index] = entry.GetId(), err
		})
	}

	group.Wait()

	s.Require().NoError(errors.Join(failures...))

	for _, id := range ids {
		s.Require().Equal(ids[0], id)
	}

	s.Require().Equal(1, s.storedEntries(board.GetId()))
	s.Require().Equal(2, s.storedOperations(owner))
}

func (s *Suite) TestConcurrentClicksAreAllRecorded() {
	owner := s.signIn()
	board := owner.createBoard()
	failures := make([]error, 8)

	var group sync.WaitGroup

	for index := range failures {
		group.Go(func() {
			_, failures[index] = owner.record(board, uuid.NewV4().String())
		})
	}

	group.Wait()

	s.Require().NoError(errors.Join(failures...))
	s.Require().Equal(8, s.storedEntries(board.GetId()))
}

func (s *Suite) TestReusedRequestWithDifferentInputIsRejected() {
	owner := s.signIn()
	first := owner.createBoard()
	second := owner.createBoard()
	requestID := uuid.NewV4().String()

	_, err := owner.record(first, requestID)
	s.Require().NoError(err)

	_, err = owner.record(second, requestID)
	s.requireCode(connect.CodeInvalidArgument, err)
	s.Require().Zero(s.storedEntries(second.GetId()))

	reused := newBoard()
	reused.RequestId = requestID

	_, err = owner.boards.CreateBoard(s.T().Context(), reused)
	s.Require().NoError(err)
}

func (s *Suite) TestRecordingRejectsInvalidDaysAndAmounts() {
	owner := s.signIn()
	board := owner.createBoard()

	for name, change := range map[string]func(*habitv1.CreateEntryRequest){
		"tomorrow":                 func(r *habitv1.CreateEntryRequest) { r.Date = owner.day(1) },
		"zero amount":              func(r *habitv1.CreateEntryRequest) { r.Amount = 0 },
		"missing date":             func(r *habitv1.CreateEntryRequest) { r.Date = nil },
		"February 30":              func(r *habitv1.CreateEntryRequest) { r.Date = &date.Date{Year: 2026, Month: 2, Day: 30} },
		"year beyond the calendar": func(r *habitv1.CreateEntryRequest) { r.Date = &date.Date{Year: 6_000_000, Month: 1, Day: 1} },
		"malformed request ID":     func(r *habitv1.CreateEntryRequest) { r.RequestId = "click" },
	} {
		s.Run(name, func() {
			request := &habitv1.CreateEntryRequest{
				RequestId: uuid.NewV4().String(),
				BoardId:   board.GetId(),
				Amount:    tenth,
				Date:      owner.today(),
			}
			change(request)

			_, err := owner.entries.CreateEntry(s.T().Context(), request)
			s.requireCode(connect.CodeInvalidArgument, err)
		})
	}

	s.Require().Zero(s.storedEntries(board.GetId()))
}

func (s *Suite) TestRecordingAfterABoardEditUsesTheNewClickAmount() {
	owner := s.signIn()
	board := owner.createBoard()
	before := owner.recordToday(board)
	amount := int64(3 * tenth)

	updated, err := owner.boards.UpdateBoard(s.T().Context(), &habitv1.UpdateBoardRequest{
		Id:          board.GetId(),
		Version:     board.GetVersion(),
		ClickAmount: &amount,
	})
	s.Require().NoError(err)

	after := owner.recordToday(updated.GetBoard())

	s.Require().Equal(int64(tenth), s.storedEntry(before.GetId()).amount)
	s.Require().Equal(amount, s.storedEntry(after.GetId()).amount)
}

func (s *Suite) TestTodayFollowsTheWorkspaceTimezone() {
	east := s.signInFrom("Pacific/Kiritimati")
	west := s.signInFrom("Pacific/Pago_Pago")
	eastBoard := east.createBoard()
	westBoard := west.createBoard()

	s.withinOneDay(func() {
		_, err := east.recordOn(eastBoard, uuid.NewV4().String(), east.today())
		s.Require().NoError(err)

		_, err = west.recordOn(westBoard, uuid.NewV4().String(), west.today())
		s.Require().NoError(err)

		_, err = west.recordOn(westBoard, uuid.NewV4().String(), east.today())
		s.requireCode(connect.CodeInvalidArgument, err)
	}, east, west)
}

func (s *Suite) TestCorrectionChangesTheAmountAndRemovalDeletesTheEntry() {
	owner := s.signIn()
	board := owner.createBoard()
	entry := owner.recordToday(board)
	corrected := int64(2_500)

	updated, err := owner.entries.UpdateEntry(s.T().Context(), &habitv1.UpdateEntryRequest{
		Id:      entry.GetId(),
		BoardId: board.GetId(),
		Version: entry.GetVersion(),
		Amount:  corrected,
	})
	s.Require().NoError(err)

	s.Require().Equal(corrected, updated.GetEntry().GetAmount())
	s.Require().Equal(entry.GetDate().String(), updated.GetEntry().GetDate().String())
	s.Require().WithinDuration(time.Now(), entry.GetCreateTime().AsTime(), time.Minute)
	s.Require().Equal(entry.GetCreateTime().AsTime(), updated.GetEntry().GetCreateTime().AsTime())
	s.Require().Equal(entry.GetVersion()+1, updated.GetEntry().GetVersion())
	s.Require().Equal(corrected, s.storedEntry(entry.GetId()).amount)
	s.Require().Len(owner.entriesToday(board.GetId()), 1)

	_, err = owner.entries.DeleteEntry(s.T().Context(), &habitv1.DeleteEntryRequest{
		Id:      entry.GetId(),
		BoardId: board.GetId(),
		Version: updated.GetEntry().GetVersion(),
	})
	s.Require().NoError(err)
	s.Require().Zero(s.storedEntries(board.GetId()))
}

func (s *Suite) TestConcurrentRemovalsOfOneEntryReportItAsGone() {
	owner := s.signIn()
	board := owner.createBoard()
	entry := owner.recordToday(board)
	results := make([]error, 2)

	var group sync.WaitGroup

	for index := range results {
		group.Go(func() {
			_, results[index] = owner.entries.DeleteEntry(s.T().Context(), &habitv1.DeleteEntryRequest{
				Id:      entry.GetId(),
				BoardId: board.GetId(),
				Version: entry.GetVersion(),
			})
		})
	}

	group.Wait()

	winner, loser := winnerAndLoser(results)

	s.Require().NoError(results[winner])
	s.requireCode(connect.CodeNotFound, results[loser])
	s.Require().Zero(s.storedEntries(board.GetId()))
}

func (s *Suite) TestStaleEntryVersionIsRejected() {
	owner := s.signIn()
	board := owner.createBoard()
	entry := owner.recordToday(board)
	corrected := int64(250)

	_, err := owner.entries.UpdateEntry(s.T().Context(), &habitv1.UpdateEntryRequest{
		Id:      entry.GetId(),
		BoardId: board.GetId(),
		Version: entry.GetVersion(),
		Amount:  corrected,
	})
	s.Require().NoError(err)

	_, err = owner.entries.DeleteEntry(s.T().Context(), &habitv1.DeleteEntryRequest{
		Id:      entry.GetId(),
		BoardId: board.GetId(),
		Version: entry.GetVersion(),
	})
	s.requireCode(connect.CodeAborted, err)
	s.Require().Equal(corrected, s.storedEntry(entry.GetId()).amount)
}

func (s *Suite) TestRetryAfterRemovalDoesNotReportTheRemovedEntry() {
	owner := s.signIn()
	board := owner.createBoard()
	requestID := uuid.NewV4().String()

	entry, err := owner.record(board, requestID)
	s.Require().NoError(err)

	_, err = owner.entries.DeleteEntry(s.T().Context(), &habitv1.DeleteEntryRequest{
		Id:      entry.GetId(),
		BoardId: board.GetId(),
		Version: entry.GetVersion(),
	})
	s.Require().NoError(err)

	_, err = owner.record(board, requestID)
	s.requireCode(connect.CodeNotFound, err)
	s.Require().Zero(s.storedEntries(board.GetId()))
}

func (s *Suite) TestEntryPagesCoverEveryEntryOnce() {
	owner := s.signIn()
	board := owner.createBoard()
	recorded := make(map[string]bool)
	day := &date.Date{Year: 2026, Month: 3, Day: 10}

	for range 5 {
		entry, err := owner.recordOn(board, uuid.NewV4().String(), day)
		s.Require().NoError(err)

		recorded[entry.GetId()] = false
	}

	token := ""

	for {
		response, err := owner.entries.ListEntries(s.T().Context(), &habitv1.ListEntriesRequest{
			BoardId: board.GetId(),
			Dates:   &habitv1.DateRange{Start: day, End: day},
			Page:    &habitv1.PageRequest{PageSize: 2, PageToken: token},
		})
		s.Require().NoError(err)

		for _, entry := range response.GetEntries() {
			seen, ok := recorded[entry.GetId()]
			s.Require().True(ok)
			s.Require().False(seen)

			recorded[entry.GetId()] = true
		}

		token = response.GetPage().GetNextPageToken()
		if token == "" {
			break
		}
	}

	for id, seen := range recorded {
		s.Require().True(seen, id)
	}
}

func (s *Suite) TestDateRangesMustBeOrderedAndShort() {
	owner := s.signIn()
	board := owner.createBoard()

	for name, dates := range map[string]*habitv1.DateRange{
		"reversed": {
			Start: &date.Date{Year: 2026, Month: 3, Day: 2},
			End:   &date.Date{Year: 2026, Month: 3, Day: 1},
		},
		"longer than 53 weeks": {
			Start: &date.Date{Year: 2024, Month: 1, Day: 1},
			End:   &date.Date{Year: 2025, Month: 1, Day: 6},
		},
		"beyond the calendar": {
			Start: &date.Date{Year: 6_000_000, Month: 1, Day: 1},
			End:   &date.Date{Year: 6_000_000, Month: 1, Day: 2},
		},
	} {
		s.Run(name, func() {
			_, err := owner.entries.SummarizeEntries(s.T().Context(), &habitv1.SummarizeEntriesRequest{
				BoardId: board.GetId(),
				Dates:   dates,
			})
			s.requireCode(connect.CodeInvalidArgument, err)
		})
	}
}

func (s *Suite) TestDateRangesCoverTheProgressGrid() {
	owner := s.signIn()
	board := owner.createBoard()

	_, err := owner.entries.SummarizeEntries(s.T().Context(), &habitv1.SummarizeEntriesRequest{
		BoardId: board.GetId(),
		Dates: &habitv1.DateRange{
			Start: &date.Date{Year: 2024, Month: 1, Day: 1},
			End:   &date.Date{Year: 2025, Month: 1, Day: 5},
		},
	})
	s.Require().NoError(err)
}
