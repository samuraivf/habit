package account

import (
	"crypto/subtle"
	"time"
	"uuid"
)

type Account struct {
	ID          uuid.UUID
	Issuer      string
	Subject     string
	DisplayName string
	Email       string
}

type Workspace struct {
	ID        uuid.UUID
	Timezone  string
	WeekStart time.Weekday
}

type WorkspaceChange struct {
	ID        uuid.UUID
	Timezone  *string
	WeekStart *time.Weekday
}

type CurrentUser struct {
	Workspace   Workspace
	DisplayName string
	CSRFToken   string
}

func (p CurrentUser) VerifyCSRF(token string) bool {
	return p.CSRFToken != "" && subtle.ConstantTimeCompare([]byte(token), []byte(p.CSRFToken)) == 1
}

type Session struct {
	TokenHash   []byte
	WorkspaceID uuid.UUID
	CSRFToken   string
	ExpiresAt   time.Time
}
