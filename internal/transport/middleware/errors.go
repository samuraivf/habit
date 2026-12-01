package middleware

import (
	"context"
	"errors"
	"log/slog"

	"connectrpc.com/connect/v2"
	"connectrpc.com/connect/v2/connectproto"
	"google.golang.org/genproto/googleapis/rpc/errdetails"

	"github.com/samuraivf/habit/internal/domain/failure"
)

var connectCodes = map[failure.Kind]connect.Code{
	failure.InvalidArgument:    connect.CodeInvalidArgument,
	failure.NotFound:           connect.CodeNotFound,
	failure.Conflict:           connect.CodeAborted,
	failure.FailedPrecondition: connect.CodeFailedPrecondition,
	failure.Unauthenticated:    connect.CodeUnauthenticated,
	failure.Unavailable:        connect.CodeUnavailable,
}

func ErrorCodes() connect.ServerInterceptor {
	return func(next connect.ServerFunc) connect.ServerFunc {
		return func(ctx context.Context, spec connect.Spec, stream connect.ServerStream) error {
			err := next(ctx, spec, stream)
			if err == nil {
				return nil
			}

			return ConnectError(ctx, spec.Procedure, err)
		}
	}
}

func ConnectError(ctx context.Context, procedure string, err error) error {
	if known, ok := errors.AsType[*connect.Error](err); ok {
		return known
	}

	switch {
	case errors.Is(err, context.Canceled):
		return connect.NewError(connect.CodeCanceled, "request canceled")
	case errors.Is(err, context.DeadlineExceeded):
		return connect.NewError(connect.CodeDeadlineExceeded, "request timed out")
	}

	found, ok := failure.As(err)
	if !ok {
		slog.ErrorContext(ctx, "request failed",
			slog.String("procedure", procedure),
			slog.Any("error", err),
		)

		return connect.NewError(connect.CodeInternal, "the operation could not be completed")
	}

	return withFieldViolation(ctx, connect.NewError(connectCodes[found.Kind], found.Error()), found)
}

func withFieldViolation(ctx context.Context, response *connect.Error, found *failure.Error) error {
	if found.Field == "" {
		return response
	}

	detail, err := connectproto.NewErrorDetail(&errdetails.BadRequest{
		FieldViolations: []*errdetails.BadRequest_FieldViolation{
			{Field: found.Field, Description: found.Message},
		},
	})
	if err != nil {
		slog.ErrorContext(ctx, "encode field violation", slog.Any("error", err))

		return response
	}

	return response.WithDetail(detail)
}
