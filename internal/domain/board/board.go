package board

import (
	"time"
	"uuid"

	"github.com/samuraivf/habit/internal/domain/amount"
	"github.com/samuraivf/habit/internal/domain/period"
)

type Color string

const (
	Teal   Color = "teal"
	Blue   Color = "blue"
	Violet Color = "violet"
	Rose   Color = "rose"
	Amber  Color = "amber"
	Green  Color = "green"
)

type Board struct {
	ID              uuid.UUID
	WorkspaceID     uuid.UUID
	Name            string
	Unit            string
	UnitSingular    string
	ClickAmount     amount.Amount
	Color           Color
	Version         int64
	ArchivedAt      *time.Time
	Target          *Target
	ScheduledTarget *DatedTarget
}

type Target struct {
	Period period.Kind
	Amount amount.Amount
}

type DatedTarget struct {
	Target   *Target
	StartsOn time.Time
}

func (b Board) Archived() bool {
	return b.ArchivedAt != nil
}

type Entry struct {
	ID           uuid.UUID
	WorkspaceID  uuid.UUID
	BoardID      uuid.UUID
	Amount       amount.Amount
	ActivityDate time.Time
	Version      int64
	CreatedAt    time.Time
}

type DayTotal struct {
	ActivityDate time.Time
	Amount       amount.Amount
	EntryCount   int32
}

type Summary struct {
	Days       []DayTotal
	Total      amount.Amount
	EntryCount int32
}

type PeriodTotal struct {
	Range      period.Range
	Total      amount.Amount
	EntryCount int32
	Target     *Target
}
