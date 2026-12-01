package converters

import (
	"time"

	"github.com/samber/lo"
	"google.golang.org/genproto/googleapis/type/dayofweek"

	"github.com/samuraivf/habit/internal/domain/account"
	"github.com/samuraivf/habit/internal/domain/failure"
	habitv1 "github.com/samuraivf/habit/internal/gen/habit/v1"
)

func SessionMessage(user account.CurrentUser) *habitv1.Session {
	return &habitv1.Session{
		DisplayName: user.DisplayName,
		CsrfToken:   user.CSRFToken,
		Workspace:   WorkspaceMessage(user.Workspace),
	}
}

func WorkspaceMessage(workspace account.Workspace) *habitv1.Workspace {
	return &habitv1.Workspace{
		Id:        workspace.ID.String(),
		TimeZone:  workspace.Timezone,
		WeekStart: DayOfWeekMessage(workspace.WeekStart),
	}
}

func WorkspaceChange(current account.Workspace, req *habitv1.UpdateWorkspaceRequest) (account.WorkspaceChange, error) {
	change := account.WorkspaceChange{ID: current.ID}

	if req.TimeZone != nil {
		timezone := account.CanonicalTimezone(req.GetTimeZone())

		if _, err := time.LoadLocation(timezone); err != nil || timezone == "Local" {
			return account.WorkspaceChange{}, failure.Invalid("time_zone", "must be an IANA timezone")
		}

		change.Timezone = &timezone
	}

	if req.WeekStart != nil {
		change.WeekStart = new(DayOfWeek(req.GetWeekStart()))
	}

	return change, nil
}

var weekdays = map[dayofweek.DayOfWeek]time.Weekday{
	dayofweek.DayOfWeek_MONDAY:    time.Monday,
	dayofweek.DayOfWeek_TUESDAY:   time.Tuesday,
	dayofweek.DayOfWeek_WEDNESDAY: time.Wednesday,
	dayofweek.DayOfWeek_THURSDAY:  time.Thursday,
	dayofweek.DayOfWeek_FRIDAY:    time.Friday,
	dayofweek.DayOfWeek_SATURDAY:  time.Saturday,
	dayofweek.DayOfWeek_SUNDAY:    time.Sunday,
}

var weekdayMessages = lo.Invert(weekdays)

func DayOfWeek(value dayofweek.DayOfWeek) time.Weekday {
	return weekdays[value]
}

func DayOfWeekMessage(value time.Weekday) dayofweek.DayOfWeek {
	return weekdayMessages[value]
}
