package account_test

import (
	"testing"

	"github.com/stretchr/testify/require"

	"github.com/samuraivf/habit/internal/domain/account"
)

func TestPrincipalVerifyCSRF(t *testing.T) {
	t.Parallel()

	for _, test := range []struct {
		name  string
		user  account.CurrentUser
		token string
		want  bool
	}{
		{name: "matching token", user: account.CurrentUser{CSRFToken: "token"}, token: "token", want: true},
		{name: "different token", user: account.CurrentUser{CSRFToken: "token"}, token: "other", want: false},
		{name: "missing token", user: account.CurrentUser{CSRFToken: "token"}, token: "", want: false},
		{name: "user without token", user: account.CurrentUser{}, token: "", want: false},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()

			require.Equal(t, test.want, test.user.VerifyCSRF(test.token))
		})
	}
}
