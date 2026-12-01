package main

import (
	"context"
	"log/slog"
	"os"
	"os/signal"
	"syscall"
	_ "time/tzdata"

	"github.com/urfave/cli/v3"

	"github.com/samuraivf/habit/cmd/migrate"
	"github.com/samuraivf/habit/cmd/serve"
)

func main() {
	command := &cli.Command{
		Name:  "habit",
		Usage: "Run the activity workspace server and its database migrations",
		Commands: []*cli.Command{
			serve.New(),
			migrate.New(),
		},
	}

	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)

	err := command.Run(ctx, os.Args)

	cancel()

	if err != nil {
		slog.ErrorContext(ctx, "habit failed", slog.Any("error", err))
		os.Exit(1)
	}
}
