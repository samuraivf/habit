package boards

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/samuraivf/habit/internal/database/repository"
	"github.com/samuraivf/habit/internal/domain/failure"
)

const receiptRetention = 24 * time.Hour

type idempotentOperation[T any] struct {
	operation repository.Operation
	payload   any
	now       time.Time
	apply     func(*repository.Repository) (T, error)
	current   func(*repository.Repository, T) (T, error)
}

func idempotent[T any](ctx context.Context, repo *repository.Repository, call idempotentOperation[T]) (T, error) {
	encodedPayload, err := json.Marshal(call.payload)
	if err != nil {
		var empty T

		return empty, fmt.Errorf("encode %s payload: %w", call.operation.Method, err)
	}

	fingerprint := sha256.Sum256(encodedPayload)

	result, err := runOnce(ctx, repo, call, fingerprint[:])
	if errors.Is(err, repository.ErrOperationRecorded) {
		result, err = replayRecorded(ctx, repo, call, fingerprint[:])
	}

	return result, err
}

func runOnce[T any](
	ctx context.Context,
	repo *repository.Repository,
	call idempotentOperation[T],
	fingerprint []byte,
) (T, error) {
	var result T

	err := repo.Transaction(ctx, func(tx *repository.Repository) error {
		receipt, err := tx.GetOperation(ctx, call.operation)
		if err == nil {
			result, err = replayReceipt(tx, call, receipt, fingerprint)

			return err
		}

		if !failure.Is(err, failure.NotFound) {
			return err
		}

		result, err = call.apply(tx)
		if err != nil {
			return err
		}

		encodedResult, err := json.Marshal(result)
		if err != nil {
			return fmt.Errorf("encode operation result: %w", err)
		}

		if err := tx.DeleteOldOperations(ctx, call.operation.WorkspaceID, call.now.Add(-receiptRetention)); err != nil {
			return err
		}

		receipt = repository.Receipt{PayloadHash: fingerprint, Result: encodedResult}

		return tx.CreateOperation(ctx, call.operation, receipt, call.now)
	})

	return result, err
}

func replayRecorded[T any](
	ctx context.Context,
	repo *repository.Repository,
	call idempotentOperation[T],
	fingerprint []byte,
) (T, error) {
	var result T

	err := repo.Transaction(ctx, func(tx *repository.Repository) error {
		receipt, err := tx.GetOperation(ctx, call.operation)
		if err != nil {
			return err
		}

		result, err = replayReceipt(tx, call, receipt, fingerprint)

		return err
	})

	return result, err
}

func replayReceipt[T any](
	tx *repository.Repository,
	call idempotentOperation[T],
	receipt repository.Receipt,
	fingerprint []byte,
) (T, error) {
	var recorded T

	if !bytes.Equal(receipt.PayloadHash, fingerprint) {
		return recorded, ErrOperationConflict
	}

	if err := json.Unmarshal(receipt.Result, &recorded); err != nil {
		return recorded, fmt.Errorf("decode %s result: %w", call.operation.Method, err)
	}

	return call.current(tx, recorded)
}
