package config

import (
	"log/slog"
	"testing"
	"time"

	"github.com/stretchr/testify/require"
)

func TestLoadReadsEnvironmentWithDefaults(t *testing.T) {
	setRequiredEnvironment(t)

	cfg, err := Load()
	require.NoError(t, err)

	require.Equal(t, "habit", cfg.Logger.Service)
	require.Equal(t, "production", cfg.Logger.Environment)
	require.Equal(t, slog.LevelInfo, cfg.Logger.Level)
	require.Equal(t, uint16(5432), cfg.Database.Port)
	require.Equal(t, "require", cfg.Database.SSLMode)
	require.Equal(t, uint16(5), cfg.Database.ConnectTimeout)
	require.Equal(t, uint16(8080), cfg.Server.Port)
	require.Equal(t, 5*time.Second, cfg.Server.ReadHeaderTimeout)
	require.Equal(t, 15*time.Second, cfg.Server.ShutdownTimeout)
	require.Equal(t, 10*time.Second, cfg.Auth.HTTPTimeout)
}

func TestLoadRejectsInvalidSettings(t *testing.T) {
	for _, test := range []struct {
		name  string
		key   string
		value string
	}{
		{name: "unknown environment", key: "ENVIRONMENT", value: "staging"},
		{name: "unknown log level", key: "LOG_LEVEL", value: "LOUD"},
		{name: "missing database host", key: "DB_HOST", value: ""},
		{name: "missing database password", key: "DB_PASSWORD", value: ""},
		{name: "unknown SSL mode", key: "DB_SSLMODE", value: "sometimes"},
		{name: "zero database port", key: "DB_PORT", value: "0"},
		{name: "missing client ID", key: "AUTH_CLIENT_ID", value: ""},
		{name: "missing client secret", key: "AUTH_CLIENT_SECRET", value: ""},
		{name: "missing issuer", key: "AUTH_ISSUER", value: ""},
		{name: "issuer without HTTP scheme", key: "AUTH_ISSUER", value: "ftp://identity.example"},
		{name: "relative redirect URL", key: "AUTH_REDIRECT_URL", value: "/auth/callback"},
		{name: "zero identity provider timeout", key: "AUTH_HTTP_TIMEOUT", value: "0s"},
		{name: "missing base URL", key: "BASE_URL", value: ""},
		{name: "zero server port", key: "PORT", value: "0"},
		{name: "zero shutdown timeout", key: "SHUTDOWN_TIMEOUT", value: "0s"},
		{name: "missing frontend build", key: "WEB_DIRECTORY", value: "/does/not/exist"},
	} {
		t.Run(test.name, func(t *testing.T) {
			setRequiredEnvironment(t)
			t.Setenv(test.key, test.value)

			_, err := Load()
			require.Error(t, err)
		})
	}
}

func setRequiredEnvironment(t *testing.T) {
	t.Helper()

	for key, value := range map[string]string{
		"SERVICE_NAME":               "",
		"ENVIRONMENT":                "",
		"LOG_LEVEL":                  "",
		"DB_HOST":                    "localhost",
		"DB_PORT":                    "",
		"DB_NAME":                    "habit",
		"DB_USER":                    "habit",
		"DB_PASSWORD":                "secret",
		"DB_SSLMODE":                 "",
		"DB_CONNECT_TIMEOUT_SECONDS": "",
		"AUTH_ISSUER":                "https://identity.example",
		"AUTH_CLIENT_ID":             "habit",
		"AUTH_CLIENT_SECRET":         "secret",
		"AUTH_REDIRECT_URL":          "https://habit.example/auth/callback",
		"AUTH_HTTP_TIMEOUT":          "",
		"BASE_URL":                   "https://habit.example",
		"SHUTDOWN_TIMEOUT":           "",
		"PORT":                       "",
		"WEB_DIRECTORY":              t.TempDir(),
	} {
		t.Setenv(key, value)
	}
}
