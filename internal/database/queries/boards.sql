-- name: CreateBoard :exec
INSERT INTO board (
  id,
  workspace_id,
  name,
  unit,
  unit_singular,
  click_amount,
  color,
  version,
  created_at,
  updated_at
) VALUES (
  @id,
  @workspace_id,
  @name,
  @unit,
  @unit_singular,
  @click_amount,
  @color,
  @version,
  @now,
  @now
);

-- name: GetBoard :one
SELECT
  id,
  workspace_id,
  name,
  unit,
  unit_singular,
  click_amount,
  color,
  version,
  archived_at
FROM board
WHERE workspace_id = @workspace_id
  AND id = @id;

-- name: GetBoardForUpdate :one
SELECT
  id,
  workspace_id,
  name,
  unit,
  unit_singular,
  click_amount,
  color,
  version,
  archived_at
FROM board
WHERE workspace_id = @workspace_id
  AND id = @id
FOR UPDATE;

-- name: GetBoardForShare :one
SELECT
  id,
  workspace_id,
  name,
  unit,
  unit_singular,
  click_amount,
  color,
  version,
  archived_at
FROM board
WHERE workspace_id = @workspace_id
  AND id = @id
FOR SHARE;

-- name: ListBoards :many
SELECT
  id,
  workspace_id,
  name,
  unit,
  unit_singular,
  click_amount,
  color,
  version,
  archived_at
FROM board
WHERE workspace_id = @workspace_id
  AND (archived_at IS NOT NULL) = @archived::BOOLEAN
  AND (sqlc.narg(after_id)::UUID IS NULL OR id > sqlc.narg(after_id))
ORDER BY id
LIMIT @page_limit;

-- name: UpdateBoard :execrows
UPDATE board
SET
  name = @name,
  click_amount = @click_amount,
  color = @color,
  version = @version,
  updated_at = @now
WHERE workspace_id = @workspace_id
  AND id = @id
  AND version = @expected_version
  AND archived_at IS NULL;

-- name: BumpBoardVersion :execrows
UPDATE board
SET
  version = @version,
  updated_at = @now
WHERE workspace_id = @workspace_id
  AND id = @id
  AND version = @expected_version
  AND archived_at IS NULL;

-- name: ArchiveBoard :execrows
UPDATE board
SET
  archived_at = @now::TIMESTAMPTZ,
  version = @version,
  updated_at = @now
WHERE workspace_id = @workspace_id
  AND id = @id
  AND version = @expected_version
  AND archived_at IS NULL;

-- name: RestoreBoard :execrows
UPDATE board
SET
  archived_at = NULL,
  version = @version,
  updated_at = @now
WHERE workspace_id = @workspace_id
  AND id = @id
  AND version = @expected_version
  AND archived_at IS NOT NULL;
