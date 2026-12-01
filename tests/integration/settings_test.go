package integration_test

import (
	"uuid"

	"connectrpc.com/connect/v2"
	"google.golang.org/genproto/googleapis/type/date"
	"google.golang.org/genproto/googleapis/type/dayofweek"

	habitv1 "github.com/samuraivf/habit/internal/gen/habit/v1"
)

func (s *Suite) TestWorkspaceSettingsChangeTheSessionAndToday() {
	owner := s.signInFrom("Pacific/Pago_Pago")
	east := s.signInFrom("Pacific/Kiritimati")
	board := owner.createBoard()

	owner.updateWorkspace("Pacific/Kiritimati", dayofweek.DayOfWeek_SUNDAY)

	workspace := owner.currentSession().GetWorkspace()
	s.Require().Equal("Pacific/Kiritimati", workspace.GetTimeZone())
	s.Require().Equal(dayofweek.DayOfWeek_SUNDAY, workspace.GetWeekStart())
	s.Require().Equal("Pacific/Kiritimati", s.storedTimezone(owner))

	s.withinOneDay(func() {
		_, err := owner.recordOn(board, uuid.NewV4().String(), east.today())
		s.Require().NoError(err)
	}, east)
}

func (s *Suite) TestSettingsChangedOnTwoDevicesBothSurvive() {
	owner := s.signInFrom("Europe/Kyiv")

	_, err := owner.session.UpdateWorkspace(s.T().Context(), &habitv1.UpdateWorkspaceRequest{
		TimeZone: new("Asia/Tokyo"),
	})
	s.Require().NoError(err)

	response, err := owner.session.UpdateWorkspace(s.T().Context(), &habitv1.UpdateWorkspaceRequest{
		WeekStart: new(dayofweek.DayOfWeek_SUNDAY),
	})
	s.Require().NoError(err)

	s.Require().Equal("Asia/Tokyo", response.GetWorkspace().GetTimeZone())
	s.Require().Equal(dayofweek.DayOfWeek_SUNDAY, response.GetWorkspace().GetWeekStart())
	s.Require().Equal("Asia/Tokyo", s.storedTimezone(owner))
}

func (s *Suite) TestLegacyTimezoneNamesAreStoredUnderTheirCurrentName() {
	owner := s.signInFrom("Europe/Kiev")
	s.Require().Equal("Europe/Kyiv", owner.currentSession().GetWorkspace().GetTimeZone())

	response, err := owner.session.UpdateWorkspace(s.T().Context(), &habitv1.UpdateWorkspaceRequest{
		TimeZone: new("Asia/Calcutta"),
	})
	s.Require().NoError(err)
	s.Require().Equal("Asia/Kolkata", response.GetWorkspace().GetTimeZone())
	s.Require().Equal("Asia/Kolkata", s.storedTimezone(owner))
}

func (s *Suite) TestWorkspaceSettingsRejectInvalidValues() {
	owner := s.signIn()

	for name, request := range map[string]*habitv1.UpdateWorkspaceRequest{
		"unknown timezone": {TimeZone: new("Mars/Olympus")},
		"local timezone":   {TimeZone: new("Local")},
		"empty timezone":   {TimeZone: new("")},
		"no change":        {},
		"Wednesday start":  {WeekStart: new(dayofweek.DayOfWeek_WEDNESDAY)},
	} {
		s.Run(name, func() {
			_, err := owner.session.UpdateWorkspace(s.T().Context(), request)
			s.requireCode(connect.CodeInvalidArgument, err)
		})
	}

	s.Require().Equal("UTC", s.storedTimezone(owner))
}

func (s *Suite) TestTimezoneChangeKeepsRecordedActivityDates() {
	owner := s.signIn()
	board := owner.createBoard()
	recorded := []*date.Date{owner.day(-30), owner.day(-1), owner.day(-1), owner.today()}

	owner.recordAll(board, recorded...)

	dates := &habitv1.DateRange{Start: owner.day(-31), End: owner.day(1)}
	listed := owner.entriesBetween(board.GetId(), dates)
	entries := protoStrings(listed)
	stored := s.storedDays(listed)
	totals := owner.summarizeEntries(board.GetId(), dates)

	s.Require().Len(entries, len(recorded))
	s.Require().Len(totals.GetDays(), 3)

	for _, timezone := range []string{"Pacific/Kiritimati", "Pacific/Pago_Pago"} {
		s.Run(timezone, func() {
			owner.updateWorkspace(timezone, dayofweek.DayOfWeek_MONDAY)

			s.Require().Equal(entries, protoStrings(owner.entriesBetween(board.GetId(), dates)))
			s.Require().Equal(stored, s.storedDays(listed))
			s.Require().Equal(totals.String(), owner.summarizeEntries(board.GetId(), dates).String())
		})
	}
}

func (c *client) updateWorkspace(timezone string, weekStart dayofweek.DayOfWeek) {
	response, err := c.session.UpdateWorkspace(c.suite.T().Context(), &habitv1.UpdateWorkspaceRequest{
		TimeZone:  &timezone,
		WeekStart: &weekStart,
	})
	c.suite.Require().NoError(err)
	c.suite.Require().Equal(timezone, response.GetWorkspace().GetTimeZone())

	c.useTimezone(timezone)
}
