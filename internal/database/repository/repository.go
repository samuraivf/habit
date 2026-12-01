package repository

import (
	"context"
	"errors"
	"fmt"
	"time"
	"uuid"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"go.uber.org/fx"

	"github.com/samuraivf/habit/internal/database/storage"
	"github.com/samuraivf/habit/internal/domain/failure"
)

const uniqueViolation = "23505"

var Module = fx.Module(
	"repository",
	fx.Provide(New),
)

var (
	ErrStale             = errors.New("no row matched the expected state")
	ErrOperationRecorded = errors.New("operation already recorded")
)

type Repository struct {
	pool    *pgxpool.Pool
	queries *storage.Queries
}

type BoardKey struct {
	WorkspaceID uuid.UUID
	BoardID     uuid.UUID
}

type DateRange struct {
	Start time.Time
	End   time.Time
}

type Page struct {
	AfterID *uuid.UUID
	Limit   int32
}

func New(pool *pgxpool.Pool) *Repository {
	return &Repository{pool: pool, queries: storage.New(pool)}
}

func (r *Repository) Transaction(ctx context.Context, apply func(*Repository) error) error {
	err := pgx.BeginFunc(ctx, r.pool, func(tx pgx.Tx) error {
		return apply(&Repository{pool: r.pool, queries: r.queries.WithTx(tx)})
	})
	if err != nil {
		return fmt.Errorf("run transaction: %w", err)
	}

	return nil
}

func notFound(err error, record string) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return failure.New(failure.NotFound, record+" not found")
	}

	return err
}

func matched(rows int64, err error) error {
	if err != nil {
		return err
	}

	if rows == 0 {
		return ErrStale
	}

	return nil
}

func operationRecorded(err error) error {
	if pgErr, ok := errors.AsType[*pgconn.PgError](err); ok && pgErr.Code == uniqueViolation {
		return fmt.Errorf("%w: %w", ErrOperationRecorded, err)
	}

	return err
}
