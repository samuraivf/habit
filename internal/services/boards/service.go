package boards

import (
	"context"
	"errors"
	"fmt"
	"time"
	"uuid"

	"github.com/samber/lo"
	"go.uber.org/fx"

	"github.com/samuraivf/habit/internal/database/repository"
	"github.com/samuraivf/habit/internal/domain/account"
	"github.com/samuraivf/habit/internal/domain/board"
	"github.com/samuraivf/habit/internal/domain/period"
)

const firstVersion = 1

var Module = fx.Module(
	"boards",
	fx.Provide(newService),
)

type Service struct {
	repository *repository.Repository
}

type boardChange func(tx *repository.Repository, found board.Board, now time.Time) (board.Board, error)

type entryChange func(tx *repository.Repository, found board.Entry, now time.Time) (board.Entry, error)

func newService(repository *repository.Repository) *Service {
	return &Service{repository: repository}
}

func (s *Service) CreateBoard(
	ctx context.Context,
	workspace account.Workspace,
	params CreateBoardParams,
) (board.Board, error) {
	now := time.Now()

	created, err := idempotent(ctx, s.repository, idempotentOperation[board.Board]{
		operation: repository.Operation{WorkspaceID: workspace.ID, Method: "CreateBoard", RequestID: params.RequestID},
		payload:   params,
		now:       now,
		apply: func(tx *repository.Repository) (board.Board, error) {
			created := board.Board{
				ID:           uuid.NewV7(),
				WorkspaceID:  workspace.ID,
				Name:         params.Name,
				Unit:         params.Unit,
				UnitSingular: params.UnitSingular,
				ClickAmount:  params.ClickAmount,
				Color:        lo.CoalesceOrEmpty(params.Color, defaultColor),
				Version:      firstVersion,
			}

			if err := tx.CreateBoard(ctx, created, now); err != nil {
				return board.Board{}, err
			}

			if params.Target != nil {
				dated := board.DatedTarget{Target: params.Target, StartsOn: today(workspace, now)}

				if err := tx.UpsertTarget(ctx, boardKey(workspace, created.ID), dated, now); err != nil {
					return board.Board{}, err
				}
			}

			return withTarget(ctx, tx, workspace, created, now)
		},
		current: func(tx *repository.Repository, created board.Board) (board.Board, error) {
			return getBoard(ctx, tx, workspace, created.ID, now)
		},
	})
	if err != nil {
		return board.Board{}, fmt.Errorf("create board: %w", err)
	}

	return created, nil
}

func (s *Service) ListBoards(
	ctx context.Context,
	workspace account.Workspace,
	params ListBoardsParams,
) ([]board.Board, error) {
	boards, err := s.repository.ListBoards(ctx, repository.BoardFilter{
		WorkspaceID: workspace.ID,
		Archived:    params.Archived,
		Page:        repository.Page{AfterID: params.AfterID, Limit: params.Limit},
	})
	if err != nil {
		return nil, fmt.Errorf("list boards: %w", err)
	}

	boards, err = withTargets(ctx, s.repository, workspace, boards, time.Now())
	if err != nil {
		return nil, fmt.Errorf("list boards: %w", err)
	}

	return boards, nil
}

func (s *Service) GetBoard(ctx context.Context, workspace account.Workspace, boardID uuid.UUID) (board.Board, error) {
	found, err := getBoard(ctx, s.repository, workspace, boardID, time.Now())
	if err != nil {
		return board.Board{}, fmt.Errorf("get board: %w", err)
	}

	return found, nil
}

func (s *Service) UpdateBoard(
	ctx context.Context,
	workspace account.Workspace,
	params UpdateBoardParams,
) (board.Board, error) {
	updated, err := s.changeBoard(ctx, workspace, params.BoardID, func(
		tx *repository.Repository,
		found board.Board,
		now time.Time,
	) (board.Board, error) {
		if err := editableBoard(found, params.ExpectedVersion); err != nil {
			return board.Board{}, err
		}

		found.Name = lo.FromPtrOr(params.Name, found.Name)
		found.ClickAmount = lo.FromPtrOr(params.ClickAmount, found.ClickAmount)
		found.Color = lo.FromPtrOr(params.Color, found.Color)
		found.Version = params.ExpectedVersion + 1

		if err := tx.UpdateBoard(ctx, found, params.ExpectedVersion, now); err != nil {
			return board.Board{}, err
		}

		return found, nil
	})
	if err != nil {
		return board.Board{}, fmt.Errorf("update board: %w", err)
	}

	return updated, nil
}

func (s *Service) ArchiveBoard(
	ctx context.Context,
	workspace account.Workspace,
	params BoardVersionParams,
) (board.Board, error) {
	archived, err := s.changeBoard(ctx, workspace, params.BoardID, func(
		tx *repository.Repository,
		found board.Board,
		now time.Time,
	) (board.Board, error) {
		if found.Archived() {
			return board.Board{}, ErrAlreadyArchived
		}

		if found.Version != params.ExpectedVersion {
			return board.Board{}, ErrConflict
		}

		if err := tx.ArchiveBoard(ctx, boardVersion(workspace, params), now); err != nil {
			return board.Board{}, err
		}

		found.ArchivedAt = &now
		found.Version = params.ExpectedVersion + 1

		return found, nil
	})
	if err != nil {
		return board.Board{}, fmt.Errorf("archive board: %w", err)
	}

	return archived, nil
}

func (s *Service) RestoreBoard(
	ctx context.Context,
	workspace account.Workspace,
	params BoardVersionParams,
) (board.Board, error) {
	restored, err := s.changeBoard(ctx, workspace, params.BoardID, func(
		tx *repository.Repository,
		found board.Board,
		now time.Time,
	) (board.Board, error) {
		if !found.Archived() {
			return board.Board{}, ErrNotArchived
		}

		if found.Version != params.ExpectedVersion {
			return board.Board{}, ErrConflict
		}

		if err := tx.RestoreBoard(ctx, boardVersion(workspace, params), now); err != nil {
			return board.Board{}, err
		}

		found.ArchivedAt = nil
		found.Version = params.ExpectedVersion + 1

		return found, nil
	})
	if err != nil {
		return board.Board{}, fmt.Errorf("restore board: %w", err)
	}

	return restored, nil
}

func (s *Service) SetBoardTarget(
	ctx context.Context,
	workspace account.Workspace,
	params SetBoardTargetParams,
) (board.Board, error) {
	updated, err := s.changeBoard(ctx, workspace, params.BoardID, func(
		tx *repository.Repository,
		found board.Board,
		now time.Time,
	) (board.Board, error) {
		if err := editableBoard(found, params.ExpectedVersion); err != nil {
			return board.Board{}, err
		}

		day := today(workspace, now)
		key := boardKey(workspace, params.BoardID)

		version := repository.BoardVersion{Key: key, ExpectedVersion: params.ExpectedVersion}
		if err := tx.BumpBoardVersion(ctx, version, now); err != nil {
			return board.Board{}, err
		}

		current, err := tx.GetTargetOn(ctx, key, day)
		if err != nil {
			return board.Board{}, err
		}

		if err := tx.DeleteTargetsAfter(ctx, key, day); err != nil {
			return board.Board{}, err
		}

		next := targetPeriod(params.Target)
		startsOn := targetStart(current, next, day, workspace.WeekStart, params.ApplyToCurrentPeriod)
		dated := board.DatedTarget{Target: params.Target, StartsOn: startsOn}

		if err := tx.UpsertTarget(ctx, key, dated, now); err != nil {
			return board.Board{}, err
		}

		found.Version = params.ExpectedVersion + 1

		return found, nil
	})
	if err != nil {
		return board.Board{}, fmt.Errorf("set board target: %w", err)
	}

	return updated, nil
}

func (s *Service) CreateEntry(
	ctx context.Context,
	workspace account.Workspace,
	params CreateEntryParams,
) (board.Entry, error) {
	now := time.Now()

	if err := validateDayNotInFuture(params.ActivityDate, workspace.Timezone, now); err != nil {
		return board.Entry{}, fmt.Errorf("create entry: %w", err)
	}

	created, err := idempotent(ctx, s.repository, idempotentOperation[board.Entry]{
		operation: repository.Operation{WorkspaceID: workspace.ID, Method: "CreateEntry", RequestID: params.RequestID},
		payload:   params,
		now:       now,
		apply: func(tx *repository.Repository) (board.Entry, error) {
			created := board.Entry{
				ID:           uuid.NewV7(),
				WorkspaceID:  workspace.ID,
				BoardID:      params.BoardID,
				Amount:       params.Amount,
				ActivityDate: params.ActivityDate,
				Version:      firstVersion,
				CreatedAt:    now.Truncate(time.Microsecond),
			}

			err := tx.CreateEntry(ctx, created, created.CreatedAt)
			if errors.Is(err, repository.ErrStale) {
				return board.Entry{}, missingOrArchived(ctx, tx, boardKey(workspace, params.BoardID))
			}

			if err != nil {
				return board.Entry{}, err
			}

			return created, nil
		},
		current: func(tx *repository.Repository, created board.Entry) (board.Entry, error) {
			return tx.GetEntry(ctx, entryKey(workspace, created.BoardID, created.ID))
		},
	})
	if err != nil {
		return board.Entry{}, fmt.Errorf("create entry: %w", err)
	}

	return created, nil
}

func (s *Service) ListEntries(
	ctx context.Context,
	workspace account.Workspace,
	params ListEntriesParams,
) ([]board.Entry, error) {
	key := boardKey(workspace, params.BoardID)

	if err := s.requireDates(ctx, key, params.Start, params.End); err != nil {
		return nil, fmt.Errorf("list entries: %w", err)
	}

	entries, err := s.repository.ListEntries(ctx, repository.EntryFilter{
		Key:   key,
		Dates: repository.DateRange{Start: params.Start, End: params.End},
		Page:  repository.Page{AfterID: params.AfterID, Limit: params.Limit},
	})
	if err != nil {
		return nil, fmt.Errorf("list entries: %w", err)
	}

	return entries, nil
}

func (s *Service) UpdateEntry(
	ctx context.Context,
	workspace account.Workspace,
	params UpdateEntryParams,
) (board.Entry, error) {
	key := entryKey(workspace, params.BoardID, params.EntryID)

	updated, err := s.changeEntry(ctx, key, params.ExpectedVersion, func(
		tx *repository.Repository,
		found board.Entry,
		now time.Time,
	) (board.Entry, error) {
		found.Amount = params.Amount
		found.Version = params.ExpectedVersion + 1

		if err := tx.UpdateEntry(ctx, found, params.ExpectedVersion, now); err != nil {
			return board.Entry{}, err
		}

		return found, nil
	})
	if err != nil {
		return board.Entry{}, fmt.Errorf("update entry: %w", err)
	}

	return updated, nil
}

func (s *Service) DeleteEntry(ctx context.Context, workspace account.Workspace, params DeleteEntryParams) error {
	key := entryKey(workspace, params.BoardID, params.EntryID)

	_, err := s.changeEntry(ctx, key, params.ExpectedVersion, func(
		tx *repository.Repository,
		found board.Entry,
		_ time.Time,
	) (board.Entry, error) {
		if err := tx.DeleteEntry(ctx, key, params.ExpectedVersion); err != nil {
			return board.Entry{}, err
		}

		return found, nil
	})
	if err != nil {
		return fmt.Errorf("delete entry: %w", err)
	}

	return nil
}

func (s *Service) SummarizeEntries(
	ctx context.Context,
	workspace account.Workspace,
	params SummarizeEntriesParams,
) (board.Summary, error) {
	key := boardKey(workspace, params.BoardID)

	if err := s.requireDates(ctx, key, params.Start, params.End); err != nil {
		return board.Summary{}, fmt.Errorf("summarize entries: %w", err)
	}

	days, err := s.repository.ListDailyTotals(ctx, key, repository.DateRange{Start: params.Start, End: params.End})
	if err != nil {
		return board.Summary{}, fmt.Errorf("summarize entries: %w", err)
	}

	summary := board.Summary{Days: days}

	for _, day := range days {
		summary.Total += day.Amount
		summary.EntryCount += day.EntryCount
	}

	return summary, nil
}

func (s *Service) SummarizePeriod(
	ctx context.Context,
	workspace account.Workspace,
	params SummarizePeriodParams,
) (PeriodSummary, error) {
	key := boardKey(workspace, params.BoardID)
	current := period.Containing(params.Kind, params.Day, workspace.WeekStart)

	if _, err := s.repository.GetBoard(ctx, key); err != nil {
		return PeriodSummary{}, fmt.Errorf("summarize period: %w", err)
	}

	currentTotal, err := s.periodTotal(ctx, key, current)
	if err != nil {
		return PeriodSummary{}, fmt.Errorf("summarize period: %w", err)
	}

	previousTotal, err := s.periodTotal(ctx, key, current.Previous(workspace.WeekStart))
	if err != nil {
		return PeriodSummary{}, fmt.Errorf("summarize period: %w", err)
	}

	return PeriodSummary{Current: currentTotal, Previous: previousTotal}, nil
}

func (s *Service) requireDates(ctx context.Context, key repository.BoardKey, start, end time.Time) error {
	if err := validateRangeLength(start, end); err != nil {
		return err
	}

	_, err := s.repository.GetBoard(ctx, key)

	return err
}

func (s *Service) periodTotal(
	ctx context.Context,
	key repository.BoardKey,
	dates period.Range,
) (board.PeriodTotal, error) {
	total, count, err := s.repository.SumEntries(ctx, key, repository.DateRange{Start: dates.Start, End: dates.End})
	if err != nil {
		return board.PeriodTotal{}, err
	}

	target, err := s.periodTarget(ctx, key, dates)
	if err != nil {
		return board.PeriodTotal{}, err
	}

	return board.PeriodTotal{Range: dates, Total: total, EntryCount: count, Target: target}, nil
}

func (s *Service) periodTarget(
	ctx context.Context,
	key repository.BoardKey,
	dates period.Range,
) (*board.Target, error) {
	for _, day := range []time.Time{dates.End, dates.Start} {
		dated, err := s.repository.GetTargetOn(ctx, key, day)
		if err != nil {
			return nil, err
		}

		if dated != nil && dated.Target != nil && dated.Target.Period == dates.Kind {
			return dated.Target, nil
		}
	}

	return nil, nil //nolint:nilnil // A period without a target of its kind has no target.
}

func (s *Service) changeBoard(
	ctx context.Context,
	workspace account.Workspace,
	boardID uuid.UUID,
	change boardChange,
) (board.Board, error) {
	var changed board.Board

	now := time.Now()

	err := s.repository.Transaction(ctx, func(tx *repository.Repository) error {
		found, err := tx.GetBoardForUpdate(ctx, boardKey(workspace, boardID))
		if err != nil {
			return err
		}

		changed, err = change(tx, found, now)
		if err != nil {
			return conflictOnStale(err)
		}

		changed, err = withTarget(ctx, tx, workspace, changed, now)

		return err
	})

	return changed, err
}

func (s *Service) changeEntry(
	ctx context.Context,
	key repository.EntryKey,
	expectedVersion int64,
	change entryChange,
) (board.Entry, error) {
	var changed board.Entry

	now := time.Now()

	err := s.repository.Transaction(ctx, func(tx *repository.Repository) error {
		parent, err := tx.GetBoardForShare(ctx, key.BoardKey)
		if err != nil {
			return err
		}

		if parent.Archived() {
			return ErrArchived
		}

		found, err := tx.GetEntryForUpdate(ctx, key)
		if err != nil {
			return err
		}

		if found.Version != expectedVersion {
			return ErrConflict
		}

		changed, err = change(tx, found, now)

		return conflictOnStale(err)
	})

	return changed, err
}

func missingOrArchived(ctx context.Context, repo *repository.Repository, key repository.BoardKey) error {
	found, err := repo.GetBoard(ctx, key)
	if err != nil {
		return err
	}

	if found.Archived() {
		return ErrArchived
	}

	return ErrConflict
}

func conflictOnStale(err error) error {
	if errors.Is(err, repository.ErrStale) {
		return ErrConflict
	}

	return err
}

func getBoard(
	ctx context.Context,
	repo *repository.Repository,
	workspace account.Workspace,
	boardID uuid.UUID,
	now time.Time,
) (board.Board, error) {
	found, err := repo.GetBoard(ctx, boardKey(workspace, boardID))
	if err != nil {
		return board.Board{}, err
	}

	return withTarget(ctx, repo, workspace, found, now)
}

func withTarget(
	ctx context.Context,
	repo *repository.Repository,
	workspace account.Workspace,
	found board.Board,
	now time.Time,
) (board.Board, error) {
	boards, err := withTargets(ctx, repo, workspace, []board.Board{found}, now)
	if err != nil {
		return board.Board{}, err
	}

	return boards[0], nil
}

func withTargets(
	ctx context.Context,
	repo *repository.Repository,
	workspace account.Workspace,
	boards []board.Board,
	now time.Time,
) ([]board.Board, error) {
	if len(boards) == 0 {
		return boards, nil
	}

	day := today(workspace, now)
	ids := lo.Map(boards, func(found board.Board, _ int) uuid.UUID { return found.ID })

	targets, err := repo.ListTargetsOn(ctx, workspace.ID, ids, day)
	if err != nil {
		return nil, err
	}

	scheduled, err := repo.ListScheduledTargets(ctx, workspace.ID, ids, day)
	if err != nil {
		return nil, err
	}

	return lo.Map(boards, func(found board.Board, _ int) board.Board {
		found.Target = targets[found.ID]

		if dated, ok := scheduled[found.ID]; ok {
			found.ScheduledTarget = &dated
		}

		return found
	}), nil
}

func boardKey(workspace account.Workspace, boardID uuid.UUID) repository.BoardKey {
	return repository.BoardKey{WorkspaceID: workspace.ID, BoardID: boardID}
}

func boardVersion(workspace account.Workspace, params BoardVersionParams) repository.BoardVersion {
	return repository.BoardVersion{Key: boardKey(workspace, params.BoardID), ExpectedVersion: params.ExpectedVersion}
}

func entryKey(workspace account.Workspace, boardID, entryID uuid.UUID) repository.EntryKey {
	return repository.EntryKey{BoardKey: boardKey(workspace, boardID), EntryID: entryID}
}

func today(workspace account.Workspace, now time.Time) time.Time {
	return period.Today(workspace.Timezone, now)
}
