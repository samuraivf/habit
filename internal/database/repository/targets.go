package repository

import (
	"context"
	"errors"
	"fmt"
	"time"
	"uuid"

	"github.com/jackc/pgx/v5"

	"github.com/samuraivf/habit/internal/database/storage"
	"github.com/samuraivf/habit/internal/domain/amount"
	"github.com/samuraivf/habit/internal/domain/board"
	"github.com/samuraivf/habit/internal/domain/period"
)

func (r *Repository) UpsertTarget(ctx context.Context, key BoardKey, dated board.DatedTarget, now time.Time) error {
	params := storage.UpsertTargetParams{
		WorkspaceID: key.WorkspaceID,
		BoardID:     key.BoardID,
		StartsOn:    dated.StartsOn,
		Now:         now,
	}

	if dated.Target != nil {
		params.Period = new(string(dated.Target.Period))
		params.Amount = new(int64(dated.Target.Amount))
	}

	if err := r.queries.UpsertTarget(ctx, params); err != nil {
		return fmt.Errorf(
			"upsert target of board %s from %s: %w",
			key.BoardID,
			dated.StartsOn.Format(time.DateOnly),
			err,
		)
	}

	return nil
}

func (r *Repository) DeleteTargetsAfter(ctx context.Context, key BoardKey, day time.Time) error {
	if err := r.queries.DeleteTargetsAfter(ctx, storage.DeleteTargetsAfterParams{
		WorkspaceID: key.WorkspaceID,
		BoardID:     key.BoardID,
		Day:         day,
	}); err != nil {
		return fmt.Errorf("delete targets of board %s after %s: %w", key.BoardID, day.Format(time.DateOnly), err)
	}

	return nil
}

func (r *Repository) GetTargetOn(ctx context.Context, key BoardKey, day time.Time) (*board.DatedTarget, error) {
	row, err := r.queries.GetTargetOn(ctx, storage.GetTargetOnParams{
		WorkspaceID: key.WorkspaceID,
		BoardID:     key.BoardID,
		Day:         day,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil //nolint:nilnil // A board without a target row has no target.
	}

	if err != nil {
		return nil, fmt.Errorf("select target of board %s on %s: %w", key.BoardID, day.Format(time.DateOnly), err)
	}

	return new(datedTargetFrom(row)), nil
}

func (r *Repository) ListTargetsOn(
	ctx context.Context,
	workspaceID uuid.UUID,
	boardIDs []uuid.UUID,
	day time.Time,
) (map[uuid.UUID]*board.Target, error) {
	rows, err := r.queries.ListTargetsOn(ctx, storage.ListTargetsOnParams{
		WorkspaceID: workspaceID,
		BoardIds:    boardIDs,
		Day:         day,
	})
	if err != nil {
		return nil, fmt.Errorf("select targets of %d boards on %s: %w", len(boardIDs), day.Format(time.DateOnly), err)
	}

	targets := make(map[uuid.UUID]*board.Target, len(rows))

	for _, row := range rows {
		targets[row.BoardID] = datedTargetFrom(storage.GetTargetOnRow(row)).Target
	}

	return targets, nil
}

func (r *Repository) ListScheduledTargets(
	ctx context.Context,
	workspaceID uuid.UUID,
	boardIDs []uuid.UUID,
	day time.Time,
) (map[uuid.UUID]board.DatedTarget, error) {
	rows, err := r.queries.ListScheduledTargets(ctx, storage.ListScheduledTargetsParams{
		WorkspaceID: workspaceID,
		BoardIds:    boardIDs,
		Day:         day,
	})
	if err != nil {
		return nil, fmt.Errorf(
			"select scheduled targets of %d boards after %s: %w",
			len(boardIDs),
			day.Format(time.DateOnly),
			err,
		)
	}

	scheduled := make(map[uuid.UUID]board.DatedTarget, len(rows))

	for _, row := range rows {
		scheduled[row.BoardID] = datedTargetFrom(storage.GetTargetOnRow(row))
	}

	return scheduled, nil
}

func datedTargetFrom(row storage.GetTargetOnRow) board.DatedTarget {
	dated := board.DatedTarget{StartsOn: row.StartsOn}

	if row.Period != nil && row.Amount != nil {
		dated.Target = &board.Target{Period: period.Kind(*row.Period), Amount: amount.Amount(*row.Amount)}
	}

	return dated
}
