package integration_test

import (
	"context"
	"testing"
	"time"
	"uuid"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/stretchr/testify/suite"

	"github.com/samuraivf/habit/cmd/migrate"
	"github.com/samuraivf/habit/internal/database"
	"github.com/samuraivf/habit/internal/testutils"
)

type MigrationSuite struct {
	suite.Suite

	postgres *testutils.Postgres
	db       *pgxpool.Pool
}

func TestMigrations(t *testing.T) {
	suite.Run(t, new(MigrationSuite))
}

func (s *MigrationSuite) SetupSuite() {
	postgres, err := testutils.StartPostgres(s.T().Context())
	s.Require().NoError(err)

	s.postgres = postgres

	for key, value := range postgres.Environment() {
		s.T().Setenv(key, value)
	}

	s.T().Setenv("LOG_LEVEL", "ERROR")

	settings, err := database.PoolConfig(postgres.Config)
	s.Require().NoError(err)

	s.db, err = pgxpool.NewWithConfig(s.T().Context(), settings)
	s.Require().NoError(err)
}

func (s *MigrationSuite) TearDownSuite() {
	if s.db != nil {
		s.db.Close()
	}

	if s.postgres != nil {
		ctx, cancel := context.WithTimeout(context.WithoutCancel(s.T().Context()), stopTimeout)
		defer cancel()

		s.Require().NoError(s.postgres.Terminate(ctx))
	}
}

func (s *MigrationSuite) TestMigrateAppliesRollsBackAndReapplies() {
	s.migrate()
	s.Require().True(s.tableExists("board"))

	_, err := s.db.Exec(
		s.T().Context(),
		`INSERT INTO account (id, issuer, subject, display_name, email, created_at, updated_at)
		VALUES ($1, 'https://issuer.test', 'kept', 'Kept', 'kept@example.test', NOW(), NOW())`,
		uuid.NewV7(),
	)
	s.Require().NoError(err)

	s.migrate()
	s.Require().Equal(1, s.accounts(), "reapplying migrations changed stored data")

	s.migrate("--down")
	s.Require().False(s.tableExists("board"))

	s.migrate()
	s.Require().True(s.tableExists("board"))
}

func (s *MigrationSuite) TestDatabaseReturnsInstantsInUTC() {
	var instant time.Time

	s.Require().NoError(s.db.QueryRow(s.T().Context(), "SELECT NOW()").Scan(&instant))
	s.Require().Equal(time.UTC, instant.Location())
}

func (s *MigrationSuite) migrate(flags ...string) {
	s.Require().NoError(migrate.New().Run(s.T().Context(), append([]string{"migrate"}, flags...)))
}

func (s *MigrationSuite) tableExists(name string) bool {
	var exists bool

	s.Require().NoError(s.db.QueryRow(s.T().Context(), `SELECT TO_REGCLASS($1) IS NOT NULL`, name).Scan(&exists))

	return exists
}

func (s *MigrationSuite) accounts() int {
	var count int

	s.Require().NoError(s.db.QueryRow(s.T().Context(), `SELECT COUNT(*) FROM account`).Scan(&count))

	return count
}
