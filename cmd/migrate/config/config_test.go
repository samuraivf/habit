package config

import (
	"testing"

	"github.com/stretchr/testify/require"
)

func TestLoadNeedsOnlyDatabaseSettings(t *testing.T) {
	t.Setenv("DB_HOST", "localhost")
	t.Setenv("DB_NAME", "habit")
	t.Setenv("DB_USER", "habit")
	t.Setenv("DB_PASSWORD", "secret")
	t.Setenv("AUTH_CLIENT_ID", "")
	t.Setenv("AUTH_CLIENT_SECRET", "")

	cfg, err := Load()
	require.NoError(t, err)
	require.Equal(t, "localhost", cfg.Database.Host)
}

func TestLoadRequiresDatabaseSettings(t *testing.T) {
	t.Setenv("DB_HOST", "")

	_, err := Load()
	require.ErrorContains(t, err, "DB_HOST")
}
