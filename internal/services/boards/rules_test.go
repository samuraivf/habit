package boards

import (
	"testing"
	"time"

	"github.com/stretchr/testify/require"

	"github.com/samuraivf/habit/internal/domain/board"
	"github.com/samuraivf/habit/internal/domain/failure"
	"github.com/samuraivf/habit/internal/domain/period"
)

func TestValidateDayNotInFutureUsesTheWorkspaceDay(t *testing.T) {
	t.Parallel()

	now := time.Date(2026, time.October, 25, 0, 30, 0, 0, time.UTC)

	for _, test := range []struct {
		name     string
		timezone string
		day      time.Time
		valid    bool
	}{
		{name: "today east of UTC", timezone: "Asia/Tokyo", day: day(2026, 10, 25), valid: true},
		{name: "future west of UTC", timezone: "America/Los_Angeles", day: day(2026, 10, 25), valid: false},
		{name: "previous local day", timezone: "America/Los_Angeles", day: day(2026, 10, 24), valid: true},
		{name: "backdated leap day", timezone: "UTC", day: day(2024, 2, 29), valid: true},
		{name: "tomorrow", timezone: "UTC", day: day(2026, 10, 26), valid: false},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()

			err := validateDayNotInFuture(test.day, test.timezone, now)
			if test.valid {
				require.NoError(t, err)
			} else {
				requireViolation(t, err, "date")
			}
		})
	}
}

func TestValidateRangeLengthAllowsUpToFiftyThreeWeeks(t *testing.T) {
	t.Parallel()

	require.NoError(t, validateRangeLength(day(2026, 10, 25), day(2026, 10, 25)))
	require.NoError(t, validateRangeLength(day(2025, 11, 17), day(2026, 11, 22)))
	requireViolation(t, validateRangeLength(day(2025, 11, 17), day(2026, 11, 23)), "dates")
}

func TestTargetStartPicksTheFirstDayTheTargetApplies(t *testing.T) {
	t.Parallel()

	today := day(2026, 3, 11)
	dayKind, week, month := period.Day, period.Week, period.Month
	weekly := &board.DatedTarget{Target: &board.Target{Period: week, Amount: 5000}, StartsOn: day(2026, 1, 5)}
	monthly := &board.DatedTarget{Target: &board.Target{Period: month, Amount: 20000}, StartsOn: day(2026, 3, 9)}
	removed := &board.DatedTarget{StartsOn: day(2026, 2, 2)}

	for _, test := range []struct {
		name     string
		current  *board.DatedTarget
		next     *period.Kind
		applyNow bool
		want     time.Time
	}{
		{name: "apply now from the current week", current: weekly, next: &month, applyNow: true, want: day(2026, 3, 9)},
		{name: "remove now from the current week", current: weekly, applyNow: true, want: day(2026, 3, 9)},
		{name: "apply now from the new kind's current period", current: weekly, next: &dayKind, applyNow: true, want: today},
		{name: "apply now from the current target's start", current: monthly, next: &week, applyNow: true, want: day(2026, 3, 9)},
		{name: "apply now without a target", current: removed, next: &week, applyNow: true, want: today},
		{name: "first target from the next week", next: &week, want: day(2026, 3, 16)},
		{name: "new kind from its next period", current: weekly, next: &month, want: day(2026, 4, 1)},
		{name: "removal after the current period", current: monthly, want: day(2026, 4, 1)},
		{name: "nothing to remove", current: removed, want: today},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()

			require.Equal(t, test.want, targetStart(test.current, test.next, today, time.Monday, test.applyNow))
		})
	}
}

func TestTargetStartAppliedNowPicksTheLaterPeriodStartAcrossAMonthBoundary(t *testing.T) {
	t.Parallel()

	today := day(2026, 4, 2)
	week, month := period.Week, period.Month
	weekly := &board.DatedTarget{Target: &board.Target{Period: week, Amount: 5000}, StartsOn: day(2026, 1, 5)}
	monthly := &board.DatedTarget{Target: &board.Target{Period: month, Amount: 20000}, StartsOn: day(2026, 1, 1)}

	for _, test := range []struct {
		name    string
		current *board.DatedTarget
		next    *period.Kind
	}{
		{name: "weekly to monthly", current: weekly, next: &month},
		{name: "monthly to weekly", current: monthly, next: &week},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()

			require.Equal(t, day(2026, 4, 1), targetStart(test.current, test.next, today, time.Monday, true))
		})
	}
}

func day(year int, month time.Month, date int) time.Time {
	return time.Date(year, month, date, 0, 0, 0, 0, time.UTC)
}

func requireViolation(t *testing.T, err error, field string) {
	t.Helper()

	found, ok := failure.As(err)

	require.True(t, ok, "error %v is not a failure", err)
	require.Equal(t, failure.InvalidArgument, found.Kind)
	require.Equal(t, field, found.Field)
}
