package period

import "time"

type Kind string

const (
	Day   Kind = "day"
	Week  Kind = "week"
	Month Kind = "month"
	Year  Kind = "year"
)

type Range struct {
	Kind  Kind
	Start time.Time
	End   time.Time
}

func Containing(kind Kind, day time.Time, weekStart time.Weekday) Range {
	day = time.Date(day.Year(), day.Month(), day.Day(), 0, 0, 0, 0, time.UTC)

	var start, next time.Time

	switch kind {
	case Day:
		start, next = day, day.AddDate(0, 0, 1)
	case Week:
		start = day.AddDate(0, 0, -((int(day.Weekday()) - int(weekStart) + 7) % 7))
		next = start.AddDate(0, 0, 7)
	case Month:
		start = time.Date(day.Year(), day.Month(), 1, 0, 0, 0, 0, time.UTC)
		next = start.AddDate(0, 1, 0)
	case Year:
		start = time.Date(day.Year(), time.January, 1, 0, 0, 0, 0, time.UTC)
		next = start.AddDate(1, 0, 0)
	}

	return Range{Kind: kind, Start: start, End: next.AddDate(0, 0, -1)}
}

func (r Range) Previous(weekStart time.Weekday) Range {
	return Containing(r.Kind, r.Start.AddDate(0, 0, -1), weekStart)
}

func (r Range) Next(weekStart time.Weekday) Range {
	return Containing(r.Kind, r.End.AddDate(0, 0, 1), weekStart)
}

func Today(timezone string, now time.Time) time.Time {
	location, err := time.LoadLocation(timezone)
	if err != nil {
		location = time.UTC
	}

	local := now.In(location)

	return time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, time.UTC)
}
