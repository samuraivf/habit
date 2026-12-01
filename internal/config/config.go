package config

import (
	"fmt"
	"log/slog"
	"time"

	"github.com/caarlos0/env/v11"
	"github.com/go-playground/validator/v10"
)

const (
	Development = "development"
	Production  = "production"
)

type Logger struct {
	Service     string     `env:"SERVICE_NAME" envDefault:"habit" validate:"required"`
	Environment string     `env:"ENVIRONMENT" envDefault:"production" validate:"oneof=development production"`
	Level       slog.Level `env:"LOG_LEVEL" envDefault:"INFO"`
}

type Database struct {
	Host           string `env:"HOST,required,notEmpty"`
	Port           uint16 `env:"PORT" envDefault:"5432" validate:"gte=1"`
	Name           string `env:"NAME,required,notEmpty"`
	User           string `env:"USER,required,notEmpty"`
	Password       string `env:"PASSWORD,required,notEmpty"`
	SSLMode        string `env:"SSLMODE" envDefault:"require" validate:"oneof=disable allow prefer require verify-ca verify-full"`
	ConnectTimeout uint16 `env:"CONNECT_TIMEOUT_SECONDS" envDefault:"5" validate:"gte=1"`
}

type Auth struct {
	Issuer       string        `env:"ISSUER,required,notEmpty" validate:"http_url"`
	ClientID     string        `env:"CLIENT_ID,required,notEmpty"`
	ClientSecret string        `env:"CLIENT_SECRET,required,notEmpty"`
	RedirectURL  string        `env:"REDIRECT_URL,required,notEmpty" validate:"http_url"`
	HTTPTimeout  time.Duration `env:"HTTP_TIMEOUT" envDefault:"10s" validate:"gt=0"`
}

type Server struct {
	Port              uint16        `env:"PORT" envDefault:"8080" validate:"gte=1"`
	BaseURL           string        `env:"BASE_URL,required,notEmpty" validate:"http_url"`
	WebDirectory      string        `env:"WEB_DIRECTORY" envDefault:"web/dist" validate:"dir"`
	ReadHeaderTimeout time.Duration `env:"HTTP_READ_HEADER_TIMEOUT" envDefault:"5s" validate:"gt=0"`
	ReadTimeout       time.Duration `env:"HTTP_READ_TIMEOUT" envDefault:"15s" validate:"gt=0"`
	WriteTimeout      time.Duration `env:"HTTP_WRITE_TIMEOUT" envDefault:"15s" validate:"gt=0"`
	IdleTimeout       time.Duration `env:"HTTP_IDLE_TIMEOUT" envDefault:"60s" validate:"gt=0"`
	ShutdownTimeout   time.Duration `env:"SHUTDOWN_TIMEOUT" envDefault:"15s" validate:"gt=0"`
}

func Load[T any]() (T, error) {
	cfg, err := env.ParseAs[T]()
	if err != nil {
		return cfg, fmt.Errorf("parse environment: %w", err)
	}

	if err := validator.New(validator.WithRequiredStructEnabled()).Struct(cfg); err != nil {
		return cfg, fmt.Errorf("validate configuration: %w", err)
	}

	return cfg, nil
}
