package failure_test

import (
	"fmt"
	"testing"

	"github.com/stretchr/testify/require"

	"github.com/samuraivf/habit/internal/domain/failure"
)

func TestWrappedFailuresKeepTheirKind(t *testing.T) {
	t.Parallel()

	err := fmt.Errorf("update board: %w", failure.New(failure.Conflict, "board changed"))

	found, ok := failure.As(err)

	require.True(t, ok)
	require.Equal(t, failure.Conflict, found.Kind)
	require.Equal(t, "board changed", found.Message)
	require.True(t, failure.Is(err, failure.Conflict))
	require.False(t, failure.Is(err, failure.NotFound))
}

func TestInvalidNamesTheField(t *testing.T) {
	t.Parallel()

	err := failure.Invalid("date", "cannot be in the future")

	require.Equal(t, failure.InvalidArgument, err.Kind)
	require.Equal(t, "date: cannot be in the future", err.Error())
}

func TestPlainErrorsHaveNoKind(t *testing.T) {
	t.Parallel()

	_, ok := failure.As(fmt.Errorf("connection refused"))

	require.False(t, ok)
}
