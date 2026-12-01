-- name: CreateEntry :execrows
INSERT INTO entry (
  id,
  workspace_id,
  board_id,
  amount,
  activity_date,
  version,
  created_at,
  updated_at
)
SELECT
  @id,
  board.workspace_id,
  board.id,
  @amount,
  @activity_date,
  @version,
  @now,
  @now
FROM board
WHERE board.workspace_id = @workspace_id
  AND board.id = @board_id
  AND board.archived_at IS NULL
FOR SHARE OF board;

-- name: GetEntry :one
SELECT
  id,
  workspace_id,
  board_id,
  amount,
  activity_date,
  version,
  created_at
FROM entry
WHERE workspace_id = @workspace_id
  AND board_id = @board_id
  AND id = @id;

-- name: GetEntryForUpdate :one
SELECT
  id,
  workspace_id,
  board_id,
  amount,
  activity_date,
  version,
  created_at
FROM entry
WHERE workspace_id = @workspace_id
  AND board_id = @board_id
  AND id = @id
FOR UPDATE;

-- name: ListEntries :many
SELECT
  id,
  workspace_id,
  board_id,
  amount,
  activity_date,
  version,
  created_at
FROM entry
WHERE workspace_id = @workspace_id
  AND board_id = @board_id
  AND activity_date BETWEEN @start_date AND @end_date
  AND (sqlc.narg(after_id)::UUID IS NULL OR id > sqlc.narg(after_id))
ORDER BY id
LIMIT @page_limit;

-- name: UpdateEntry :execrows
UPDATE entry
SET
  amount = @amount,
  version = @version,
  updated_at = @now
WHERE entry.workspace_id = @workspace_id
  AND entry.board_id = @board_id
  AND entry.id = @id
  AND entry.version = @expected_version
  AND entry.board_id IN (
    SELECT board.id
    FROM board
    WHERE board.workspace_id = @workspace_id
      AND board.id = @board_id
      AND board.archived_at IS NULL
    FOR SHARE
  );

-- name: DeleteEntry :execrows
DELETE FROM entry
WHERE entry.workspace_id = @workspace_id
  AND entry.board_id = @board_id
  AND entry.id = @id
  AND entry.version = @expected_version
  AND entry.board_id IN (
    SELECT board.id
    FROM board
    WHERE board.workspace_id = @workspace_id
      AND board.id = @board_id
      AND board.archived_at IS NULL
    FOR SHARE
  );
