package boards

import (
	"fmt"
	"time"

	"github.com/samber/lo"

	"github.com/samuraivf/habit/internal/domain/board"
	"github.com/samuraivf/habit/internal/domain/failure"
	"github.com/samuraivf/habit/internal/domain/period"
)

const (
	daysPerWeek  = 7
	historyWeeks = 53
	maxRangeDays = historyWeeks * daysPerWeek
)

func validateDayNotInFuture(day time.Time, timezone string, now time.Time) error {
	if day.After(period.Today(timezone, now)) {
		return failure.Invalid("date", "cannot be in the future")
	}

	return nil
}

func validateRangeLength(start, end time.Time) error {
	if end.After(start.AddDate(0, 0, maxRangeDays-1)) {
		return failure.Invalid("dates", fmt.Sprintf("must contain at most %d days", maxRangeDays))
	}

	return nil
}

func editableBoard(found board.Board, expectedVersion int64) error {
	if found.Archived() {
		return ErrArchived
	}

	if found.Version != expectedVersion {
		return ErrConflict
	}

	return nil
}

func targetStart(
	current *board.DatedTarget,
	next *period.Kind,
	today time.Time,
	weekStart time.Weekday,
	applyNow bool,
) time.Time {
	if applyNow {
		return startNow(current, next, today, weekStart)
	}

	return startNextPeriod(lo.CoalesceOrEmpty(next, currentKind(current)), today, weekStart)
}

func startNow(current *board.DatedTarget, next *period.Kind, today time.Time, weekStart time.Weekday) time.Time {
	kind := currentKind(current)
	if kind == nil {
		return today
	}

	start := latest(period.Containing(*kind, today, weekStart).Start, current.StartsOn)
	if next != nil {
		start = latest(start, period.Containing(*next, today, weekStart).Start)
	}

	return start
}

func startNextPeriod(kind *period.Kind, today time.Time, weekStart time.Weekday) time.Time {
	if kind == nil {
		return today
	}

	return period.Containing(*kind, today, weekStart).Next(weekStart).Start
}

func currentKind(current *board.DatedTarget) *period.Kind {
	if current == nil || current.Target == nil {
		return nil
	}

	return &current.Target.Period
}

func targetPeriod(target *board.Target) *period.Kind {
	if target == nil {
		return nil
	}

	return &target.Period
}

func latest(first, second time.Time) time.Time {
	if first.After(second) {
		return first
	}

	return second
}
