-- name: GetOperation :one
SELECT
  payload_hash,
  result
FROM operation_receipt
WHERE workspace_id = @workspace_id
  AND method = @method
  AND request_id = @request_id;

-- name: CreateOperation :exec
INSERT INTO operation_receipt (
  workspace_id,
  method,
  request_id,
  payload_hash,
  result,
  created_at,
  updated_at
) VALUES (
  @workspace_id,
  @method,
  @request_id,
  @payload_hash,
  @result,
  @now,
  @now
);

-- name: DeleteOldOperations :exec
DELETE FROM operation_receipt
WHERE workspace_id = @workspace_id
  AND created_at < @before;
