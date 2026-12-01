package auth

import (
	"context"
	"crypto/subtle"
	"errors"
	"fmt"
	"time"
	"uuid"

	"github.com/coreos/go-oidc/v3/oidc"
	"golang.org/x/oauth2"

	"github.com/samuraivf/habit/internal/database/repository"
	"github.com/samuraivf/habit/internal/domain/account"
)

const loginLifetime = 10 * time.Minute

type Login struct {
	URL       string
	Pending   string
	ExpiresAt time.Time
}

func (s *Service) BeginLogin(timezone string) Login {
	started := pendingLogin{
		State:     randomToken(),
		Verifier:  oauth2.GenerateVerifier(),
		Nonce:     randomToken(),
		Timezone:  workspaceTimezone(timezone),
		ExpiresAt: time.Now().Add(loginLifetime),
	}

	return Login{
		URL: s.oauth.AuthCodeURL(
			started.State,
			oidc.Nonce(started.Nonce),
			oauth2.S256ChallengeOption(started.Verifier),
		),
		Pending:   started.encode(),
		ExpiresAt: started.ExpiresAt,
	}
}

func (s *Service) CompleteLogin(ctx context.Context, state, pending, code string) (SessionToken, error) {
	now := time.Now().UTC()

	started, ok := decodePendingLogin(pending, state, now)
	if !ok || code == "" {
		return SessionToken{}, ErrInvalidLogin
	}

	user, err := s.verify(oidc.ClientContext(ctx, s.client), code, started)
	if err != nil {
		return SessionToken{}, fmt.Errorf("complete login: %w", err)
	}

	token := SessionToken{Value: randomToken(), ExpiresAt: now.Add(sessionLifetime)}

	err = s.repository.Transaction(ctx, func(tx *repository.Repository) error {
		accountID, err := tx.UpsertAccount(ctx, user, now)
		if err != nil {
			return err
		}

		workspaceID, err := tx.EnsureWorkspace(ctx, accountID, account.Workspace{
			ID:        uuid.NewV7(),
			Timezone:  started.Timezone,
			WeekStart: defaultWeekStart,
		}, now)
		if err != nil {
			return err
		}

		if err := tx.DeleteExpiredSessions(ctx, workspaceID, now); err != nil {
			return err
		}

		return tx.CreateSession(ctx, account.Session{
			TokenHash:   hash(token.Value),
			WorkspaceID: workspaceID,
			CSRFToken:   randomToken(),
			ExpiresAt:   token.ExpiresAt,
		}, now)
	})
	if err != nil {
		return SessionToken{}, fmt.Errorf("complete login: %w", err)
	}

	return token, nil
}

func (s *Service) verify(ctx context.Context, code string, started pendingLogin) (account.Account, error) {
	token, err := s.oauth.Exchange(ctx, code, oauth2.VerifierOption(started.Verifier))

	var rejected *oauth2.RetrieveError
	if errors.As(err, &rejected) && rejected.ErrorCode == "invalid_grant" {
		return account.Account{}, fmt.Errorf("%w: exchange code: %w", ErrInvalidLogin, err)
	}

	if err != nil {
		return account.Account{}, fmt.Errorf("%w: exchange code: %w", ErrIdentityUnavailable, err)
	}

	rawToken, ok := token.Extra("id_token").(string)
	if !ok {
		return account.Account{}, fmt.Errorf("%w: no ID token", ErrIdentityUnavailable)
	}

	verified, err := s.verifier.Verify(ctx, rawToken)
	if err != nil {
		return account.Account{}, fmt.Errorf("%w: %w", ErrIdentityRejected, err)
	}

	if subtle.ConstantTimeCompare([]byte(verified.Nonce), []byte(started.Nonce)) != 1 {
		return account.Account{}, fmt.Errorf("%w: nonce mismatch", ErrIdentityRejected)
	}

	var claims struct {
		Name            string `json:"name"`
		Email           string `json:"email"`
		AuthorizedParty string `json:"azp"`
	}

	if err := verified.Claims(&claims); err != nil {
		return account.Account{}, fmt.Errorf("%w: %w", ErrIdentityRejected, err)
	}

	if (claims.AuthorizedParty != "" || len(verified.Audience) > 1) && claims.AuthorizedParty != s.oauth.ClientID {
		return account.Account{}, fmt.Errorf("%w: unexpected authorized party", ErrIdentityRejected)
	}

	return account.Account{
		ID:          uuid.NewV7(),
		Issuer:      s.issuer,
		Subject:     verified.Subject,
		DisplayName: claims.Name,
		Email:       claims.Email,
	}, nil
}
