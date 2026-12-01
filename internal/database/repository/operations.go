package repository

import (
	"context"
	"fmt"
	"time"
	"uuid"

	"github.com/samuraivf/habit/internal/database/storage"
)

type Operation struct {
	WorkspaceID uuid.UUID
	Method      string
	RequestID   uuid.UUID
}

type Receipt struct {
	PayloadHash []byte
	Result      []byte
}

func (r *Repository) GetOperation(ctx context.Context, operation Operation) (Receipt, error) {
	row, err := r.queries.GetOperation(ctx, storage.GetOperationParams{
		WorkspaceID: operation.WorkspaceID,
		Method:      operation.Method,
		RequestID:   operation.RequestID,
	})
	if err != nil {
		return Receipt{}, fmt.Errorf(
			"select %s operation %s: %w",
			operation.Method,
			operation.RequestID,
			notFound(err, "operation"),
		)
	}

	return Receipt{PayloadHash: row.PayloadHash, Result: row.Result}, nil
}

func (r *Repository) CreateOperation(ctx context.Context, operation Operation, receipt Receipt, now time.Time) error {
	if err := r.queries.CreateOperation(ctx, storage.CreateOperationParams{
		WorkspaceID: operation.WorkspaceID,
		Method:      operation.Method,
		RequestID:   operation.RequestID,
		PayloadHash: receipt.PayloadHash,
		Result:      receipt.Result,
		Now:         now,
	}); err != nil {
		return fmt.Errorf("insert %s operation %s: %w", operation.Method, operation.RequestID, operationRecorded(err))
	}

	return nil
}

func (r *Repository) DeleteOldOperations(ctx context.Context, workspaceID uuid.UUID, before time.Time) error {
	err := r.queries.DeleteOldOperations(
		ctx,
		storage.DeleteOldOperationsParams{WorkspaceID: workspaceID, Before: before},
	)
	if err != nil {
		return fmt.Errorf("delete operations of workspace %s before %s: %w", workspaceID, before, err)
	}

	return nil
}
