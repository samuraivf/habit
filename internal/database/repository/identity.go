package repository

import (
	"context"
	"fmt"
	"time"
	"uuid"

	"github.com/samuraivf/habit/internal/database/storage"
	"github.com/samuraivf/habit/internal/domain/account"
)

func (r *Repository) UpsertAccount(ctx context.Context, user account.Account, now time.Time) (uuid.UUID, error) {
	accountID, err := r.queries.UpsertAccount(ctx, storage.UpsertAccountParams{
		ID:          user.ID,
		Issuer:      user.Issuer,
		Subject:     user.Subject,
		DisplayName: user.DisplayName,
		Email:       user.Email,
		Now:         now,
	})
	if err != nil {
		return uuid.Nil(), fmt.Errorf("upsert account %s: %w", user.Subject, err)
	}

	return accountID, nil
}

func (r *Repository) EnsureWorkspace(
	ctx context.Context,
	accountID uuid.UUID,
	workspace account.Workspace,
	now time.Time,
) (uuid.UUID, error) {
	workspaceID, err := r.queries.EnsureWorkspace(ctx, storage.EnsureWorkspaceParams{
		ID:        workspace.ID,
		AccountID: accountID,
		Timezone:  workspace.Timezone,
		WeekStart: int16(workspace.WeekStart), //nolint:gosec // Weekdays are 0 to 6.
		Now:       now,
	})
	if err != nil {
		return uuid.Nil(), fmt.Errorf("ensure workspace for account %s: %w", accountID, err)
	}

	return workspaceID, nil
}

func (r *Repository) CreateSession(ctx context.Context, session account.Session, now time.Time) error {
	if err := r.queries.CreateSession(ctx, storage.CreateSessionParams{
		TokenHash:   session.TokenHash,
		WorkspaceID: session.WorkspaceID,
		CsrfToken:   session.CSRFToken,
		ExpiresAt:   session.ExpiresAt,
		Now:         now,
	}); err != nil {
		return fmt.Errorf("insert session of workspace %s: %w", session.WorkspaceID, err)
	}

	return nil
}

func (r *Repository) GetSession(ctx context.Context, tokenHash []byte, now time.Time) (account.CurrentUser, error) {
	row, err := r.queries.GetSession(ctx, storage.GetSessionParams{TokenHash: tokenHash, Now: now})
	if err != nil {
		return account.CurrentUser{}, fmt.Errorf("select session: %w", notFound(err, "session"))
	}

	return account.CurrentUser{
		Workspace: account.Workspace{
			ID:        row.WorkspaceID,
			Timezone:  row.Timezone,
			WeekStart: time.Weekday(row.WeekStart),
		},
		DisplayName: row.DisplayName,
		CSRFToken:   row.CsrfToken,
	}, nil
}

func (r *Repository) DeleteExpiredSessions(ctx context.Context, workspaceID uuid.UUID, now time.Time) error {
	err := r.queries.DeleteExpiredSessions(ctx, storage.DeleteExpiredSessionsParams{WorkspaceID: workspaceID, Now: now})
	if err != nil {
		return fmt.Errorf("delete expired sessions of workspace %s: %w", workspaceID, err)
	}

	return nil
}

func (r *Repository) DeleteSession(ctx context.Context, tokenHash []byte) error {
	if err := r.queries.DeleteSession(ctx, tokenHash); err != nil {
		return fmt.Errorf("delete session: %w", err)
	}

	return nil
}

func (r *Repository) UpdateWorkspace(
	ctx context.Context,
	change account.WorkspaceChange,
	now time.Time,
) (account.Workspace, error) {
	params := storage.UpdateWorkspaceParams{ID: change.ID, Timezone: change.Timezone, Now: now}

	if change.WeekStart != nil {
		params.WeekStart = new(int16(*change.WeekStart)) //nolint:gosec // Weekdays are 0 to 6.
	}

	row, err := r.queries.UpdateWorkspace(ctx, params)
	if err != nil {
		return account.Workspace{}, fmt.Errorf("update workspace %s: %w", change.ID, notFound(err, "workspace"))
	}

	return account.Workspace{ID: change.ID, Timezone: row.Timezone, WeekStart: time.Weekday(row.WeekStart)}, nil
}
