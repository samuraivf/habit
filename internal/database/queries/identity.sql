-- name: UpsertAccount :one
INSERT INTO account (
  id,
  issuer,
  subject,
  display_name,
  email,
  created_at,
  updated_at
) VALUES (
  @id,
  @issuer,
  @subject,
  @display_name,
  @email,
  @now,
  @now
)
ON CONFLICT (issuer, subject) DO UPDATE
SET
  display_name = EXCLUDED.display_name,
  email = EXCLUDED.email,
  updated_at = EXCLUDED.updated_at
RETURNING id;

-- name: EnsureWorkspace :one
INSERT INTO workspace (
  id,
  account_id,
  timezone,
  week_start,
  created_at,
  updated_at
) VALUES (
  @id,
  @account_id,
  @timezone,
  @week_start,
  @now,
  @now
)
ON CONFLICT (account_id) DO UPDATE
SET account_id = EXCLUDED.account_id
RETURNING id;

-- name: CreateSession :exec
INSERT INTO session (
  token_hash,
  workspace_id,
  csrf_token,
  expires_at,
  created_at,
  updated_at
) VALUES (
  @token_hash,
  @workspace_id,
  @csrf_token,
  @expires_at,
  @now,
  @now
);

-- name: GetSession :one
SELECT
  session.workspace_id,
  session.csrf_token,
  workspace.timezone,
  workspace.week_start,
  account.display_name
FROM session
JOIN workspace ON workspace.id = session.workspace_id
JOIN account ON account.id = workspace.account_id
WHERE session.token_hash = @token_hash
  AND session.expires_at > @now;

-- name: DeleteSession :exec
DELETE FROM session
WHERE token_hash = @token_hash;

-- name: UpdateWorkspace :one
UPDATE workspace
SET
  timezone = COALESCE(sqlc.narg(timezone), timezone),
  week_start = COALESCE(sqlc.narg(week_start), week_start),
  updated_at = @now
WHERE id = @id
RETURNING timezone, week_start;

-- name: DeleteExpiredSessions :exec
DELETE FROM session
WHERE workspace_id = @workspace_id
  AND expires_at <= @now;
