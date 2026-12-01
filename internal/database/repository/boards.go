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

type BoardFilter struct {
	WorkspaceID uuid.UUID
	Archived    bool
	Page        Page
}

type BoardVersion struct {
	Key             BoardKey
	ExpectedVersion int64
}

func (r *Repository) CreateBoard(ctx context.Context, created board.Board, now time.Time) error {
	if err := r.queries.CreateBoard(ctx, storage.CreateBoardParams{
		ID:           created.ID,
		WorkspaceID:  created.WorkspaceID,
		Name:         created.Name,
		Unit:         created.Unit,
		UnitSingular: created.UnitSingular,
		ClickAmount:  int64(created.ClickAmount),
		Color:        string(created.Color),
		Version:      created.Version,
		Now:          now,
	}); err != nil {
		return fmt.Errorf("insert board %s: %w", created.ID, err)
	}

	return nil
}

func (r *Repository) GetBoard(ctx context.Context, key BoardKey) (board.Board, error) {
	row, err := r.queries.GetBoard(ctx, storage.GetBoardParams{WorkspaceID: key.WorkspaceID, ID: key.BoardID})
	if err != nil {
		return board.Board{}, fmt.Errorf("select board %s: %w", key.BoardID, notFound(err, "board"))
	}

	return boardFrom(row), nil
}

func (r *Repository) GetBoardForUpdate(ctx context.Context, key BoardKey) (board.Board, error) {
	row, err := r.queries.GetBoardForUpdate(
		ctx,
		storage.GetBoardForUpdateParams{WorkspaceID: key.WorkspaceID, ID: key.BoardID},
	)
	if err != nil {
		return board.Board{}, fmt.Errorf("select board %s for update: %w", key.BoardID, notFound(err, "board"))
	}

	return boardFrom(storage.GetBoardRow(row)), nil
}

func (r *Repository) GetBoardForShare(ctx context.Context, key BoardKey) (board.Board, error) {
	row, err := r.queries.GetBoardForShare(
		ctx,
		storage.GetBoardForShareParams{WorkspaceID: key.WorkspaceID, ID: key.BoardID},
	)
	if err != nil {
		return board.Board{}, fmt.Errorf("select board %s for share: %w", key.BoardID, notFound(err, "board"))
	}

	return boardFrom(storage.GetBoardRow(row)), nil
}

func (r *Repository) ListBoards(ctx context.Context, filter BoardFilter) ([]board.Board, error) {
	rows, err := r.queries.ListBoards(ctx, storage.ListBoardsParams{
		WorkspaceID: filter.WorkspaceID,
		Archived:    filter.Archived,
		AfterID:     filter.Page.AfterID,
		PageLimit:   filter.Page.Limit,
	})
	if err != nil {
		return nil, fmt.Errorf("select boards of workspace %s: %w", filter.WorkspaceID, err)
	}

	return lo.Map(rows, func(row storage.ListBoardsRow, _ int) board.Board {
		return boardFrom(storage.GetBoardRow(row))
	}), nil
}

func (r *Repository) UpdateBoard(ctx context.Context, updated board.Board, expectedVersion int64, now time.Time) error {
	err := matched(r.queries.UpdateBoard(ctx, storage.UpdateBoardParams{
		WorkspaceID:     updated.WorkspaceID,
		ID:              updated.ID,
		Name:            updated.Name,
		ClickAmount:     int64(updated.ClickAmount),
		Color:           string(updated.Color),
		Version:         updated.Version,
		ExpectedVersion: expectedVersion,
		Now:             now,
	}))
	if err != nil {
		return fmt.Errorf("update board %s: %w", updated.ID, err)
	}

	return nil
}

func (r *Repository) BumpBoardVersion(ctx context.Context, change BoardVersion, now time.Time) error {
	err := matched(r.queries.BumpBoardVersion(ctx, storage.BumpBoardVersionParams{
		WorkspaceID:     change.Key.WorkspaceID,
		ID:              change.Key.BoardID,
		Version:         change.ExpectedVersion + 1,
		ExpectedVersion: change.ExpectedVersion,
		Now:             now,
	}))
	if err != nil {
		return fmt.Errorf("bump version of board %s: %w", change.Key.BoardID, err)
	}

	return nil
}

func (r *Repository) ArchiveBoard(ctx context.Context, change BoardVersion, now time.Time) error {
	err := matched(r.queries.ArchiveBoard(ctx, storage.ArchiveBoardParams{
		WorkspaceID:     change.Key.WorkspaceID,
		ID:              change.Key.BoardID,
		Version:         change.ExpectedVersion + 1,
		ExpectedVersion: change.ExpectedVersion,
		Now:             now,
	}))
	if err != nil {
		return fmt.Errorf("archive board %s: %w", change.Key.BoardID, err)
	}

	return nil
}

func (r *Repository) RestoreBoard(ctx context.Context, change BoardVersion, now time.Time) error {
	err := matched(r.queries.RestoreBoard(ctx, storage.RestoreBoardParams{
		WorkspaceID:     change.Key.WorkspaceID,
		ID:              change.Key.BoardID,
		Version:         change.ExpectedVersion + 1,
		ExpectedVersion: change.ExpectedVersion,
		Now:             now,
	}))
	if err != nil {
		return fmt.Errorf("restore board %s: %w", change.Key.BoardID, err)
	}

	return nil
}

func boardFrom(row storage.GetBoardRow) board.Board {
	return board.Board{
		ID:           row.ID,
		WorkspaceID:  row.WorkspaceID,
		Name:         row.Name,
		Unit:         row.Unit,
		UnitSingular: row.UnitSingular,
		ClickAmount:  amount.Amount(row.ClickAmount),
		Color:        board.Color(row.Color),
		Version:      row.Version,
		ArchivedAt:   row.ArchivedAt,
	}
}
