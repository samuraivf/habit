package middleware

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"time"

	"connectrpc.com/connect/v2"
	"connectrpc.com/connect/v2/connecthttp"

	"github.com/samuraivf/habit/internal/domain/account"
	"github.com/samuraivf/habit/internal/services/auth"
)

type currentUserKey struct{}

type Sessions struct {
	Origin        string
	Host          string
	LoginCookie   string
	SessionCookie string
	secure        bool
	service       *auth.Service
}

func NewSessions(origin *url.URL, service *auth.Service) *Sessions {
	prefix := "habit_"
	if origin.Scheme == "https" {
		prefix = "__Host-habit_"
	}

	return &Sessions{
		Origin:        origin.Scheme + "://" + origin.Host,
		Host:          origin.Host,
		LoginCookie:   prefix + "login",
		SessionCookie: prefix + "session",
		secure:        origin.Scheme == "https",
		service:       service,
	}
}

func (s *Sessions) Authenticate(next http.Handler) http.Handler {
	writer := connecthttp.NewErrorWriter()

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, user, err := s.Resolve(r)
		if err != nil {
			if err := writer.Write(w, r, ConnectError(r.Context(), r.URL.Path, err)); err != nil {
				slog.ErrorContext(r.Context(), "write authentication error", slog.Any("error", err))
			}

			return
		}

		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), currentUserKey{}, user)))
	})
}

func (s *Sessions) ProtectMutations() connect.ServerInterceptor {
	return func(next connect.ServerFunc) connect.ServerFunc {
		return func(ctx context.Context, spec connect.Spec, stream connect.ServerStream) error {
			if spec.IdempotencyLevel == connect.IdempotencyNoSideEffects {
				return next(ctx, spec, stream)
			}

			info, ok := connect.CallInfoForServerContext(ctx)
			if !ok || !s.VerifyMutation(info.RequestHeader().Get, CurrentUser(ctx)) {
				return connect.NewError(connect.CodePermissionDenied, "Request origin or CSRF token is invalid")
			}

			return next(ctx, spec, stream)
		}
	}
}

func (s *Sessions) Resolve(r *http.Request) (string, account.CurrentUser, error) {
	cookie, err := r.Cookie(s.SessionCookie)
	if err != nil {
		return "", account.CurrentUser{}, auth.ErrUnauthenticated
	}

	user, err := s.service.Resolve(r.Context(), cookie.Value)
	if err != nil {
		return "", account.CurrentUser{}, fmt.Errorf("resolve session cookie: %w", err)
	}

	return cookie.Value, user, nil
}

func (s *Sessions) VerifyMutation(header func(string) string, user account.CurrentUser) bool {
	return header("Origin") == s.Origin && user.VerifyCSRF(header("X-CSRF-Token"))
}

func (s *Sessions) SetCookie(w http.ResponseWriter, name, value string, expires time.Time) {
	//nolint:gosec // Secure is off only when the base URL is plain HTTP.
	http.SetCookie(w, &http.Cookie{
		Name:     name,
		Value:    value,
		Path:     "/",
		Expires:  expires,
		HttpOnly: true,
		Secure:   s.secure,
		SameSite: http.SameSiteLaxMode,
	})
}

func (s *Sessions) ClearCookie(w http.ResponseWriter, name string) {
	s.SetCookie(w, name, "", time.Unix(0, 0))
}

func CurrentUser(ctx context.Context) account.CurrentUser {
	user, _ := ctx.Value(currentUserKey{}).(account.CurrentUser)

	return user
}

func CurrentWorkspace(ctx context.Context) account.Workspace {
	return CurrentUser(ctx).Workspace
}
