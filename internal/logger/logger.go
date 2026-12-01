package logger

import (
	"log/slog"
	"os"
	"runtime/debug"

	"go.uber.org/fx"
	"go.uber.org/fx/fxevent"

	"github.com/samuraivf/habit/internal/config"
)

const unknownVersion = "unknown"

var Module = fx.Options(
	fx.Provide(New),
	fx.Invoke(slog.SetDefault),
	fx.WithLogger(newEventLogger),
)

func New(cfg config.Logger) *slog.Logger {
	options := &slog.HandlerOptions{
		Level:       cfg.Level,
		ReplaceAttr: utcTime,
	}

	var handler slog.Handler = slog.NewJSONHandler(os.Stderr, options)

	if cfg.Environment == config.Development {
		handler = slog.NewTextHandler(os.Stderr, options)
	}

	logger := slog.New(handler).With(
		slog.String("service", cfg.Service),
		slog.String("version", Version()),
	)

	return logger
}

func Version() string {
	info, ok := debug.ReadBuildInfo()
	if !ok {
		return unknownVersion
	}

	if info.Main.Version != "" && info.Main.Version != "(devel)" {
		return info.Main.Version
	}

	revision, modified := "", false

	for _, setting := range info.Settings {
		switch setting.Key {
		case "vcs.revision":
			revision = setting.Value
		case "vcs.modified":
			modified = setting.Value == "true"
		}
	}

	if revision == "" {
		return unknownVersion
	}

	if modified {
		return revision + "+dirty"
	}

	return revision
}

func utcTime(groups []string, attr slog.Attr) slog.Attr {
	if len(groups) == 0 && attr.Key == slog.TimeKey {
		return slog.Time(slog.TimeKey, attr.Value.Time().UTC())
	}

	return attr
}

func newEventLogger(logger *slog.Logger) fxevent.Logger {
	events := &fxevent.SlogLogger{Logger: logger}
	events.UseLogLevel(slog.LevelDebug)

	return events
}
