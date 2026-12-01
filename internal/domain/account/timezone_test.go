package account_test

import (
	"testing"
	"time"

	"github.com/stretchr/testify/require"

	"github.com/samuraivf/habit/internal/domain/account"
)

func TestCanonicalTimezoneNamesLoad(t *testing.T) {
	t.Parallel()

	for _, name := range []string{"Europe/Kiev", "Asia/Calcutta", "America/Godthab", "Pacific/Enderbury", "UTC"} {
		canonical := account.CanonicalTimezone(name)

		_, err := time.LoadLocation(canonical)
		require.NoError(t, err, canonical)
	}

	require.Equal(t, "Europe/Kyiv", account.CanonicalTimezone("Europe/Kiev"))
	require.Equal(t, "Europe/Paris", account.CanonicalTimezone("Europe/Paris"))
}
