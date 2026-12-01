package repository

import (
	"context"
	"fmt"
	"time"
	"uuid"

	"github.com/samber/lo"

	"github.com/samuraivf/habit/internal/database/storage"
	"github.com/samuraivf/habit/internal/domain/amount"
	"github.com/samuraivf/habit/internal/domain/board"
)

type EntryKey struct {
	BoardKey

	EntryID uuid.UUID
}

type EntryFilter struct {
	Key   BoardKey
	Dates DateRange
	Page  Page
}

func (r *Repository) CreateEntry(ctx context.Context, created board.Entry, now time.Time) error {
	err := matched(r.queries.CreateEntry(ctx, storage.CreateEntryParams{
		ID:           created.ID,
		WorkspaceID:  created.WorkspaceID,
		BoardID:      created.BoardID,
		Amount:       int64(created.Amount),
		ActivityDate: created.ActivityDate,
		Version:      created.Version,
		Now:          now,
	}))
	if err != nil {
		return fmt.Errorf("insert entry %s: %w", created.ID, err)
	}

	return nil
}

func (r *Repository) GetEntry(ctx context.Context, key EntryKey) (board.Entry, error) {
	row, err := r.queries.GetEntry(ctx, storage.GetEntryParams{
		WorkspaceID: key.WorkspaceID,
		BoardID:     key.BoardID,
		ID:          key.EntryID,
	})
	if err != nil {
		return board.Entry{}, fmt.Errorf("select entry %s: %w", key.EntryID, notFound(err, "entry"))
	}

	return entryFrom(row), nil
}

func (r *Repository) GetEntryForUpdate(ctx context.Context, key EntryKey) (board.Entry, error) {
	row, err := r.queries.GetEntryForUpdate(ctx, storage.GetEntryForUpdateParams{
		WorkspaceID: key.WorkspaceID,
		BoardID:     key.BoardID,
		ID:          key.EntryID,
	})
	if err != nil {
		return board.Entry{}, fmt.Errorf("select entry %s for update: %w", key.EntryID, notFound(err, "entry"))
	}

	return entryFrom(storage.GetEntryRow(row)), nil
}

func (r *Repository) ListEntries(ctx context.Context, filter EntryFilter) ([]board.Entry, error) {
	rows, err := r.queries.ListEntries(ctx, storage.ListEntriesParams{
		WorkspaceID: filter.Key.WorkspaceID,
		BoardID:     filter.Key.BoardID,
		StartDate:   filter.Dates.Start,
		EndDate:     filter.Dates.End,
		AfterID:     filter.Page.AfterID,
		PageLimit:   filter.Page.Limit,
	})
	if err != nil {
		return nil, fmt.Errorf("select entries of board %s: %w", filter.Key.BoardID, err)
	}

	return lo.Map(rows, func(row storage.ListEntriesRow, _ int) board.Entry {
		return entryFrom(storage.GetEntryRow(row))
	}), nil
}

func (r *Repository) UpdateEntry(ctx context.Context, updated board.Entry, expectedVersion int64, now time.Time) error {
	err := matched(r.queries.UpdateEntry(ctx, storage.UpdateEntryParams{
		WorkspaceID:     updated.WorkspaceID,
		BoardID:         updated.BoardID,
		ID:              updated.ID,
		Amount:          int64(updated.Amount),
		Version:         updated.Version,
		ExpectedVersion: expectedVersion,
		Now:             now,
	}))
	if err != nil {
		return fmt.Errorf("update entry %s: %w", updated.ID, err)
	}

	return nil
}

func (r *Repository) DeleteEntry(ctx context.Context, key EntryKey, expectedVersion int64) error {
	err := matched(r.queries.DeleteEntry(ctx, storage.DeleteEntryParams{
		WorkspaceID:     key.WorkspaceID,
		BoardID:         key.BoardID,
		ID:              key.EntryID,
		ExpectedVersion: expectedVersion,
	}))
	if err != nil {
		return fmt.Errorf("delete entry %s: %w", key.EntryID, err)
	}

	return nil
}

func (r *Repository) ListDailyTotals(ctx context.Context, key BoardKey, dates DateRange) ([]board.DayTotal, error) {
	rows, err := r.queries.ListDailyTotals(ctx, storage.ListDailyTotalsParams{
		WorkspaceID: key.WorkspaceID,
		BoardID:     key.BoardID,
		StartDate:   dates.Start,
		EndDate:     dates.End,
	})
	if err != nil {
		return nil, fmt.Errorf("select daily totals of board %s: %w", key.BoardID, err)
	}

	return lo.Map(rows, func(row storage.ListDailyTotalsRow, _ int) board.DayTotal {
		return board.DayTotal{
			ActivityDate: row.ActivityDate,
			Amount:       amount.Amount(row.Amount),
			EntryCount:   row.EntryCount,
		}
	}), nil
}

func (r *Repository) SumEntries(ctx context.Context, key BoardKey, dates DateRange) (amount.Amount, int32, error) {
	row, err := r.queries.SumEntries(ctx, storage.SumEntriesParams{
		WorkspaceID: key.WorkspaceID,
		BoardID:     key.BoardID,
		StartDate:   dates.Start,
		EndDate:     dates.End,
	})
	if err != nil {
		return 0, 0, fmt.Errorf("sum entries of board %s: %w", key.BoardID, err)
	}

	return amount.Amount(row.Amount), row.EntryCount, nil
}

func entryFrom(row storage.GetEntryRow) board.Entry {
	return board.Entry{
		ID:           row.ID,
		WorkspaceID:  row.WorkspaceID,
		BoardID:      row.BoardID,
		Amount:       amount.Amount(row.Amount),
		ActivityDate: row.ActivityDate,
		Version:      row.Version,
		CreatedAt:    row.CreatedAt,
	}
}
