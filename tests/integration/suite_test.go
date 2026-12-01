package integration_test

import (
	"context"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/stretchr/testify/suite"

	"github.com/samuraivf/habit/cmd/migrate"
	"github.com/samuraivf/habit/cmd/serve"
	"github.com/samuraivf/habit/internal/database"
	"github.com/samuraivf/habit/internal/testutils"
)

const (
	startTimeout = 2 * time.Minute
	stopTimeout  = 30 * time.Second
)

type Suite struct {
	suite.Suite

	baseURL  string
	db       *pgxpool.Pool
	postgres *testutils.Postgres
	provider *testutils.IdentityProvider
	stop     context.CancelFunc
	stopped  chan error
}

func TestSystem(t *testing.T) {
	suite.Run(t, new(Suite))
}

func (s *Suite) SetupSuite() {
	ctx := s.T().Context()

	postgres, err := testutils.StartPostgres(ctx)
	s.Require().NoError(err)

	s.postgres = postgres

	provider, err := testutils.StartIdentityProvider(ctx)
	s.Require().NoError(err)

	s.provider = provider
	s.baseURL = "http://127.0.0.1:" + strconv.Itoa(s.freePort())

	s.configure()
	s.Require().NoError(migrate.New().Run(ctx, []string{"migrate"}))
	s.connect()
	s.start()
}

func (s *Suite) TearDownSuite() {
	if s.stop != nil {
		s.stop()
		s.Require().NoError(<-s.stopped)
	}

	if s.db != nil {
		s.db.Close()
	}

	ctx, cancel := context.WithTimeout(context.WithoutCancel(s.T().Context()), stopTimeout)
	defer cancel()

	if s.provider != nil {
		s.Require().NoError(s.provider.Terminate(ctx))
	}

	if s.postgres != nil {
		s.Require().NoError(s.postgres.Terminate(ctx))
	}
}

func (s *Suite) configure() {
	web := s.T().TempDir()

	s.Require().NoError(os.WriteFile(
		filepath.Join(web, "index.html"),
		[]byte(`<!doctype html><title>Habit</title><meta name="csp-nonce" nonce="{{.Nonce}}">`),
		0o600,
	))

	_, port, err := net.SplitHostPort(s.baseURL[len("http://"):])
	s.Require().NoError(err)

	environment := s.postgres.Environment()
	environment["ENVIRONMENT"] = "development"
	environment["LOG_LEVEL"] = "ERROR"
	environment["PORT"] = port
	environment["BASE_URL"] = s.baseURL
	environment["WEB_DIRECTORY"] = web
	environment["AUTH_ISSUER"] = s.provider.Issuer
	environment["AUTH_CLIENT_ID"] = "habit"
	environment["AUTH_CLIENT_SECRET"] = "habit-integration-secret"
	environment["AUTH_REDIRECT_URL"] = s.baseURL + "/auth/callback"

	for key, value := range environment {
		s.T().Setenv(key, value)
	}
}

func (s *Suite) connect() {
	settings, err := database.PoolConfig(s.postgres.Config)
	s.Require().NoError(err)

	s.db, err = pgxpool.NewWithConfig(s.T().Context(), settings)
	s.Require().NoError(err)
}

func (s *Suite) start() {
	ctx, stop := context.WithCancel(context.WithoutCancel(s.T().Context()))

	s.stop = stop
	s.stopped = make(chan error, 1)

	go func() {
		s.stopped <- serve.New().Run(ctx, []string{"serve"})
	}()

	s.Require().Eventually(func() bool {
		request, err := http.NewRequestWithContext(ctx, http.MethodGet, s.baseURL+"/readyz", nil)
		if err != nil {
			return false
		}

		response, err := http.DefaultClient.Do(request)
		if err != nil {
			return false
		}

		_ = response.Body.Close()

		return response.StatusCode == http.StatusNoContent
	}, startTimeout, 100*time.Millisecond)
}

func (s *Suite) freePort() int {
	listener, err := new(net.ListenConfig).Listen(s.T().Context(), "tcp", "127.0.0.1:0")
	s.Require().NoError(err)

	address, ok := listener.Addr().(*net.TCPAddr)
	s.Require().True(ok)
	s.Require().NoError(listener.Close())

	return address.Port
}
