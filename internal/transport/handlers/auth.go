package handlers

import (
	"log/slog"
	"net/http"

	"github.com/samuraivf/habit/internal/domain/failure"
	"github.com/samuraivf/habit/internal/services/auth"
	"github.com/samuraivf/habit/internal/transport/middleware"
)

var loginStatuses = map[failure.Kind]int{
	failure.InvalidArgument: http.StatusBadRequest,
	failure.Unauthenticated: http.StatusUnauthorized,
	failure.Unavailable:     http.StatusBadGateway,
}

type Auth struct {
	sessions *middleware.Sessions
	service  *auth.Service
}

func NewAuth(sessions *middleware.Sessions, service *auth.Service) *Auth {
	return &Auth{sessions: sessions, service: service}
}

func (h *Auth) Login(w http.ResponseWriter, r *http.Request) {
	if r.Host != h.sessions.Host {
		http.Redirect(w, r, h.sessions.Origin+"/auth/login", http.StatusSeeOther)

		return
	}

	login := h.service.BeginLogin(r.URL.Query().Get("timezone"))

	h.sessions.SetCookie(w, h.sessions.LoginCookie, login.Pending, login.ExpiresAt)
	http.Redirect(w, r, login.URL, http.StatusFound)
}

func (h *Auth) Callback(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()

	pending, err := r.Cookie(h.sessions.LoginCookie)
	if err != nil || query.Get("error") != "" {
		http.Error(w, "Invalid sign-in attempt", http.StatusBadRequest)

		return
	}

	h.sessions.ClearCookie(w, h.sessions.LoginCookie)

	session, err := h.service.CompleteLogin(r.Context(), query.Get("state"), pending.Value, query.Get("code"))
	if err != nil {
		loginFailure(w, r, err)

		return
	}

	h.sessions.SetCookie(w, h.sessions.SessionCookie, session.Value, session.ExpiresAt)
	http.Redirect(w, r, "/", http.StatusSeeOther)
}

func (h *Auth) Logout(w http.ResponseWriter, r *http.Request) {
	token, principal, err := h.sessions.Resolve(r)
	if err != nil {
		http.Error(w, "Authentication required", http.StatusUnauthorized)

		return
	}

	if !h.sessions.VerifyMutation(r.Header.Get, principal) {
		http.Error(w, "Invalid request origin or CSRF token", http.StatusForbidden)

		return
	}

	if err := h.service.Logout(r.Context(), token); err != nil {
		slog.ErrorContext(r.Context(), "sign out", slog.Any("error", err))
		http.Error(w, "Could not sign out", http.StatusServiceUnavailable)

		return
	}

	h.sessions.ClearCookie(w, h.sessions.SessionCookie)
	w.WriteHeader(http.StatusNoContent)
}

func loginFailure(w http.ResponseWriter, r *http.Request, err error) {
	found, ok := failure.As(err)
	if !ok {
		slog.ErrorContext(r.Context(), "sign in", slog.Any("error", err))
		http.Error(w, "could not sign in", http.StatusServiceUnavailable)

		return
	}

	status, known := loginStatuses[found.Kind]
	if !known || found.Kind == failure.Unavailable {
		slog.ErrorContext(r.Context(), "sign in", slog.Any("error", err))
	}

	if !known {
		status = http.StatusInternalServerError
	}

	http.Error(w, found.Message, status)
}
