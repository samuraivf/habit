package database_test

import (
	"testing"
	"time"
	"uuid"

	"github.com/stretchr/testify/require"

	"github.com/samuraivf/habit/internal/config"
	"github.com/samuraivf/habit/internal/database"
)

func TestPoolConfigKeepsConnectionFieldsAndSessionSettings(t *testing.T) {
	t.Setenv("PGDATESTYLE", "SQL,DMY")
	t.Setenv("PGTZ", "Pacific/Auckland")

	settings := config.Database{
		Host:           "::1",
		Port:           5433,
		Name:           "activity workspace",
		User:           "habit@operator",
		Password:       uuid.NewV7().String() + ":/?#@value",
		SSLMode:        "require",
		ConnectTimeout: 7,
	}

	pool, err := database.PoolConfig(settings)
	require.NoError(t, err)

	connection := pool.ConnConfig

	require.Equal(t, "ISO,YMD", connection.RuntimeParams["datestyle"])
	require.Equal(t, "UTC", connection.RuntimeParams["timezone"])
	require.Equal(t, settings.Host, connection.Host)
	require.Equal(t, settings.Port, connection.Port)
	require.Equal(t, settings.Name, connection.Database)
	require.Equal(t, settings.User, connection.User)
	require.Equal(t, settings.Password, connection.Password)
	require.Equal(t, 7*time.Second, connection.ConnectTimeout)
	require.NotNil(t, connection.TLSConfig)
}

func TestPoolConfigErrorHidesThePassword(t *testing.T) {
	password := uuid.NewV7().String()

	_, err := database.PoolConfig(config.Database{
		Host:           "localhost",
		Port:           5432,
		Name:           "habit",
		User:           "habit",
		Password:       password,
		SSLMode:        "invalid",
		ConnectTimeout: 5,
	})
	require.Error(t, err)
	require.NotContains(t, err.Error(), password)
}
