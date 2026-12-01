package transport

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"os"
	"strconv"

	"go.uber.org/fx"

	"github.com/samuraivf/habit/internal/config"
	"github.com/samuraivf/habit/internal/database"
	"github.com/samuraivf/habit/internal/services/auth"
	"github.com/samuraivf/habit/internal/services/boards"
	"github.com/samuraivf/habit/internal/services/workspaces"
	"github.com/samuraivf/habit/internal/transport/handlers"
	"github.com/samuraivf/habit/internal/transport/middleware"
)

var Module = fx.Module(
	"transport",
	fx.Provide(newHandler),
	fx.Invoke(registerServer),
)

func newHandler(
	cfg config.Server,
	authService *auth.Service,
	boardsService *boards.Service,
	workspacesService *workspaces.Service,
	healthCheck database.HealthCheck,
) (http.Handler, error) {
	origin, err := url.Parse(cfg.BaseURL)
	if err != nil {
		return nil, fmt.Errorf("parse base URL: %w", err)
	}

	web, err := handlers.NewFrontend(os.DirFS(cfg.WebDirectory))
	if err != nil {
		return nil, fmt.Errorf("load frontend from %s: %w", cfg.WebDirectory, err)
	}

	sessions := middleware.NewSessions(origin, authService)

	return newRouter(routes{
		sessions:    sessions,
		auth:        handlers.NewAuth(sessions, authService),
		boards:      boardsService,
		workspaces:  workspacesService,
		healthCheck: healthCheck,
		web:         web,
	}), nil
}

func registerServer(lifecycle fx.Lifecycle, shutdowner fx.Shutdowner, cfg config.Server, handler http.Handler) {
	server := &http.Server{
		Addr:              net.JoinHostPort("", strconv.Itoa(int(cfg.Port))),
		Handler:           handler,
		ReadHeaderTimeout: cfg.ReadHeaderTimeout,
		ReadTimeout:       cfg.ReadTimeout,
		WriteTimeout:      cfg.WriteTimeout,
		IdleTimeout:       cfg.IdleTimeout,
	}

	lifecycle.Append(fx.Hook{
		OnStart: func(ctx context.Context) error {
			listener, err := new(net.ListenConfig).Listen(ctx, "tcp", server.Addr)
			if err != nil {
				return fmt.Errorf("listen on %s: %w", server.Addr, err)
			}

			go serve(context.WithoutCancel(ctx), server, listener, shutdowner)

			slog.InfoContext(ctx, "http server started", slog.String("address", listener.Addr().String()))

			return nil
		},
		OnStop: func(ctx context.Context) error {
			if err := server.Shutdown(ctx); err != nil {
				return fmt.Errorf("shut down HTTP server: %w", err)
			}

			return nil
		},
	})
}

func serve(ctx context.Context, server *http.Server, listener net.Listener, shutdowner fx.Shutdowner) {
	err := server.Serve(listener)
	if errors.Is(err, http.ErrServerClosed) {
		return
	}

	slog.ErrorContext(ctx, "http server failed", slog.Any("error", err))

	if err := shutdowner.Shutdown(fx.ExitCode(1)); err != nil {
		slog.ErrorContext(ctx, "shutdown request failed", slog.Any("error", err))
	}
}
