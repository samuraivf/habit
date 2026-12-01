package auth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"fmt"
	"net/http"
	"time"

	"github.com/coreos/go-oidc/v3/oidc"
	"go.uber.org/fx"
	"golang.org/x/oauth2"

	"github.com/samuraivf/habit/internal/config"
	"github.com/samuraivf/habit/internal/database/repository"
	"github.com/samuraivf/habit/internal/domain/account"
	"github.com/samuraivf/habit/internal/domain/failure"
)

const (
	defaultTimezone  = "UTC"
	defaultWeekStart = time.Monday
	sessionLifetime  = 7 * 24 * time.Hour
	tokenLength      = 43
)

var (
	ErrUnauthenticated     = failure.New(failure.Unauthenticated, "sign in to continue")
	ErrInvalidLogin        = failure.New(failure.InvalidArgument, "invalid or expired sign-in attempt")
	ErrIdentityUnavailable = failure.New(failure.Unavailable, "identity provider unavailable")
	ErrIdentityRejected    = failure.New(failure.Unauthenticated, "identity verification failed")
)

var Module = fx.Module(
	"auth",
	fx.Provide(newService),
)

type SessionToken struct {
	Value     string
	ExpiresAt time.Time
}

type Service struct {
	repository *repository.Repository
	client     *http.Client
	oauth      oauth2.Config
	verifier   *oidc.IDTokenVerifier
	issuer     string
}

func newService(
	lifecycle fx.Lifecycle,
	cfg config.Auth,
	repository *repository.Repository,
) *Service {
	service := &Service{
		repository: repository,
		client:     &http.Client{Timeout: cfg.HTTPTimeout},
		oauth: oauth2.Config{
			ClientID:     cfg.ClientID,
			ClientSecret: cfg.ClientSecret,
			RedirectURL:  cfg.RedirectURL,
			Scopes:       []string{oidc.ScopeOpenID, "profile", "email"},
		},
		issuer: cfg.Issuer,
	}

	lifecycle.Append(fx.StartHook(service.discover))

	return service
}

func (s *Service) Resolve(ctx context.Context, token string) (account.CurrentUser, error) {
	if len(token) != tokenLength {
		return account.CurrentUser{}, ErrUnauthenticated
	}

	user, err := s.repository.GetSession(ctx, hash(token), time.Now().UTC())
	if failure.Is(err, failure.NotFound) {
		return account.CurrentUser{}, ErrUnauthenticated
	}

	if err != nil {
		return account.CurrentUser{}, fmt.Errorf("resolve session: %w", err)
	}

	return user, nil
}

func (s *Service) Logout(ctx context.Context, token string) error {
	if err := s.repository.DeleteSession(ctx, hash(token)); err != nil {
		return fmt.Errorf("log out: %w", err)
	}

	return nil
}

func (s *Service) discover(ctx context.Context) error {
	provider, err := oidc.NewProvider(oidc.ClientContext(ctx, s.client), s.issuer)
	if err != nil {
		return fmt.Errorf("discover identity provider %s: %w", s.issuer, err)
	}

	s.oauth.Endpoint = provider.Endpoint()
	s.verifier = provider.Verifier(&oidc.Config{ClientID: s.oauth.ClientID})

	return nil
}

func randomToken() string {
	var value [32]byte

	_, _ = rand.Read(value[:])

	return base64.RawURLEncoding.EncodeToString(value[:])
}

func hash(token string) []byte {
	sum := sha256.Sum256([]byte(token))

	return sum[:]
}
