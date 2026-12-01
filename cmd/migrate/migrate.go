package migrate

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/urfave/cli/v3"
	"go.uber.org/fx"

	"github.com/samuraivf/habit/cmd/migrate/config"
	"github.com/samuraivf/habit/internal/database"
	"github.com/samuraivf/habit/internal/logger"
)

const stopTimeout = 15 * time.Second

func New() *cli.Command {
	return &cli.Command{
		Name:  "migrate",
		Usage: "Apply or roll back PostgreSQL migrations",
		Flags: []cli.Flag{
			&cli.BoolFlag{Name: "down", Usage: "Roll back the latest migration"},
		},
		Action: action,
	}
}

func action(ctx context.Context, cmd *cli.Command) error {
	cfg, err := config.Load()
	if err != nil {
		return fmt.Errorf("migrate: %w", err)
	}

	return run(ctx, fx.New(options(cfg, cmd.Bool("down"))))
}

func options(cfg config.Config, down bool) fx.Option {
	return fx.Options(
		fx.Supply(
			cfg.Logger,
			cfg.Database,
		),
		logger.Module,
		database.Module,
		fx.Invoke(func(lifecycle fx.Lifecycle, pool *pgxpool.Pool) {
			lifecycle.Append(fx.StartHook(func(ctx context.Context) error {
				if down {
					return database.Rollback(ctx, pool)
				}

				return database.Migrate(ctx, pool)
			}))
		}),
	)
}

func run(ctx context.Context, app *fx.App) error {
	if err := app.Start(ctx); err != nil {
		return fmt.Errorf("run migrations: %w", err)
	}

	stopContext, cancel := context.WithTimeout(context.WithoutCancel(ctx), stopTimeout)
	defer cancel()

	if err := app.Stop(stopContext); err != nil {
		return fmt.Errorf("close database: %w", err)
	}

	return nil
}
