LINT := go run github.com/golangci/golangci-lint/v2/cmd/golangci-lint@v2.15.0
SQLC := go run github.com/sqlc-dev/sqlc/cmd/sqlc@v1.31.1
BUF := go run github.com/bufbuild/buf/cmd/buf@v1.75.0
VULN := go run golang.org/x/vuln/cmd/govulncheck@v1.9.0

ENV := set -a; . ./.env; set +a;

E2E := docker compose -f e2e/compose.yaml
COVERED_PACKAGES = $(shell go list ./... | grep -vE '/internal/gen/|/internal/database/storage$$|/internal/testutils$$|/tests/' | paste -sd, -)

export TESTCONTAINERS_RYUK_CONTAINER_PRIVILEGED := true

.PHONY: db migrate-up migrate-down run build generate fmt lint check-generated test test-go test-web e2e security pre-commit

db:
	docker compose up -d
	timeout 60 sh -c 'until docker compose exec -T postgres pg_isready -q; do sleep 1; done'

migrate-up:
	$(ENV) go run ./cmd migrate

migrate-down:
	$(ENV) go run ./cmd migrate --down

run:
	$(ENV) go run ./cmd serve

build:
	pnpm --dir web build
	go build -o build/habit ./cmd

generate:
	$(SQLC) generate
	$(BUF) format -w
	$(BUF) generate

fmt:
	$(LINT) fmt
	pnpm --dir web fmt
	pnpm --dir e2e fmt

lint: check-generated
	$(LINT) run ./...
	pnpm --dir web lint
	pnpm --dir e2e lint

check-generated:
	$(SQLC) diff
	@if grep -rl 'pgx/v5/pgtype' internal/database/storage; then \
		echo 'generated queries use pgtype types: use a mapped column type or add an override in sqlc.yaml'; \
		exit 1; \
	fi
	$(BUF) lint
	$(BUF) format --diff --exit-code
	@set -e; dir=$$(mktemp -d); trap 'rm -rf "$$dir"' EXIT; \
		$(BUF) generate --output "$$dir"; \
		diff -r internal/gen "$$dir/internal/gen"; \
		diff -r web/src/gen "$$dir/web/src/gen"

test: test-go test-web

test-go:
	mkdir -p build
	go test -race -shuffle=on -coverpkg=$(COVERED_PACKAGES) -coverprofile=build/go-coverage.out ./...
	go tool cover -func=build/go-coverage.out | tail -1 | awk '{ print; if ($$NF + 0 < 80) { print "Go coverage is below 80%"; exit 1 } }'

test-web:
	pnpm --dir web test

e2e:
	@set -e; trap '$(E2E) down' EXIT; \
		$(E2E) up -d --build --force-recreate; \
		for attempt in $$(seq 120); do \
			if curl -sf -o /dev/null http://127.0.0.1:8087/readyz && curl -s -o /dev/null http://127.0.0.1:3000/; then break; fi; \
			if [ "$$attempt" = 120 ]; then echo 'the e2e stack did not become ready within 120 s'; exit 1; fi; \
			sleep 1; \
		done; \
		E2E_BROWSER_SERVER=ws://127.0.0.1:3000/ pnpm --dir e2e test

security:
	$(VULN) ./...
	pnpm --dir web security

pre-commit:
	$(MAKE) generate
	$(MAKE) fmt
	$(MAKE) lint
	$(MAKE) test
