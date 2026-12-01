package integration_test

import (
	"time"
	"uuid"

	"connectrpc.com/connect/v2"
	"google.golang.org/genproto/googleapis/type/date"

	habitv1 "github.com/samuraivf/habit/internal/gen/habit/v1"
)

func (s *Suite) TestTargetSetAtCreationAppliesToTheCurrentPeriodOnly() {
	owner := s.signIn()
	weekly := &habitv1.Target{Period: habitv1.Period_PERIOD_WEEK, Amount: 5 * tenth}
	request := newBoard()
	request.Target = weekly

	board := owner.createBoardWith(request)

	s.Require().Equal(weekly.String(), board.GetTarget().String())
	s.Require().Nil(board.GetScheduledTarget())

	s.withinOneDay(func() {
		owner.recordToday(board)

		totals := owner.summarizePeriod(board, habitv1.Period_PERIOD_WEEK)

		s.Require().Equal(weekly.String(), totals.GetCurrent().GetTarget().String())
		s.Require().Nil(totals.GetPrevious().GetTarget())
		s.Require().Positive(totals.GetCurrent().GetTotal())
	}, owner)
}

func (s *Suite) TestTargetChangeWaitsForTheNextPeriodUnlessAppliedNow() {
	owner := s.signIn()
	weekly := &habitv1.Target{Period: habitv1.Period_PERIOD_WEEK, Amount: 5 * tenth}
	monthly := &habitv1.Target{Period: habitv1.Period_PERIOD_MONTH, Amount: 20 * tenth}
	daily := &habitv1.Target{Period: habitv1.Period_PERIOD_DAY, Amount: tenth}
	request := newBoard()
	request.Target = weekly

	s.withinOneDay(func() {
		board := owner.createBoardWith(request)

		scheduled := owner.setTarget(board, monthly, false)

		s.Require().Equal(weekly.String(), scheduled.GetTarget().String())
		s.Require().Equal(monthly.String(), scheduled.GetScheduledTarget().GetTarget().String())
		s.Require().Equal(owner.firstDayOfNextMonth().String(), scheduled.GetScheduledTarget().GetStart().String())
		s.Require().Equal(board.GetVersion()+1, scheduled.GetVersion())

		applied := owner.setTarget(scheduled, daily, true)

		s.Require().Equal(daily.String(), applied.GetTarget().String())
		s.Require().Nil(applied.GetScheduledTarget())

		removed := owner.setTarget(applied, nil, false)

		s.Require().Equal(daily.String(), removed.GetTarget().String())
		s.Require().NotNil(removed.GetScheduledTarget())
		s.Require().Nil(removed.GetScheduledTarget().GetTarget())
		s.Require().Equal(owner.day(1).String(), removed.GetScheduledTarget().GetStart().String())

		cleared := owner.setTarget(removed, nil, true)

		s.Require().Nil(cleared.GetTarget())
		s.Require().Nil(cleared.GetScheduledTarget())
	}, owner)
}

func (s *Suite) TestTargetRemovedNowNoLongerJudgesTheCurrentPeriod() {
	owner := s.signIn()
	weekly := &habitv1.Target{Period: habitv1.Period_PERIOD_WEEK, Amount: 5 * tenth}
	request := newBoard()
	request.Target = weekly

	s.withinOneDay(func() {
		board := owner.createBoardWith(request)

		s.startTargetsOn(board.GetId(), longAgo)

		removed := owner.setTarget(board, nil, true)
		week := owner.summarizePeriod(removed, habitv1.Period_PERIOD_WEEK)

		s.Require().Nil(removed.GetTarget())
		s.Require().Nil(week.GetCurrent().GetTarget())
		s.Require().Equal(weekly.String(), week.GetPrevious().GetTarget().String())
	}, owner)
}

func (s *Suite) TestTargetKindAppliedNowKeepsCompletedPeriods() {
	owner := s.signIn()
	weekly := &habitv1.Target{Period: habitv1.Period_PERIOD_WEEK, Amount: 5 * tenth}
	monthly := &habitv1.Target{Period: habitv1.Period_PERIOD_MONTH, Amount: 20 * tenth}
	request := newBoard()
	request.Target = weekly

	s.withinOneDay(func() {
		board := owner.createBoardWith(request)

		s.startTargetsOn(board.GetId(), longAgo)

		changed := owner.setTarget(board, monthly, true)
		week := owner.summarizePeriod(changed, habitv1.Period_PERIOD_WEEK)
		month := owner.summarizePeriod(changed, habitv1.Period_PERIOD_MONTH)

		s.Require().Equal(monthly.String(), changed.GetTarget().String())
		s.Require().Equal(monthly.String(), month.GetCurrent().GetTarget().String())
		s.Require().Nil(month.GetPrevious().GetTarget())
		s.Require().Equal(weekly.String(), week.GetPrevious().GetTarget().String())
	}, owner)
}

func (s *Suite) TestTargetChangeNeedsTheCurrentVersionAndAnActiveBoard() {
	owner := s.signIn()
	board := owner.createBoard()
	daily := &habitv1.Target{Period: habitv1.Period_PERIOD_DAY, Amount: tenth}

	changed := owner.setTarget(board, daily, true)

	_, err := owner.boards.SetBoardTarget(s.T().Context(), &habitv1.SetBoardTargetRequest{
		Id:      board.GetId(),
		Version: board.GetVersion(),
		Target:  daily,
	})
	s.requireCode(connect.CodeAborted, err)

	archived, err := owner.boards.ArchiveBoard(s.T().Context(), &habitv1.ArchiveBoardRequest{
		Id:      board.GetId(),
		Version: changed.GetVersion(),
	})
	s.Require().NoError(err)

	_, err = owner.boards.SetBoardTarget(s.T().Context(), &habitv1.SetBoardTargetRequest{
		Id:      board.GetId(),
		Version: archived.GetBoard().GetVersion(),
		Target:  daily,
	})
	s.requireCode(connect.CodeFailedPrecondition, err)
}

func (s *Suite) TestDayAndYearTargetsJudgeTheirCalendarPeriods() {
	owner := s.signIn()
	daily := &habitv1.Target{Period: habitv1.Period_PERIOD_DAY, Amount: tenth}
	yearly := &habitv1.Target{Period: habitv1.Period_PERIOD_YEAR, Amount: 100 * tenth}

	s.withinOneDay(func() {
		today := owner.calendarToday()
		yesterday := today.AddDate(0, 0, -1)
		yearStart := owner.startOfYear()
		yearEnd := yearStart.AddDate(1, 0, -1)
		lastYearStart := yearStart.AddDate(-1, 0, 0)
		lastYearEnd := yearStart.AddDate(0, 0, -1)

		for name, test := range map[string]struct {
			target   *habitv1.Target
			recorded []time.Time
			current  *habitv1.PeriodTotal
			previous *habitv1.PeriodTotal
		}{
			"day": {
				target:   daily,
				recorded: []time.Time{today, today, yesterday},
				current:  withTarget(periodTotal(dateOf(today), dateOf(today), 2), daily),
				previous: periodTotal(dateOf(yesterday), dateOf(yesterday), 1),
			},
			"year from January 1 to December 31": {
				target:   yearly,
				recorded: []time.Time{yearStart, today, lastYearEnd, lastYearStart},
				current:  withTarget(periodTotal(dateOf(yearStart), dateOf(yearEnd), 2), yearly),
				previous: periodTotal(dateOf(lastYearStart), dateOf(lastYearEnd), 2),
			},
		} {
			s.Run(name, func() {
				board := owner.createBoardWithTarget(test.target)

				owner.recordAll(board, datesOf(test.recorded...)...)

				totals := owner.summarizePeriod(board, test.target.GetPeriod())

				s.Require().Equal(test.target.String(), board.GetTarget().String())
				s.Require().Nil(board.GetScheduledTarget())
				s.Require().Equal(test.current.String(), totals.GetCurrent().String())
				s.Require().Equal(test.previous.String(), totals.GetPrevious().String())
			})
		}
	}, owner)
}

func (s *Suite) TestBackdatedEntriesAreJudgedAgainstTheTargetOfTheirPeriod() {
	owner := s.signIn()
	before := &habitv1.Target{Period: habitv1.Period_PERIOD_WEEK, Amount: 5 * tenth}
	after := &habitv1.Target{Period: habitv1.Period_PERIOD_WEEK, Amount: 3 * tenth}

	s.withinOneDay(func() {
		board := owner.createBoardWithTarget(before)

		s.startTargetsOn(board.GetId(), longAgo)

		changed := owner.setTarget(board, after, true)
		lastWeek := owner.day(-7)
		thisWeekStart := owner.startOfWeek()
		thisWeek := func(clicks int32) *habitv1.PeriodTotal {
			return periodTotal(dateOf(thisWeekStart), dateOf(thisWeekStart.AddDate(0, 0, 6)), clicks)
		}
		previousWeek := func(clicks int32) *habitv1.PeriodTotal {
			return periodTotal(dateOf(thisWeekStart.AddDate(0, 0, -7)), dateOf(thisWeekStart.AddDate(0, 0, -1)), clicks)
		}

		owner.recordAll(changed, lastWeek, owner.today())

		backdated, err := owner.recordOn(changed, uuid.NewV4().String(), lastWeek)
		s.Require().NoError(err)

		past := owner.summarizePeriodOn(changed, habitv1.Period_PERIOD_WEEK, lastWeek)
		current := owner.summarizePeriod(changed, habitv1.Period_PERIOD_WEEK)

		s.Require().Equal(withTarget(previousWeek(2), before).String(), past.GetCurrent().String())
		s.Require().Equal(past.GetCurrent().String(), current.GetPrevious().String())
		s.Require().Equal(withTarget(thisWeek(1), after).String(), current.GetCurrent().String())

		_, err = owner.entries.UpdateEntry(s.T().Context(), &habitv1.UpdateEntryRequest{
			Id:      backdated.GetId(),
			BoardId: changed.GetId(),
			Version: backdated.GetVersion(),
			Amount:  3 * tenth,
		})
		s.Require().NoError(err)

		corrected := owner.summarizePeriod(changed, habitv1.Period_PERIOD_WEEK)
		correctedWeek := previousWeek(2)
		correctedWeek.Total = 4 * tenth

		s.Require().Equal(withTarget(correctedWeek, before).String(), corrected.GetPrevious().String())
		s.Require().Equal(withTarget(thisWeek(1), after).String(), corrected.GetCurrent().String())
	}, owner)
}

func (s *Suite) TestTargetKindSwitchAppliedNowStartsOnTheLaterPeriodStart() {
	owner := s.signIn()
	weekly := &habitv1.Target{Period: habitv1.Period_PERIOD_WEEK, Amount: 5 * tenth}
	monthly := &habitv1.Target{Period: habitv1.Period_PERIOD_MONTH, Amount: 20 * tenth}

	for name, test := range map[string]struct {
		before *habitv1.Target
		after  *habitv1.Target
	}{
		"weekly to monthly": {before: weekly, after: monthly},
		"monthly to weekly": {before: monthly, after: weekly},
	} {
		s.Run(name, func() {
			s.withinOneDay(func() {
				board := owner.createBoardWithTarget(test.before)

				s.startTargetsOn(board.GetId(), longAgo)

				changed := owner.setTarget(board, test.after, true)
				changeStart := later(owner.startOfWeek(), owner.startOfMonth())
				totals := owner.summarizePeriod(changed, test.before.GetPeriod())

				s.Require().Equal(test.after.String(), changed.GetTarget().String())
				s.Require().Nil(changed.GetScheduledTarget())
				s.Require().Equal([]time.Time{longAgo, changeStart}, s.storedTargetStarts(board.GetId()))
				s.Require().Equal(test.before.String(), totals.GetPrevious().GetTarget().String())
			}, owner)
		})
	}
}

func (s *Suite) TestPeriodsThatBeganBeforeATargetSwitchKeepTheOldTarget() {
	owner := s.signIn()
	weekly := &habitv1.Target{Period: habitv1.Period_PERIOD_WEEK, Amount: 5 * tenth}
	monthly := &habitv1.Target{Period: habitv1.Period_PERIOD_MONTH, Amount: 20 * tenth}

	for name, test := range map[string]struct {
		before      *habitv1.Target
		beforeStart *date.Date
		after       *habitv1.Target
		afterStart  *date.Date
		recorded    []*date.Date
		kept        *habitv1.PeriodTotal
		switched    *habitv1.PeriodTotal
	}{
		"a week that began in the previous month keeps the weekly target": {
			before:      weekly,
			beforeStart: january(5),
			after:       monthly,
			afterStart:  april(1),
			recorded:    []*date.Date{march(31), april(2)},
			kept:        withTarget(periodTotal(march(30), april(5), 2), weekly),
			switched:    withTarget(periodTotal(april(1), april(30), 1), monthly),
		},
		"a month that began before the week keeps the monthly target": {
			before:      monthly,
			beforeStart: january(1),
			after:       weekly,
			afterStart:  march(9),
			recorded:    []*date.Date{march(2), march(11)},
			kept:        withTarget(periodTotal(march(1), march(31), 2), monthly),
			switched:    withTarget(periodTotal(march(9), march(15), 1), weekly),
		},
	} {
		s.Run(name, func() {
			board := owner.createBoard()

			s.storeTarget(board.GetId(), test.beforeStart, test.before)
			s.storeTarget(board.GetId(), test.afterStart, test.after)
			owner.recordAll(board, test.recorded...)

			kept := owner.summarizePeriodOn(board, test.before.GetPeriod(), test.recorded[1])
			switched := owner.summarizePeriodOn(board, test.after.GetPeriod(), test.recorded[1])

			s.Require().Equal(test.kept.String(), kept.GetCurrent().String())
			s.Require().Equal(test.switched.String(), switched.GetCurrent().String())
		})
	}
}

var longAgo = time.Date(2000, time.January, 3, 0, 0, 0, 0, time.UTC)

func (c *client) setTarget(board *habitv1.Board, target *habitv1.Target, now bool) *habitv1.Board {
	response, err := c.boards.SetBoardTarget(c.suite.T().Context(), &habitv1.SetBoardTargetRequest{
		Id:                   board.GetId(),
		Version:              board.GetVersion(),
		Target:               target,
		ApplyToCurrentPeriod: now,
	})
	c.suite.Require().NoError(err)

	return response.GetBoard()
}

func (c *client) summarizePeriod(board *habitv1.Board, period habitv1.Period) *habitv1.SummarizePeriodResponse {
	return c.summarizePeriodOn(board, period, c.today())
}

func (c *client) firstDayOfNextMonth() *date.Date {
	return dateOf(c.startOfMonth().AddDate(0, 1, 0))
}
