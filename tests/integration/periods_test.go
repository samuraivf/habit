package integration_test

import (
	"uuid"

	"connectrpc.com/connect/v2"
	"google.golang.org/genproto/googleapis/type/date"
	"google.golang.org/genproto/googleapis/type/dayofweek"

	habitv1 "github.com/samuraivf/habit/internal/gen/habit/v1"
)

func (s *Suite) TestSummaryAddsDailyAmountsExactly() {
	owner := s.signIn()
	board := owner.createBoard()

	owner.recordAll(board, march(9), march(10), march(10))

	summary, err := owner.entries.SummarizeEntries(s.T().Context(), &habitv1.SummarizeEntriesRequest{
		BoardId: board.GetId(),
		Dates:   &habitv1.DateRange{Start: march(8), End: march(14)},
	})
	s.Require().NoError(err)

	s.Require().Equal(int64(3*tenth), summary.GetTotal())
	s.Require().Equal(int32(3), summary.GetEntryCount())
	s.Require().Len(summary.GetDays(), 2)
	s.Require().Equal(int64(2*tenth), summary.GetDays()[1].GetAmount())
}

func (s *Suite) TestPeriodTotalsCompareWithThePreviousPeriod() {
	owner := s.signIn()
	board := owner.createBoard()

	owner.recordAll(board, march(1), march(7), march(8), march(9), march(9))

	for name, test := range map[string]struct {
		period    habitv1.Period
		weekStart dayofweek.DayOfWeek
		current   *habitv1.PeriodTotal
		previous  *habitv1.PeriodTotal
	}{
		"day": {
			period:    habitv1.Period_PERIOD_DAY,
			weekStart: dayofweek.DayOfWeek_MONDAY,
			current:   periodTotal(march(9), march(9), 2),
			previous:  periodTotal(march(8), march(8), 1),
		},
		"week from Monday": {
			period:    habitv1.Period_PERIOD_WEEK,
			weekStart: dayofweek.DayOfWeek_MONDAY,
			current:   periodTotal(march(9), march(15), 2),
			previous:  periodTotal(march(2), march(8), 2),
		},
		"week from Sunday": {
			period:    habitv1.Period_PERIOD_WEEK,
			weekStart: dayofweek.DayOfWeek_SUNDAY,
			current:   periodTotal(march(8), march(14), 3),
			previous:  periodTotal(march(1), march(7), 2),
		},
		"month": {
			period:    habitv1.Period_PERIOD_MONTH,
			weekStart: dayofweek.DayOfWeek_MONDAY,
			current:   periodTotal(march(1), march(31), 5),
			previous:  periodTotal(&date.Date{Year: 2026, Month: 2, Day: 1}, &date.Date{Year: 2026, Month: 2, Day: 28}, 0),
		},
	} {
		s.Run(name, func() {
			owner.updateWorkspace("UTC", test.weekStart)

			response, err := owner.entries.SummarizePeriod(s.T().Context(), &habitv1.SummarizePeriodRequest{
				BoardId: board.GetId(),
				Period:  test.period,
				Date:    march(9),
			})
			s.Require().NoError(err)

			s.Require().Equal(test.current.String(), response.GetCurrent().String())
			s.Require().Equal(test.previous.String(), response.GetPrevious().String())
		})
	}
}

func (s *Suite) TestPeriodTotalsRejectAMissingPeriod() {
	owner := s.signIn()
	board := owner.createBoard()

	_, err := owner.entries.SummarizePeriod(s.T().Context(), &habitv1.SummarizePeriodRequest{
		BoardId: board.GetId(),
		Date:    march(9),
	})
	s.requireCode(connect.CodeInvalidArgument, err)
}

func (c *client) recordAll(board *habitv1.Board, days ...*date.Date) {
	for _, day := range days {
		_, err := c.recordOn(board, uuid.NewV4().String(), day)
		c.suite.Require().NoError(err)
	}
}

func periodTotal(start, end *date.Date, clicks int32) *habitv1.PeriodTotal {
	return &habitv1.PeriodTotal{
		Dates:      &habitv1.DateRange{Start: start, End: end},
		Total:      int64(clicks) * tenth,
		EntryCount: clicks,
	}
}

func january(day int32) *date.Date {
	return &date.Date{Year: 2026, Month: 1, Day: day}
}

func march(day int32) *date.Date {
	return &date.Date{Year: 2026, Month: 3, Day: day}
}

func april(day int32) *date.Date {
	return &date.Date{Year: 2026, Month: 4, Day: day}
}
