package boards

import (
	"time"
	"uuid"

	"github.com/samuraivf/habit/internal/domain/amount"
	"github.com/samuraivf/habit/internal/domain/board"
	"github.com/samuraivf/habit/internal/domain/failure"
	"github.com/samuraivf/habit/internal/domain/period"
)

const defaultColor = board.Teal

var (
	ErrConflict          = failure.New(failure.Conflict, "this item changed; refresh before saving again")
	ErrArchived          = failure.New(failure.FailedPrecondition, "restore the board to change it")
	ErrAlreadyArchived   = failure.New(failure.FailedPrecondition, "the board is already archived")
	ErrNotArchived       = failure.New(failure.FailedPrecondition, "the board is not archived")
	ErrOperationConflict = failure.Invalid("request_id", "was already used with different input")
)

type CreateBoardParams struct {
	RequestID    uuid.UUID
	Name         string
	Unit         string
	UnitSingular string
	ClickAmount  amount.Amount
	Color        board.Color
	Target       *board.Target
}

type ListBoardsParams struct {
	Archived bool
	AfterID  *uuid.UUID
	Limit    int32
}

type UpdateBoardParams struct {
	BoardID         uuid.UUID
	ExpectedVersion int64
	Name            *string
	ClickAmount     *amount.Amount
	Color           *board.Color
}

type BoardVersionParams struct {
	BoardID         uuid.UUID
	ExpectedVersion int64
}

type SetBoardTargetParams struct {
	BoardID              uuid.UUID
	ExpectedVersion      int64
	Target               *board.Target
	ApplyToCurrentPeriod bool
}

type CreateEntryParams struct {
	RequestID    uuid.UUID
	BoardID      uuid.UUID
	Amount       amount.Amount
	ActivityDate time.Time
}

type ListEntriesParams struct {
	BoardID uuid.UUID
	Start   time.Time
	End     time.Time
	AfterID *uuid.UUID
	Limit   int32
}

type UpdateEntryParams struct {
	BoardID         uuid.UUID
	EntryID         uuid.UUID
	ExpectedVersion int64
	Amount          amount.Amount
}

type DeleteEntryParams struct {
	BoardID         uuid.UUID
	EntryID         uuid.UUID
	ExpectedVersion int64
}

type SummarizeEntriesParams struct {
	BoardID uuid.UUID
	Start   time.Time
	End     time.Time
}

type SummarizePeriodParams struct {
	BoardID uuid.UUID
	Kind    period.Kind
	Day     time.Time
}

type PeriodSummary struct {
	Current  board.PeriodTotal
	Previous board.PeriodTotal
}
