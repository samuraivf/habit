package config

import (
	"fmt"

	"github.com/samuraivf/habit/internal/config"
)

type Config struct {
	Logger   config.Logger
	Database config.Database `envPrefix:"DB_"`
}

func Load() (Config, error) {
	cfg, err := config.Load[Config]()
	if err != nil {
		return Config{}, fmt.Errorf("load migrate configuration: %w", err)
	}

	return cfg, nil
}
