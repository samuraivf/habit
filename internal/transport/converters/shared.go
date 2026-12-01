package converters

import (
	"time"
	"uuid"

	"google.golang.org/genproto/googleapis/type/date"

	"github.com/samuraivf/habit/internal/domain/failure"
	habitv1 "github.com/samuraivf/habit/internal/gen/habit/v1"
)

const (
	defaultPageSize = 50
	maxYear         = 9999
)

func ID(value string) uuid.UUID {
	return uuid.MustParse(value)
}

func Date(field string, value *date.Date) (time.Time, error) {
	day := time.Date(int(value.GetYear()), time.Month(value.GetMonth()), int(value.GetDay()), 0, 0, 0, 0, time.UTC)

	if value.GetYear() < 1 || value.GetYear() > maxYear ||
		day.Month() != time.Month(value.GetMonth()) || day.Day() != int(value.GetDay()) {
		return time.Time{}, failure.Invalid(field, "must be a calendar date")
	}

	return day, nil
}

func DateRange(field string, value *habitv1.DateRange) (time.Time, time.Time, error) {
	start, err := Date(field+".start", value.GetStart())
	if err != nil {
		return time.Time{}, time.Time{}, err
	}

	end, err := Date(field+".end", value.GetEnd())
	if err != nil {
		return time.Time{}, time.Time{}, err
	}

	if end.Before(start) {
		return time.Time{}, time.Time{}, failure.Invalid(field, "must end on or after its start")
	}

	return start, end, nil
}

func DateMessage(value time.Time) *date.Date {
	//nolint:gosec // Dates come from PostgreSQL or the converters above, whose years fit in int32.
	return &date.Date{Year: int32(value.Year()), Month: int32(value.Month()), Day: int32(value.Day())}
}

func DateRangeMessage(start, end time.Time) *habitv1.DateRange {
	return &habitv1.DateRange{Start: DateMessage(start), End: DateMessage(end)}
}

func pageSize(page *habitv1.PageRequest) int32 {
	if page.GetPageSize() == 0 {
		return defaultPageSize
	}

	return page.GetPageSize()
}

func pageCursor(page *habitv1.PageRequest) *uuid.UUID {
	if page.GetPageToken() == "" {
		return nil
	}

	return new(ID(page.GetPageToken()))
}

func nextPage[T any](items []T, size int32, id func(T) uuid.UUID) *habitv1.PageResponse {
	if len(items) < int(size) || len(items) == 0 {
		return &habitv1.PageResponse{}
	}

	return &habitv1.PageResponse{NextPageToken: id(items[len(items)-1]).String()}
}
