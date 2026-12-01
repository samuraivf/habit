package handlers

import (
	"context"

	habitv1 "github.com/samuraivf/habit/internal/gen/habit/v1"
	"github.com/samuraivf/habit/internal/services/boards"
	"github.com/samuraivf/habit/internal/transport/converters"
	"github.com/samuraivf/habit/internal/transport/middleware"
)

type Entries struct {
	boards *boards.Service
}

func NewEntries(service *boards.Service) *Entries {
	return &Entries{boards: service}
}

func (h *Entries) ListEntries(
	ctx context.Context,
	req *habitv1.ListEntriesRequest,
) (*habitv1.ListEntriesResponse, error) {
	params, err := converters.ListEntriesParams(req)
	if err != nil {
		return nil, err
	}

	list, err := h.boards.ListEntries(ctx, middleware.CurrentWorkspace(ctx), params)
	if err != nil {
		return nil, err
	}

	return converters.ListEntriesResponse(list, params.Limit), nil
}

func (h *Entries) CreateEntry(
	ctx context.Context,
	req *habitv1.CreateEntryRequest,
) (*habitv1.CreateEntryResponse, error) {
	params, err := converters.CreateEntryParams(req)
	if err != nil {
		return nil, err
	}

	entry, err := h.boards.CreateEntry(ctx, middleware.CurrentWorkspace(ctx), params)
	if err != nil {
		return nil, err
	}

	return &habitv1.CreateEntryResponse{Entry: converters.EntryMessage(entry)}, nil
}

func (h *Entries) UpdateEntry(
	ctx context.Context,
	req *habitv1.UpdateEntryRequest,
) (*habitv1.UpdateEntryResponse, error) {
	entry, err := h.boards.UpdateEntry(ctx, middleware.CurrentWorkspace(ctx), converters.UpdateEntryParams(req))
	if err != nil {
		return nil, err
	}

	return &habitv1.UpdateEntryResponse{Entry: converters.EntryMessage(entry)}, nil
}

func (h *Entries) DeleteEntry(
	ctx context.Context,
	req *habitv1.DeleteEntryRequest,
) (*habitv1.DeleteEntryResponse, error) {
	err := h.boards.DeleteEntry(ctx, middleware.CurrentWorkspace(ctx), converters.DeleteEntryParams(req))
	if err != nil {
		return nil, err
	}

	return &habitv1.DeleteEntryResponse{}, nil
}

func (h *Entries) SummarizeEntries(
	ctx context.Context,
	req *habitv1.SummarizeEntriesRequest,
) (*habitv1.SummarizeEntriesResponse, error) {
	params, err := converters.SummarizeEntriesParams(req)
	if err != nil {
		return nil, err
	}

	summary, err := h.boards.SummarizeEntries(ctx, middleware.CurrentWorkspace(ctx), params)
	if err != nil {
		return nil, err
	}

	return converters.SummarizeEntriesResponse(summary), nil
}

func (h *Entries) SummarizePeriod(
	ctx context.Context,
	req *habitv1.SummarizePeriodRequest,
) (*habitv1.SummarizePeriodResponse, error) {
	params, err := converters.SummarizePeriodParams(req)
	if err != nil {
		return nil, err
	}

	summary, err := h.boards.SummarizePeriod(ctx, middleware.CurrentWorkspace(ctx), params)
	if err != nil {
		return nil, err
	}

	return converters.SummarizePeriodResponse(summary), nil
}
