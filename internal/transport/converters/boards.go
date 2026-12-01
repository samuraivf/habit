package converters

import (
	"uuid"

	"github.com/samber/lo"

	"github.com/samuraivf/habit/internal/domain/amount"
	"github.com/samuraivf/habit/internal/domain/board"
	habitv1 "github.com/samuraivf/habit/internal/gen/habit/v1"
	"github.com/samuraivf/habit/internal/services/boards"
)

var (
	colors = map[habitv1.BoardColor]board.Color{
		habitv1.BoardColor_BOARD_COLOR_TEAL:   board.Teal,
		habitv1.BoardColor_BOARD_COLOR_BLUE:   board.Blue,
		habitv1.BoardColor_BOARD_COLOR_VIOLET: board.Violet,
		habitv1.BoardColor_BOARD_COLOR_ROSE:   board.Rose,
		habitv1.BoardColor_BOARD_COLOR_AMBER:  board.Amber,
		habitv1.BoardColor_BOARD_COLOR_GREEN:  board.Green,
	}
	colorMessages = lo.Invert(colors)
)

func BoardMessage(value board.Board) *habitv1.Board {
	message := &habitv1.Board{
		Id:           value.ID.String(),
		Name:         value.Name,
		Unit:         value.Unit,
		UnitSingular: value.UnitSingular,
		ClickAmount:  int64(value.ClickAmount),
		Color:        colorMessages[value.Color],
		Archived:     value.Archived(),
		Version:      value.Version,
		Target:       TargetMessage(value.Target),
	}

	if value.ScheduledTarget != nil {
		message.ScheduledTarget = &habitv1.ScheduledTarget{
			Target: TargetMessage(value.ScheduledTarget.Target),
			Start:  DateMessage(value.ScheduledTarget.StartsOn),
		}
	}

	return message
}

func ListBoardsParams(req *habitv1.ListBoardsRequest) boards.ListBoardsParams {
	return boards.ListBoardsParams{
		AfterID:  pageCursor(req.GetPage()),
		Limit:    pageSize(req.GetPage()),
		Archived: req.GetArchived(),
	}
}

func ListBoardsResponse(list []board.Board, limit int32) *habitv1.ListBoardsResponse {
	return &habitv1.ListBoardsResponse{
		Boards: lo.Map(list, func(value board.Board, _ int) *habitv1.Board { return BoardMessage(value) }),
		Page:   nextPage(list, limit, func(value board.Board) uuid.UUID { return value.ID }),
	}
}

func CreateBoardParams(req *habitv1.CreateBoardRequest) boards.CreateBoardParams {
	return boards.CreateBoardParams{
		RequestID:    ID(req.GetRequestId()),
		Name:         req.GetName(),
		Unit:         req.GetUnit(),
		UnitSingular: req.GetUnitSingular(),
		ClickAmount:  amount.Amount(req.GetClickAmount()),
		Color:        colors[req.GetColor()],
		Target:       Target(req.GetTarget()),
	}
}

func UpdateBoardParams(req *habitv1.UpdateBoardRequest) boards.UpdateBoardParams {
	params := boards.UpdateBoardParams{
		BoardID:         ID(req.GetId()),
		Name:            req.Name,
		ExpectedVersion: req.GetVersion(),
	}

	if req.ClickAmount != nil {
		params.ClickAmount = new(amount.Amount(req.GetClickAmount()))
	}

	if req.Color != nil {
		params.Color = new(colors[req.GetColor()])
	}

	return params
}

func ArchiveBoardParams(req *habitv1.ArchiveBoardRequest) boards.BoardVersionParams {
	return boards.BoardVersionParams{BoardID: ID(req.GetId()), ExpectedVersion: req.GetVersion()}
}

func RestoreBoardParams(req *habitv1.RestoreBoardRequest) boards.BoardVersionParams {
	return boards.BoardVersionParams{BoardID: ID(req.GetId()), ExpectedVersion: req.GetVersion()}
}

func SetBoardTargetParams(req *habitv1.SetBoardTargetRequest) boards.SetBoardTargetParams {
	return boards.SetBoardTargetParams{
		BoardID:              ID(req.GetId()),
		ExpectedVersion:      req.GetVersion(),
		Target:               Target(req.GetTarget()),
		ApplyToCurrentPeriod: req.GetApplyToCurrentPeriod(),
	}
}
