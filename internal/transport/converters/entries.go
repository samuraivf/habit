package converters

import (
	"uuid"

	"github.com/samber/lo"
	"google.golang.org/protobuf/types/known/timestamppb"

	"github.com/samuraivf/habit/internal/domain/amount"
	"github.com/samuraivf/habit/internal/domain/board"
	habitv1 "github.com/samuraivf/habit/internal/gen/habit/v1"
	"github.com/samuraivf/habit/internal/services/boards"
)

func EntryMessage(entry board.Entry) *habitv1.Entry {
	return &habitv1.Entry{
		Id:         entry.ID.String(),
		BoardId:    entry.BoardID.String(),
		Amount:     int64(entry.Amount),
		Date:       DateMessage(entry.ActivityDate),
		Version:    entry.Version,
		CreateTime: timestamppb.New(entry.CreatedAt),
	}
}

func DailyTotalMessage(day board.DayTotal) *habitv1.DailyTotal {
	return &habitv1.DailyTotal{
		Date:       DateMessage(day.ActivityDate),
		Amount:     int64(day.Amount),
		EntryCount: day.EntryCount,
	}
}

func ListEntriesParams(req *habitv1.ListEntriesRequest) (boards.ListEntriesParams, error) {
	start, end, err := DateRange("dates", req.GetDates())
	if err != nil {
		return boards.ListEntriesParams{}, err
	}

	return boards.ListEntriesParams{
		BoardID: ID(req.GetBoardId()),
		Start:   start,
		End:     end,
		AfterID: pageCursor(req.GetPage()),
		Limit:   pageSize(req.GetPage()),
	}, nil
}

func ListEntriesResponse(list []board.Entry, limit int32) *habitv1.ListEntriesResponse {
	return &habitv1.ListEntriesResponse{
		Entries: lo.Map(list, func(entry board.Entry, _ int) *habitv1.Entry { return EntryMessage(entry) }),
		Page:    nextPage(list, limit, func(entry board.Entry) uuid.UUID { return entry.ID }),
	}
}

func CreateEntryParams(req *habitv1.CreateEntryRequest) (boards.CreateEntryParams, error) {
	day, err := Date("date", req.GetDate())
	if err != nil {
		return boards.CreateEntryParams{}, err
	}

	return boards.CreateEntryParams{
		RequestID:    ID(req.GetRequestId()),
		BoardID:      ID(req.GetBoardId()),
		Amount:       amount.Amount(req.GetAmount()),
		ActivityDate: day,
	}, nil
}

func UpdateEntryParams(req *habitv1.UpdateEntryRequest) boards.UpdateEntryParams {
	return boards.UpdateEntryParams{
		BoardID:         ID(req.GetBoardId()),
		EntryID:         ID(req.GetId()),
		ExpectedVersion: req.GetVersion(),
		Amount:          amount.Amount(req.GetAmount()),
	}
}

func DeleteEntryParams(req *habitv1.DeleteEntryRequest) boards.DeleteEntryParams {
	return boards.DeleteEntryParams{
		BoardID:         ID(req.GetBoardId()),
		EntryID:         ID(req.GetId()),
		ExpectedVersion: req.GetVersion(),
	}
}

func SummarizeEntriesParams(req *habitv1.SummarizeEntriesRequest) (boards.SummarizeEntriesParams, error) {
	start, end, err := DateRange("dates", req.GetDates())
	if err != nil {
		return boards.SummarizeEntriesParams{}, err
	}

	return boards.SummarizeEntriesParams{BoardID: ID(req.GetBoardId()), Start: start, End: end}, nil
}

func SummarizeEntriesResponse(summary board.Summary) *habitv1.SummarizeEntriesResponse {
	return &habitv1.SummarizeEntriesResponse{
		Days: lo.Map(
			summary.Days,
			func(day board.DayTotal, _ int) *habitv1.DailyTotal { return DailyTotalMessage(day) },
		),
		Total:      int64(summary.Total),
		EntryCount: summary.EntryCount,
	}
}

func SummarizePeriodParams(req *habitv1.SummarizePeriodRequest) (boards.SummarizePeriodParams, error) {
	day, err := Date("date", req.GetDate())
	if err != nil {
		return boards.SummarizePeriodParams{}, err
	}

	return boards.SummarizePeriodParams{BoardID: ID(req.GetBoardId()), Kind: Period(req.GetPeriod()), Day: day}, nil
}

func SummarizePeriodResponse(summary boards.PeriodSummary) *habitv1.SummarizePeriodResponse {
	return &habitv1.SummarizePeriodResponse{
		Current:  PeriodTotalMessage(summary.Current),
		Previous: PeriodTotalMessage(summary.Previous),
	}
}

func PeriodTotalMessage(total board.PeriodTotal) *habitv1.PeriodTotal {
	return &habitv1.PeriodTotal{
		Dates:      DateRangeMessage(total.Range.Start, total.Range.End),
		Total:      int64(total.Total),
		EntryCount: total.EntryCount,
		Target:     TargetMessage(total.Target),
	}
}
