package integration_test

import (
	"strings"
	"sync"
	"uuid"

	"connectrpc.com/connect/v2"

	habitv1 "github.com/samuraivf/habit/internal/gen/habit/v1"
)

func (s *Suite) TestCreatedBoardIsStoredAndListed() {
	owner := s.signIn()
	board := owner.createBoard()

	s.Require().Equal(storedBoard{name: "Study", version: board.GetVersion()}, s.storedBoard(board.GetId()))

	found, err := owner.boards.GetBoard(s.T().Context(), &habitv1.GetBoardRequest{Id: board.GetId()})
	s.Require().NoError(err)
	s.Require().Equal(board.GetName(), found.GetBoard().GetName())
	s.Require().Equal(habitv1.BoardColor_BOARD_COLOR_TEAL, found.GetBoard().GetColor())

	listed := owner.listBoards(false)
	s.Require().Len(listed, 1)
	s.Require().Equal(board.GetId(), listed[0].GetId())
}

func (s *Suite) TestCreateBoardAcceptsNamesAndUnitsInAnyScript() {
	owner := s.signIn()

	for name, change := range map[string]func(*habitv1.CreateBoardRequest){
		"Ukrainian": func(r *habitv1.CreateBoardRequest) {
			r.Name, r.Unit, r.UnitSingular = "Читання", "сторінки", "сторінка"
		},
		"punctuation": func(r *habitv1.CreateBoardRequest) { r.Name = "Rock & roll, guitar (acoustic)" },
		"custom unit": func(r *habitv1.CreateBoardRequest) { r.Unit, r.UnitSingular = "flights", "flights" },
		"Hindi": func(r *habitv1.CreateBoardRequest) {
			r.Name, r.Unit, r.UnitSingular = "पढ़ना", "घंटे", "घंटा"
		},
		"Thai": func(r *habitv1.CreateBoardRequest) {
			r.Unit, r.UnitSingular = "ชั่วโมง", "ชั่วโมง"
		},
		"Tamil": func(r *habitv1.CreateBoardRequest) {
			r.Unit, r.UnitSingular = "கிலோமீட்டர்", "கிலோமீட்டர்"
		},
		"decomposed mark": func(r *habitv1.CreateBoardRequest) { r.Name = "Cafe\u0301 visits" },
	} {
		s.Run(name, func() {
			request := newBoard()
			change(request)

			created := owner.createBoardWith(request)

			found, err := owner.boards.GetBoard(s.T().Context(), &habitv1.GetBoardRequest{Id: created.GetId()})
			s.Require().NoError(err)

			board := found.GetBoard()
			s.Require().Equal(request.GetName(), board.GetName())
			s.Require().Equal(request.GetUnit(), board.GetUnit())
			s.Require().Equal(request.GetUnitSingular(), board.GetUnitSingular())
		})
	}
}

func (s *Suite) TestCreateBoardRejectsInvalidInput() {
	owner := s.signIn()

	for name, change := range map[string]func(*habitv1.CreateBoardRequest){
		"empty name":      func(r *habitv1.CreateBoardRequest) { r.Name = "" },
		"padded name":     func(r *habitv1.CreateBoardRequest) { r.Name = " Study" },
		"trailing space":  func(r *habitv1.CreateBoardRequest) { r.Name = "Study " },
		"spaced name":     func(r *habitv1.CreateBoardRequest) { r.Name = "Study   hard" },
		"leading mark":    func(r *habitv1.CreateBoardRequest) { r.Unit = "\u0301hours" },
		"empty unit":      func(r *habitv1.CreateBoardRequest) { r.Unit = "" },
		"empty singular":  func(r *habitv1.CreateBoardRequest) { r.UnitSingular = "" },
		"symbols in name": func(r *habitv1.CreateBoardRequest) { r.Name = "Study <script>" },
		"emoji in name":   func(r *habitv1.CreateBoardRequest) { r.Name = "Study 📚" },
		"leading dash":    func(r *habitv1.CreateBoardRequest) { r.Name = "-Study" },
		"long name":       func(r *habitv1.CreateBoardRequest) { r.Name = strings.Repeat("a", 61) },
		"digits in unit":  func(r *habitv1.CreateBoardRequest) { r.Unit = "km2" },
		"two words":       func(r *habitv1.CreateBoardRequest) { r.Unit = "pull ups" },
		"long unit":       func(r *habitv1.CreateBoardRequest) { r.Unit = strings.Repeat("a", 17) },
		"slash in unit":   func(r *habitv1.CreateBoardRequest) { r.UnitSingular = "hour/day" },
		"negative amount": func(r *habitv1.CreateBoardRequest) { r.ClickAmount = -tenth },
		"bad request ID":  func(r *habitv1.CreateBoardRequest) { r.RequestId = "board" },
		"target without a period": func(r *habitv1.CreateBoardRequest) {
			r.Target = &habitv1.Target{Amount: tenth}
		},
		"target without an amount": func(r *habitv1.CreateBoardRequest) {
			r.Target = &habitv1.Target{Period: habitv1.Period_PERIOD_WEEK}
		},
	} {
		s.Run(name, func() {
			request := newBoard()
			change(request)

			_, err := owner.boards.CreateBoard(s.T().Context(), request)
			s.requireCode(connect.CodeInvalidArgument, err)
		})
	}

	s.Require().Empty(owner.listBoards(false))
	s.Require().Empty(owner.listBoards(true))
}

func (s *Suite) TestRetriedCreateReturnsTheCurrentBoard() {
	owner := s.signIn()
	request := newBoard()
	created := owner.createBoardWith(request)
	renamed := "Reading"

	_, err := owner.boards.UpdateBoard(s.T().Context(), &habitv1.UpdateBoardRequest{
		Id:      created.GetId(),
		Version: created.GetVersion(),
		Name:    &renamed,
	})
	s.Require().NoError(err)

	retried := owner.createBoardWith(request)

	s.Require().Equal(created.GetId(), retried.GetId())
	s.Require().Equal(renamed, retried.GetName())
	s.Require().Equal(created.GetVersion()+1, retried.GetVersion())
	s.Require().Len(owner.listBoards(false), 1)
}

func (s *Suite) TestUpdateBoardChangesEveryField() {
	owner := s.signIn()
	board := owner.createBoard()
	name, amount := "Running", int64(5_000)
	color := habitv1.BoardColor_BOARD_COLOR_ROSE

	updated, err := owner.boards.UpdateBoard(s.T().Context(), &habitv1.UpdateBoardRequest{
		Id:          board.GetId(),
		Version:     board.GetVersion(),
		Name:        &name,
		ClickAmount: &amount,
		Color:       &color,
	})
	s.Require().NoError(err)

	s.Require().Equal(name, updated.GetBoard().GetName())
	s.Require().Equal(board.GetUnit(), updated.GetBoard().GetUnit())
	s.Require().Equal(amount, updated.GetBoard().GetClickAmount())
	s.Require().Equal(color, updated.GetBoard().GetColor())
	s.Require().Equal(storedBoard{name: name, version: board.GetVersion() + 1}, s.storedBoard(board.GetId()))
}

func (s *Suite) TestConcurrentUpdatesWithOneVersionKeepOneChange() {
	owner := s.signIn()
	board := owner.createBoard()
	names := []string{"Reading", "Writing"}
	results := make([]error, len(names))

	var group sync.WaitGroup

	for index, name := range names {
		group.Go(func() {
			_, results[index] = owner.boards.UpdateBoard(s.T().Context(), &habitv1.UpdateBoardRequest{
				Id:      board.GetId(),
				Version: board.GetVersion(),
				Name:    &name,
			})
		})
	}

	group.Wait()

	winner, loser := winnerAndLoser(results)

	s.Require().NoError(results[winner])
	s.requireCode(connect.CodeAborted, results[loser])
	s.Require().Equal(storedBoard{name: names[winner], version: board.GetVersion() + 1}, s.storedBoard(board.GetId()))
}

func (s *Suite) TestConcurrentArchivesReportTheBoardAsAlreadyArchived() {
	owner := s.signIn()
	board := owner.createBoard()
	results := make([]error, 2)

	var group sync.WaitGroup

	for index := range results {
		group.Go(func() {
			_, results[index] = owner.boards.ArchiveBoard(s.T().Context(), &habitv1.ArchiveBoardRequest{
				Id:      board.GetId(),
				Version: board.GetVersion(),
			})
		})
	}

	group.Wait()

	winner, loser := winnerAndLoser(results)

	s.Require().NoError(results[winner])
	s.requireCode(connect.CodeFailedPrecondition, results[loser])
	s.Require().True(s.storedBoard(board.GetId()).archived)
}

func (s *Suite) TestArchivedBoardsAreListedSeparately() {
	owner := s.signIn()
	active := owner.createBoard()
	board := owner.createBoard()

	archived, err := owner.boards.ArchiveBoard(s.T().Context(), &habitv1.ArchiveBoardRequest{
		Id:      board.GetId(),
		Version: board.GetVersion(),
	})
	s.Require().NoError(err)
	s.Require().True(archived.GetBoard().GetArchived())

	s.Require().Equal([]string{active.GetId()}, boardIDs(owner.listBoards(false)))
	s.Require().Equal([]string{board.GetId()}, boardIDs(owner.listBoards(true)))

	_, err = owner.boards.ArchiveBoard(s.T().Context(), &habitv1.ArchiveBoardRequest{
		Id:      board.GetId(),
		Version: archived.GetBoard().GetVersion(),
	})
	s.requireCode(connect.CodeFailedPrecondition, err)

	restored, err := owner.boards.RestoreBoard(s.T().Context(), &habitv1.RestoreBoardRequest{
		Id:      board.GetId(),
		Version: archived.GetBoard().GetVersion(),
	})
	s.Require().NoError(err)
	s.Require().False(restored.GetBoard().GetArchived())

	s.Require().ElementsMatch([]string{active.GetId(), board.GetId()}, boardIDs(owner.listBoards(false)))
	s.Require().Empty(owner.listBoards(true))
}

func (s *Suite) TestArchivedBoardRejectsChangesAndKeepsHistoryReadOnly() {
	owner := s.signIn()
	board := owner.createBoard()
	entry := owner.recordToday(board)
	renamed := "Reading"
	corrected := int64(5 * tenth)

	archived, err := owner.boards.ArchiveBoard(s.T().Context(), &habitv1.ArchiveBoardRequest{
		Id:      board.GetId(),
		Version: board.GetVersion(),
	})
	s.Require().NoError(err)
	s.Require().True(s.storedBoard(board.GetId()).archived)

	_, err = owner.record(board, uuid.NewV4().String())
	s.requireCode(connect.CodeFailedPrecondition, err)

	_, err = owner.boards.UpdateBoard(s.T().Context(), &habitv1.UpdateBoardRequest{
		Id:      board.GetId(),
		Version: archived.GetBoard().GetVersion(),
		Name:    &renamed,
	})
	s.requireCode(connect.CodeFailedPrecondition, err)

	_, err = owner.entries.UpdateEntry(s.T().Context(), &habitv1.UpdateEntryRequest{
		Id:      entry.GetId(),
		BoardId: board.GetId(),
		Version: entry.GetVersion(),
		Amount:  corrected,
	})
	s.requireCode(connect.CodeFailedPrecondition, err)

	_, err = owner.entries.DeleteEntry(s.T().Context(), &habitv1.DeleteEntryRequest{
		Id:      entry.GetId(),
		BoardId: board.GetId(),
		Version: entry.GetVersion(),
	})
	s.requireCode(connect.CodeFailedPrecondition, err)

	s.Require().Len(owner.entriesToday(board.GetId()), 1)

	_, err = owner.boards.RestoreBoard(s.T().Context(), &habitv1.RestoreBoardRequest{
		Id:      board.GetId(),
		Version: archived.GetBoard().GetVersion(),
	})
	s.Require().NoError(err)

	_, err = owner.entries.UpdateEntry(s.T().Context(), &habitv1.UpdateEntryRequest{
		Id:      entry.GetId(),
		BoardId: board.GetId(),
		Version: entry.GetVersion(),
		Amount:  corrected,
	})
	s.Require().NoError(err)
	s.Require().Equal(corrected, s.storedEntry(entry.GetId()).amount)
}

func (s *Suite) TestBoardPagesCoverEveryBoardOnce() {
	owner := s.signIn()
	created := make(map[string]bool)

	for range 5 {
		created[owner.createBoard().GetId()] = false
	}

	token := ""
	pages := 0

	for {
		response, err := owner.boards.ListBoards(s.T().Context(), &habitv1.ListBoardsRequest{
			Page: &habitv1.PageRequest{PageSize: 2, PageToken: token},
		})
		s.Require().NoError(err)

		pages++

		for _, board := range response.GetBoards() {
			seen, ok := created[board.GetId()]
			s.Require().True(ok)
			s.Require().False(seen)

			created[board.GetId()] = true
		}

		token = response.GetPage().GetNextPageToken()
		if token == "" {
			break
		}
	}

	s.Require().Equal(3, pages)

	for id, seen := range created {
		s.Require().True(seen, id)
	}

	_, err := owner.boards.ListBoards(s.T().Context(), &habitv1.ListBoardsRequest{
		Page: &habitv1.PageRequest{PageSize: 2, PageToken: "forged"},
	})
	s.requireCode(connect.CodeInvalidArgument, err)
}

func (s *Suite) TestAnotherWorkspaceCannotReadOrChangeABoard() {
	owner := s.signIn()
	other := s.signIn()
	board := owner.createBoard()
	entry := owner.recordToday(board)
	renamed := "Taken"
	today := &habitv1.DateRange{Start: other.today(), End: other.today()}

	_, err := other.boards.GetBoard(s.T().Context(), &habitv1.GetBoardRequest{Id: board.GetId()})
	s.requireCode(connect.CodeNotFound, err)

	s.Require().Empty(other.listBoards(false))
	s.Require().Empty(other.listBoards(true))

	_, err = other.entries.ListEntries(s.T().Context(), &habitv1.ListEntriesRequest{
		BoardId: board.GetId(),
		Dates:   today,
	})
	s.requireCode(connect.CodeNotFound, err)

	_, err = other.entries.SummarizeEntries(s.T().Context(), &habitv1.SummarizeEntriesRequest{
		BoardId: board.GetId(),
		Dates:   today,
	})
	s.requireCode(connect.CodeNotFound, err)

	_, err = other.entries.SummarizePeriod(s.T().Context(), &habitv1.SummarizePeriodRequest{
		BoardId: board.GetId(),
		Period:  habitv1.Period_PERIOD_WEEK,
		Date:    other.today(),
	})
	s.requireCode(connect.CodeNotFound, err)

	_, err = other.record(board, uuid.NewV4().String())
	s.requireCode(connect.CodeNotFound, err)

	_, err = other.boards.UpdateBoard(s.T().Context(), &habitv1.UpdateBoardRequest{
		Id:      board.GetId(),
		Version: board.GetVersion(),
		Name:    &renamed,
	})
	s.requireCode(connect.CodeNotFound, err)

	_, err = other.boards.SetBoardTarget(s.T().Context(), &habitv1.SetBoardTargetRequest{
		Id:      board.GetId(),
		Version: board.GetVersion(),
		Target:  &habitv1.Target{Period: habitv1.Period_PERIOD_DAY, Amount: tenth},
	})
	s.requireCode(connect.CodeNotFound, err)

	_, err = other.boards.ArchiveBoard(s.T().Context(), &habitv1.ArchiveBoardRequest{
		Id:      board.GetId(),
		Version: board.GetVersion(),
	})
	s.requireCode(connect.CodeNotFound, err)

	_, err = other.entries.DeleteEntry(s.T().Context(), &habitv1.DeleteEntryRequest{
		Id:      entry.GetId(),
		BoardId: board.GetId(),
		Version: entry.GetVersion(),
	})
	s.requireCode(connect.CodeNotFound, err)

	s.Require().Equal(1, s.storedEntries(board.GetId()))
	s.Require().Equal(storedBoard{name: board.GetName(), version: board.GetVersion()}, s.storedBoard(board.GetId()))
}

func (s *Suite) TestAnotherWorkspaceCannotRecordCorrectOrRestore() {
	owner := s.signIn()
	other := s.signIn()
	board := owner.createBoard()
	entry := owner.recordToday(board)
	archived := owner.archiveBoard(owner.createBoard())
	own := other.createBoard()
	corrected := int64(5 * tenth)

	for name, target := range map[string]*habitv1.Board{
		"active board":   board,
		"archived board": archived,
	} {
		s.Run(name, func() {
			_, err := other.recordOn(target, uuid.NewV4().String(), other.day(-1))
			s.requireCode(connect.CodeNotFound, err)
		})
	}

	for name, boardID := range map[string]string{
		"through the owner's board": board.GetId(),
		"through its own board":     own.GetId(),
	} {
		s.Run(name, func() {
			_, err := other.entries.UpdateEntry(s.T().Context(), &habitv1.UpdateEntryRequest{
				Id:      entry.GetId(),
				BoardId: boardID,
				Version: entry.GetVersion(),
				Amount:  corrected,
			})
			s.requireCode(connect.CodeNotFound, err)
		})
	}

	_, err := other.boards.RestoreBoard(s.T().Context(), &habitv1.RestoreBoardRequest{
		Id:      archived.GetId(),
		Version: archived.GetVersion(),
	})
	s.requireCode(connect.CodeNotFound, err)

	s.Require().Equal(1, s.storedEntries(board.GetId()))
	s.Require().Zero(s.storedEntries(archived.GetId()))
	s.Require().Zero(s.storedEntries(own.GetId()))
	s.Require().Equal(
		storedEntry{amount: entry.GetAmount(), day: isoDate(entry.GetDate()), version: entry.GetVersion()},
		s.storedEntry(entry.GetId()),
	)
	s.Require().Equal(
		storedBoard{name: archived.GetName(), version: archived.GetVersion(), archived: true},
		s.storedBoard(archived.GetId()),
	)
	s.Require().Equal([]string{archived.GetId()}, boardIDs(owner.listBoards(true)))
}

func boardIDs(boards []*habitv1.Board) []string {
	ids := make([]string, 0, len(boards))

	for _, board := range boards {
		ids = append(ids, board.GetId())
	}

	return ids
}
