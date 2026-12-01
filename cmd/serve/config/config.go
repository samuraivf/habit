package config

import (
	"fmt"

	"github.com/samuraivf/habit/internal/config"
)

type Config struct {
	Logger   config.Logger
	Database config.Database `envPrefix:"DB_"`
	Auth     config.Auth     `envPrefix:"AUTH_"`
	Server   config.Server
}

func Load() (Config, error) {
	cfg, err := config.Load[Config]()
	if err != nil {
		return Config{}, fmt.Errorf("load serve configuration: %w", err)
	}

	return cfg, nil
}
