-- name: UpsertTarget :exec
INSERT INTO target (
  workspace_id,
  board_id,
  starts_on,
  period,
  amount,
  created_at,
  updated_at
) VALUES (
  @workspace_id,
  @board_id,
  @starts_on,
  sqlc.narg(period),
  sqlc.narg(amount),
  @now,
  @now
)
ON CONFLICT (workspace_id, board_id, starts_on) DO UPDATE
SET
  period = EXCLUDED.period,
  amount = EXCLUDED.amount,
  updated_at = EXCLUDED.updated_at;

-- name: DeleteTargetsAfter :exec
DELETE FROM target
WHERE workspace_id = @workspace_id
  AND board_id = @board_id
  AND starts_on > @day;

-- name: GetTargetOn :one
SELECT
  board_id,
  starts_on,
  period,
  amount
FROM target
WHERE workspace_id = @workspace_id
  AND board_id = @board_id
  AND starts_on <= @day
ORDER BY starts_on DESC
LIMIT 1;

-- name: ListTargetsOn :many
SELECT DISTINCT ON (board_id)
  board_id,
  starts_on,
  period,
  amount
FROM target
WHERE workspace_id = @workspace_id
  AND board_id = ANY(@board_ids::UUID[])
  AND starts_on <= @day
ORDER BY board_id, starts_on DESC;

-- name: ListScheduledTargets :many
SELECT DISTINCT ON (board_id)
  board_id,
  starts_on,
  period,
  amount
FROM target
WHERE workspace_id = @workspace_id
  AND board_id = ANY(@board_ids::UUID[])
  AND starts_on > @day
ORDER BY board_id, starts_on;
