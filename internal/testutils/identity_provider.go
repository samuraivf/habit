package testutils

import (
	"context"
	"fmt"

	"github.com/testcontainers/testcontainers-go"
	"github.com/testcontainers/testcontainers-go/wait"
)

const (
	identityProviderImage = "ghcr.io/navikt/mock-oauth2-server:6.1.4"
	identityProviderPath  = "/default"
)

type IdentityProvider struct {
	Issuer    string
	container testcontainers.Container
}

func StartIdentityProvider(ctx context.Context) (*IdentityProvider, error) {
	container, err := testcontainers.Run(ctx, identityProviderImage,
		testcontainers.WithExposedPorts("8080/tcp"),
		testcontainers.WithEnv(map[string]string{"JSON_CONFIG": `{"interactiveLogin":true}`}),
		testcontainers.WithWaitStrategy(
			wait.ForHTTP(identityProviderPath+"/.well-known/openid-configuration").WithPort("8080/tcp"),
		),
	)
	if err != nil {
		return nil, fmt.Errorf("start identity provider: %w", err)
	}

	endpoint, err := container.PortEndpoint(ctx, "8080/tcp", "http")
	if err != nil {
		return nil, fmt.Errorf("read identity provider endpoint: %w", err)
	}

	return &IdentityProvider{Issuer: endpoint + identityProviderPath, container: container}, nil
}

func (p *IdentityProvider) Terminate(ctx context.Context) error {
	if err := p.container.Terminate(ctx); err != nil {
		return fmt.Errorf("terminate identity provider container: %w", err)
	}

	return nil
}
