package failure

import "errors"

type Kind int

const (
	InvalidArgument Kind = iota + 1
	NotFound
	Conflict
	FailedPrecondition
	Unauthenticated
	Unavailable
)

type Error struct {
	Kind    Kind
	Field   string
	Message string
}

func New(kind Kind, message string) *Error {
	return &Error{Kind: kind, Message: message}
}

func Invalid(field, message string) *Error {
	return &Error{Kind: InvalidArgument, Field: field, Message: message}
}

func (e *Error) Error() string {
	if e.Field != "" {
		return e.Field + ": " + e.Message
	}

	return e.Message
}

func As(err error) (*Error, bool) {
	return errors.AsType[*Error](err)
}

func Is(err error, kind Kind) bool {
	failure, ok := As(err)

	return ok && failure.Kind == kind
}
