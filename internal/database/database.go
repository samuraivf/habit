package database

import (
	"context"
	"fmt"
	"net"
	"net/url"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
	"go.uber.org/fx"

	"github.com/samuraivf/habit/internal/config"
)

type HealthCheck func(context.Context) error

var Module = fx.Module(
	"database",
	fx.Provide(New, newHealthCheck),
)

func New(lifecycle fx.Lifecycle, cfg config.Database) (*pgxpool.Pool, error) {
	settings, err := PoolConfig(cfg)
	if err != nil {
		return nil, fmt.Errorf("build database pool config: %w", err)
	}

	pool, err := pgxpool.NewWithConfig(context.Background(), settings)
	if err != nil {
		return nil, fmt.Errorf("create database pool: %w", err)
	}

	lifecycle.Append(fx.Hook{
		OnStart: func(ctx context.Context) error {
			if err := pool.Ping(ctx); err != nil {
				return fmt.Errorf("ping database: %w", err)
			}

			return nil
		},
		OnStop: func(context.Context) error {
			pool.Close()

			return nil
		},
	})

	return pool, nil
}

func PoolConfig(cfg config.Database) (*pgxpool.Config, error) {
	query := url.Values{}
	query.Set("sslmode", cfg.SSLMode)
	query.Set("connect_timeout", strconv.Itoa(int(cfg.ConnectTimeout)))

	address := url.URL{
		Scheme:   "postgres",
		Host:     net.JoinHostPort(cfg.Host, strconv.Itoa(int(cfg.Port))),
		Path:     cfg.Name,
		User:     url.UserPassword(cfg.User, cfg.Password),
		RawQuery: query.Encode(),
	}

	settings, err := pgxpool.ParseConfig(address.String())
	if err != nil {
		return nil, fmt.Errorf("parse database settings: %w", err)
	}

	settings.ConnConfig.RuntimeParams["datestyle"] = "ISO,YMD"
	settings.ConnConfig.RuntimeParams["timezone"] = "UTC"
	settings.AfterConnect = func(_ context.Context, conn *pgx.Conn) error {
		conn.TypeMap().RegisterType(&pgtype.Type{
			Name:  "timestamptz",
			OID:   pgtype.TimestamptzOID,
			Codec: &pgtype.TimestamptzCodec{ScanLocation: time.UTC},
		})

		return nil
	}

	return settings, nil
}

func newHealthCheck(pool *pgxpool.Pool) HealthCheck {
	return pool.Ping
}
