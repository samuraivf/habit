-- name: ListDailyTotals :many
SELECT
  activity_date,
  SUM(amount)::BIGINT AS amount,
  COUNT(*)::INTEGER AS entry_count
FROM entry
WHERE workspace_id = @workspace_id
  AND board_id = @board_id
  AND activity_date BETWEEN @start_date AND @end_date
GROUP BY activity_date
ORDER BY activity_date;

-- name: SumEntries :one
SELECT
  COALESCE(SUM(amount), 0)::BIGINT AS amount,
  COUNT(*)::INTEGER AS entry_count
FROM entry
WHERE workspace_id = @workspace_id
  AND board_id = @board_id
  AND activity_date BETWEEN @start_date AND @end_date;
