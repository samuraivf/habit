package converters

import (
	"testing"
	"time"
	"uuid"

	"github.com/stretchr/testify/require"
	"google.golang.org/genproto/googleapis/type/date"
	"google.golang.org/genproto/googleapis/type/dayofweek"

	"github.com/samuraivf/habit/internal/domain/board"
	"github.com/samuraivf/habit/internal/domain/failure"
	habitv1 "github.com/samuraivf/habit/internal/gen/habit/v1"
)

func TestDateAcceptsCalendarDates(t *testing.T) {
	t.Parallel()

	message := &date.Date{Year: 2024, Month: 2, Day: 29}

	converted, err := Date("date", message)

	require.NoError(t, err)
	require.Equal(t, time.Date(2024, time.February, 29, 0, 0, 0, 0, time.UTC), converted)
	require.Equal(t, message.String(), DateMessage(converted).String())
}

func TestDateRejectsImpossibleDates(t *testing.T) {
	t.Parallel()

	for _, test := range []struct {
		name  string
		value *date.Date
	}{
		{name: "missing", value: nil},
		{name: "February 29 outside a leap year", value: &date.Date{Year: 2026, Month: 2, Day: 29}},
		{name: "April 31", value: &date.Date{Year: 2026, Month: 4, Day: 31}},
		{name: "month 13", value: &date.Date{Year: 2026, Month: 13, Day: 1}},
		{name: "day 0", value: &date.Date{Year: 2026, Month: 1, Day: 0}},
		{name: "year 0", value: &date.Date{Year: 0, Month: 1, Day: 1}},
		{name: "year 10000", value: &date.Date{Year: 10000, Month: 1, Day: 1}},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()

			_, err := Date("date", test.value)

			requireViolation(t, err, "date")
		})
	}
}

func TestDateRangeRequiresStartOnOrBeforeEnd(t *testing.T) {
	t.Parallel()

	first := &date.Date{Year: 2026, Month: 3, Day: 1}
	second := &date.Date{Year: 2026, Month: 3, Day: 2}

	start, end, err := DateRange("dates", &habitv1.DateRange{Start: first, End: first})
	require.NoError(t, err)
	require.Equal(t, start, end)

	_, _, err = DateRange("dates", &habitv1.DateRange{Start: second, End: first})
	requireViolation(t, err, "dates")

	_, _, err = DateRange("dates", &habitv1.DateRange{Start: first, End: &date.Date{Year: 2026, Month: 2, Day: 30}})
	requireViolation(t, err, "dates.end")
}

func TestDayOfWeekRoundTrips(t *testing.T) {
	t.Parallel()

	for weekday := time.Sunday; weekday <= time.Saturday; weekday++ {
		require.Equal(t, weekday, DayOfWeek(DayOfWeekMessage(weekday)))
	}

	require.Equal(t, dayofweek.DayOfWeek_SUNDAY, DayOfWeekMessage(time.Sunday))
	require.Equal(t, time.Monday, DayOfWeek(dayofweek.DayOfWeek_MONDAY))
}

func TestPagingUsesTheLastItemAsTheNextToken(t *testing.T) {
	t.Parallel()

	first, second := uuid.NewV7(), uuid.NewV7()
	same := func(id uuid.UUID) uuid.UUID { return id }

	require.Equal(t, int32(defaultPageSize), pageSize(nil))
	require.Nil(t, pageCursor(&habitv1.PageRequest{}))
	require.Equal(t, first, *pageCursor(&habitv1.PageRequest{PageToken: first.String()}))
	require.Empty(t, nextPage([]uuid.UUID{first}, 2, same).GetNextPageToken())
	require.Equal(t, second.String(), nextPage([]uuid.UUID{first, second}, 2, same).GetNextPageToken())
}

func TestEveryBoardColorHasAMessage(t *testing.T) {
	t.Parallel()

	for value := range habitv1.BoardColor_name {
		color := habitv1.BoardColor(value)
		if color == habitv1.BoardColor_BOARD_COLOR_UNSPECIFIED {
			continue
		}

		require.Equal(t, color, BoardMessage(board.Board{Color: colors[color]}).GetColor())
	}
}

func TestEveryPeriodHasAMessage(t *testing.T) {
	t.Parallel()

	for value := range habitv1.Period_name {
		kind := habitv1.Period(value)
		if kind == habitv1.Period_PERIOD_UNSPECIFIED {
			continue
		}

		require.Equal(t, kind, PeriodMessage(Period(kind)))
	}
}

func requireViolation(t *testing.T, err error, field string) {
	t.Helper()

	found, ok := failure.As(err)

	require.True(t, ok, "error %v is not a failure", err)
	require.Equal(t, failure.InvalidArgument, found.Kind)
	require.Equal(t, field, found.Field)
}
