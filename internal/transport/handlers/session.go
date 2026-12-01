package handlers

import (
	"context"

	habitv1 "github.com/samuraivf/habit/internal/gen/habit/v1"
	"github.com/samuraivf/habit/internal/services/workspaces"
	"github.com/samuraivf/habit/internal/transport/converters"
	"github.com/samuraivf/habit/internal/transport/middleware"
)

type Session struct {
	workspaces *workspaces.Service
}

func NewSession(service *workspaces.Service) *Session {
	return &Session{workspaces: service}
}

func (h *Session) GetSession(
	ctx context.Context,
	_ *habitv1.GetSessionRequest,
) (*habitv1.GetSessionResponse, error) {
	return &habitv1.GetSessionResponse{Session: converters.SessionMessage(middleware.CurrentUser(ctx))}, nil
}

func (h *Session) UpdateWorkspace(
	ctx context.Context,
	req *habitv1.UpdateWorkspaceRequest,
) (*habitv1.UpdateWorkspaceResponse, error) {
	change, err := converters.WorkspaceChange(middleware.CurrentWorkspace(ctx), req)
	if err != nil {
		return nil, err
	}

	workspace, err := h.workspaces.UpdateWorkspace(ctx, change)
	if err != nil {
		return nil, err
	}

	return &habitv1.UpdateWorkspaceResponse{Workspace: converters.WorkspaceMessage(workspace)}, nil
}
