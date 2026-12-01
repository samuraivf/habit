package auth

import (
	"testing"
	"time"

	"github.com/stretchr/testify/require"
)

func TestAttemptIsAcceptedOnlyForItsStateBeforeExpiry(t *testing.T) {
	t.Parallel()

	now := time.Now()
	value := pendingLogin{
		State:     "state",
		Verifier:  "verifier",
		Nonce:     "nonce",
		Timezone:  "Europe/Kyiv",
		ExpiresAt: now.Add(time.Minute),
	}.encode()

	decoded, ok := decodePendingLogin(value, "state", now)
	require.True(t, ok)
	require.Equal(t, "verifier", decoded.Verifier)
	require.Equal(t, "Europe/Kyiv", decoded.Timezone)

	_, ok = decodePendingLogin(value, "other state", now)
	require.False(t, ok)

	_, ok = decodePendingLogin(value, "", now)
	require.False(t, ok)

	_, ok = decodePendingLogin(value, "state", now.Add(time.Minute))
	require.False(t, ok)

	_, ok = decodePendingLogin("not base64!", "state", now)
	require.False(t, ok)
}

func TestUnknownTimezoneFallsBackToUTC(t *testing.T) {
	t.Parallel()

	for name, expected := range map[string]string{
		"Europe/Kyiv":        "Europe/Kyiv",
		"Europe/Kiev":        "Europe/Kyiv",
		"Asia/Calcutta":      "Asia/Kolkata",
		"Pacific/Kiritimati": "Pacific/Kiritimati",
		"":                   "UTC",
		"Local":              "UTC",
		"Mars/Olympus":       "UTC",
		"../../etc/passwd":   "UTC",
	} {
		require.Equal(t, expected, workspaceTimezone(name), name)
	}
}
