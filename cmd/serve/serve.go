package serve

import (
	"context"
	"fmt"
	"time"

	"github.com/urfave/cli/v3"
	"go.uber.org/fx"

	"github.com/samuraivf/habit/cmd/serve/config"
	"github.com/samuraivf/habit/internal/database"
	"github.com/samuraivf/habit/internal/database/repository"
	"github.com/samuraivf/habit/internal/logger"
	"github.com/samuraivf/habit/internal/services/auth"
	"github.com/samuraivf/habit/internal/services/boards"
	"github.com/samuraivf/habit/internal/services/workspaces"
	"github.com/samuraivf/habit/internal/transport"
)

func New() *cli.Command {
	return &cli.Command{
		Name:   "serve",
		Usage:  "Start the HTTP server",
		Action: action,
	}
}

func action(ctx context.Context, _ *cli.Command) error {
	cfg, err := config.Load()
	if err != nil {
		return fmt.Errorf("serve: %w", err)
	}

	return run(ctx, fx.New(options(cfg)), cfg.Server.ShutdownTimeout)
}

func options(cfg config.Config) fx.Option {
	return fx.Options(
		fx.Supply(
			cfg.Logger,
			cfg.Database,
			cfg.Auth,
			cfg.Server,
		),
		logger.Module,
		database.Module,
		repository.Module,
		auth.Module,
		boards.Module,
		workspaces.Module,
		transport.Module,
	)
}

func run(ctx context.Context, app *fx.App, stopTimeout time.Duration) error {
	if err := app.Start(ctx); err != nil {
		return fmt.Errorf("start server: %w", err)
	}

	var signal fx.ShutdownSignal

	select {
	case <-ctx.Done():
	case signal = <-app.Wait():
	}

	stopContext, cancel := context.WithTimeout(context.WithoutCancel(ctx), stopTimeout)
	defer cancel()

	if err := app.Stop(stopContext); err != nil {
		return fmt.Errorf("stop server: %w", err)
	}

	if signal.ExitCode != 0 {
		return fmt.Errorf("server stopped with exit code %d", signal.ExitCode)
	}

	return nil
}
