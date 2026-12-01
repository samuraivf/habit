package auth

import (
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"time"

	"github.com/samuraivf/habit/internal/domain/account"
)

type pendingLogin struct {
	State     string    `json:"state"`
	Verifier  string    `json:"verifier"`
	Nonce     string    `json:"nonce"`
	Timezone  string    `json:"timezone"`
	ExpiresAt time.Time `json:"expires_at"`
}

func (p pendingLogin) encode() string {
	value, _ := json.Marshal(p)

	return base64.RawURLEncoding.EncodeToString(value)
}

func decodePendingLogin(value, state string, now time.Time) (pendingLogin, bool) {
	raw, err := base64.RawURLEncoding.DecodeString(value)
	if err != nil {
		return pendingLogin{}, false
	}

	var decoded pendingLogin
	if err := json.Unmarshal(raw, &decoded); err != nil {
		return pendingLogin{}, false
	}

	if decoded.State == "" || subtle.ConstantTimeCompare([]byte(decoded.State), []byte(state)) != 1 ||
		!now.Before(decoded.ExpiresAt) {
		return pendingLogin{}, false
	}

	return decoded, true
}

func workspaceTimezone(name string) string {
	if name == "" || name == "Local" {
		return defaultTimezone
	}

	canonical := account.CanonicalTimezone(name)

	if _, err := time.LoadLocation(canonical); err != nil {
		return defaultTimezone
	}

	return canonical
}
