package testutils

import (
	"context"
	"fmt"
	"strconv"

	"github.com/testcontainers/testcontainers-go/modules/postgres"

	"github.com/samuraivf/habit/internal/config"
)

const postgresImage = "postgres:18"

type Postgres struct {
	Config    config.Database
	container *postgres.PostgresContainer
}

func StartPostgres(ctx context.Context) (*Postgres, error) {
	container, err := postgres.Run(ctx, postgresImage,
		postgres.WithDatabase("habit"),
		postgres.WithUsername("habit"),
		postgres.WithPassword("habit-test-password"),
		postgres.BasicWaitStrategies(),
	)
	if err != nil {
		return nil, fmt.Errorf("start PostgreSQL: %w", err)
	}

	host, err := container.Host(ctx)
	if err != nil {
		return nil, fmt.Errorf("read PostgreSQL host: %w", err)
	}

	port, err := container.MappedPort(ctx, "5432/tcp")
	if err != nil {
		return nil, fmt.Errorf("read PostgreSQL port: %w", err)
	}

	return &Postgres{
		Config: config.Database{
			Host:           host,
			Port:           port.Num(),
			Name:           "habit",
			User:           "habit",
			Password:       "habit-test-password",
			SSLMode:        "disable",
			ConnectTimeout: 5,
		},
		container: container,
	}, nil
}

func (p *Postgres) Environment() map[string]string {
	return map[string]string{
		"DB_HOST":     p.Config.Host,
		"DB_PORT":     strconv.Itoa(int(p.Config.Port)),
		"DB_NAME":     p.Config.Name,
		"DB_USER":     p.Config.User,
		"DB_PASSWORD": p.Config.Password,
		"DB_SSLMODE":  p.Config.SSLMode,
	}
}

func (p *Postgres) Terminate(ctx context.Context) error {
	if err := p.container.Terminate(ctx); err != nil {
		return fmt.Errorf("terminate postgres container: %w", err)
	}

	return nil
}
