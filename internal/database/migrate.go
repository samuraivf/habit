package database

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"

	"github.com/samuraivf/habit/internal/database/migrations"
)

func Migrate(ctx context.Context, pool *pgxpool.Pool) (result error) {
	provider, closeProvider, err := newProvider(pool)
	if err != nil {
		return fmt.Errorf("apply migrations: %w", err)
	}

	defer func() {
		result = errors.Join(result, closeProvider())
	}()

	if _, err := provider.Up(ctx); err != nil {
		return fmt.Errorf("apply migrations: %w", err)
	}

	return nil
}

func Rollback(ctx context.Context, pool *pgxpool.Pool) (result error) {
	provider, closeProvider, err := newProvider(pool)
	if err != nil {
		return fmt.Errorf("roll back migration: %w", err)
	}

	defer func() {
		result = errors.Join(result, closeProvider())
	}()

	if _, err := provider.Down(ctx); err != nil {
		return fmt.Errorf("roll back migration: %w", err)
	}

	return nil
}

func newProvider(pool *pgxpool.Pool) (*goose.Provider, func() error, error) {
	connection := stdlib.OpenDBFromPool(pool)

	provider, err := goose.NewProvider(goose.DialectPostgres, connection, migrations.Files)
	if err != nil {
		return nil, nil, errors.Join(fmt.Errorf("configure migrations: %w", err), connection.Close())
	}

	return provider, connection.Close, nil
}
