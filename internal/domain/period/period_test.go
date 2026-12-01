package period_test

import (
	"testing"
	"time"

	"github.com/stretchr/testify/require"

	"github.com/samuraivf/habit/internal/domain/period"
)

func TestContainingFindsTheCalendarPeriod(t *testing.T) {
	t.Parallel()

	for _, test := range []struct {
		name      string
		kind      period.Kind
		day       time.Time
		weekStart time.Weekday
		start     time.Time
		end       time.Time
	}{
		{name: "day", kind: period.Day, day: day(2026, 3, 8), start: day(2026, 3, 8), end: day(2026, 3, 8)},
		{
			name:      "week from Monday",
			kind:      period.Week,
			day:       day(2026, 3, 8),
			weekStart: time.Monday,
			start:     day(2026, 3, 2),
			end:       day(2026, 3, 8),
		},
		{
			name:      "week from Sunday",
			kind:      period.Week,
			day:       day(2026, 3, 8),
			weekStart: time.Sunday,
			start:     day(2026, 3, 8),
			end:       day(2026, 3, 14),
		},
		{
			name:      "week across a year end",
			kind:      period.Week,
			day:       day(2026, 1, 1),
			weekStart: time.Monday,
			start:     day(2025, 12, 29),
			end:       day(2026, 1, 4),
		},
		{name: "leap February", kind: period.Month, day: day(2024, 2, 10), start: day(2024, 2, 1), end: day(2024, 2, 29)},
		{name: "year", kind: period.Year, day: day(2026, 7, 4), start: day(2026, 1, 1), end: day(2026, 12, 31)},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()

			found := period.Containing(test.kind, test.day, test.weekStart)

			require.Equal(t, test.kind, found.Kind)
			require.Equal(t, test.start, found.Start)
			require.Equal(t, test.end, found.End)
		})
	}
}

func TestPreviousAndNextAreAdjacent(t *testing.T) {
	t.Parallel()

	march := period.Containing(period.Month, day(2026, 3, 31), time.Monday)

	previous := march.Previous(time.Monday)
	next := march.Next(time.Monday)

	require.Equal(t, day(2026, 2, 1), previous.Start)
	require.Equal(t, day(2026, 2, 28), previous.End)
	require.Equal(t, day(2026, 4, 1), next.Start)
	require.Equal(t, day(2026, 4, 30), next.End)
}

func TestTodayUsesTheWorkspaceTimezone(t *testing.T) {
	t.Parallel()

	now := time.Date(2026, time.October, 25, 0, 30, 0, 0, time.UTC)

	require.Equal(t, day(2026, 10, 25), period.Today("Asia/Tokyo", now))
	require.Equal(t, day(2026, 10, 24), period.Today("America/Los_Angeles", now))
	require.Equal(t, day(2026, 10, 25), period.Today("Mars/Olympus", now))
}

func day(year int, month time.Month, date int) time.Time {
	return time.Date(year, month, date, 0, 0, 0, 0, time.UTC)
}
