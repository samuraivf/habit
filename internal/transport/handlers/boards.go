package handlers

import (
	"context"

	habitv1 "github.com/samuraivf/habit/internal/gen/habit/v1"
	"github.com/samuraivf/habit/internal/services/boards"
	"github.com/samuraivf/habit/internal/transport/converters"
	"github.com/samuraivf/habit/internal/transport/middleware"
)

type Boards struct {
	boards *boards.Service
}

func NewBoards(service *boards.Service) *Boards {
	return &Boards{boards: service}
}

func (h *Boards) GetBoard(ctx context.Context, req *habitv1.GetBoardRequest) (*habitv1.GetBoardResponse, error) {
	board, err := h.boards.GetBoard(ctx, middleware.CurrentWorkspace(ctx), converters.ID(req.GetId()))
	if err != nil {
		return nil, err
	}

	return &habitv1.GetBoardResponse{Board: converters.BoardMessage(board)}, nil
}

func (h *Boards) ListBoards(
	ctx context.Context,
	req *habitv1.ListBoardsRequest,
) (*habitv1.ListBoardsResponse, error) {
	params := converters.ListBoardsParams(req)

	list, err := h.boards.ListBoards(ctx, middleware.CurrentWorkspace(ctx), params)
	if err != nil {
		return nil, err
	}

	return converters.ListBoardsResponse(list, params.Limit), nil
}

func (h *Boards) CreateBoard(
	ctx context.Context,
	req *habitv1.CreateBoardRequest,
) (*habitv1.CreateBoardResponse, error) {
	board, err := h.boards.CreateBoard(ctx, middleware.CurrentWorkspace(ctx), converters.CreateBoardParams(req))
	if err != nil {
		return nil, err
	}

	return &habitv1.CreateBoardResponse{Board: converters.BoardMessage(board)}, nil
}

func (h *Boards) UpdateBoard(
	ctx context.Context,
	req *habitv1.UpdateBoardRequest,
) (*habitv1.UpdateBoardResponse, error) {
	board, err := h.boards.UpdateBoard(ctx, middleware.CurrentWorkspace(ctx), converters.UpdateBoardParams(req))
	if err != nil {
		return nil, err
	}

	return &habitv1.UpdateBoardResponse{Board: converters.BoardMessage(board)}, nil
}

func (h *Boards) ArchiveBoard(
	ctx context.Context,
	req *habitv1.ArchiveBoardRequest,
) (*habitv1.ArchiveBoardResponse, error) {
	board, err := h.boards.ArchiveBoard(ctx, middleware.CurrentWorkspace(ctx), converters.ArchiveBoardParams(req))
	if err != nil {
		return nil, err
	}

	return &habitv1.ArchiveBoardResponse{Board: converters.BoardMessage(board)}, nil
}

func (h *Boards) RestoreBoard(
	ctx context.Context,
	req *habitv1.RestoreBoardRequest,
) (*habitv1.RestoreBoardResponse, error) {
	board, err := h.boards.RestoreBoard(ctx, middleware.CurrentWorkspace(ctx), converters.RestoreBoardParams(req))
	if err != nil {
		return nil, err
	}

	return &habitv1.RestoreBoardResponse{Board: converters.BoardMessage(board)}, nil
}

func (h *Boards) SetBoardTarget(
	ctx context.Context,
	req *habitv1.SetBoardTargetRequest,
) (*habitv1.SetBoardTargetResponse, error) {
	board, err := h.boards.SetBoardTarget(ctx, middleware.CurrentWorkspace(ctx), converters.SetBoardTargetParams(req))
	if err != nil {
		return nil, err
	}

	return &habitv1.SetBoardTargetResponse{Board: converters.BoardMessage(board)}, nil
}
