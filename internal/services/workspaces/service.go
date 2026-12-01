package workspaces

import (
	"context"
	"fmt"
	"time"

	"go.uber.org/fx"

	"github.com/samuraivf/habit/internal/database/repository"
	"github.com/samuraivf/habit/internal/domain/account"
)

var Module = fx.Module(
	"workspaces",
	fx.Provide(newService),
)

type Service struct {
	repository *repository.Repository
}

func newService(repository *repository.Repository) *Service {
	return &Service{repository: repository}
}

func (s *Service) UpdateWorkspace(ctx context.Context, change account.WorkspaceChange) (account.Workspace, error) {
	workspace, err := s.repository.UpdateWorkspace(ctx, change, time.Now())
	if err != nil {
		return account.Workspace{}, fmt.Errorf("update workspace: %w", err)
	}

	return workspace, nil
}
