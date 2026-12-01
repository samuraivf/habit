-- +goose Up
CREATE TABLE account (
    id           UUID        PRIMARY KEY,
    issuer       TEXT        NOT NULL,
    subject      TEXT        NOT NULL,
    display_name TEXT        NOT NULL,
    email        TEXT        NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL,
    updated_at   TIMESTAMPTZ NOT NULL,
    UNIQUE (issuer, subject)
);

CREATE TABLE workspace (
    id         UUID        PRIMARY KEY,
    account_id UUID        NOT NULL UNIQUE REFERENCES account (id) ON DELETE CASCADE,
    timezone   TEXT        NOT NULL,
    week_start SMALLINT    NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE session (
    token_hash   BYTEA       PRIMARY KEY,
    workspace_id UUID        NOT NULL REFERENCES workspace (id) ON DELETE CASCADE,
    csrf_token   TEXT        NOT NULL,
    expires_at   TIMESTAMPTZ NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL,
    updated_at   TIMESTAMPTZ NOT NULL
);

CREATE INDEX session_expires_at_idx ON session (expires_at);
CREATE INDEX session_workspace_id_idx ON session (workspace_id);

CREATE TABLE board (
    id            UUID        PRIMARY KEY,
    workspace_id  UUID        NOT NULL REFERENCES workspace (id) ON DELETE CASCADE,
    name          TEXT        NOT NULL,
    unit          TEXT        NOT NULL,
    unit_singular TEXT        NOT NULL,
    click_amount  BIGINT      NOT NULL,
    color         TEXT        NOT NULL,
    version       BIGINT      NOT NULL,
    archived_at   TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL,
    updated_at    TIMESTAMPTZ NOT NULL,
    UNIQUE (workspace_id, id)
);

CREATE TABLE entry (
    id            UUID        PRIMARY KEY,
    workspace_id  UUID        NOT NULL REFERENCES workspace (id) ON DELETE CASCADE,
    board_id      UUID        NOT NULL,
    amount        BIGINT      NOT NULL,
    activity_date DATE        NOT NULL,
    version       BIGINT      NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL,
    updated_at    TIMESTAMPTZ NOT NULL,
    FOREIGN KEY (workspace_id, board_id) REFERENCES board (workspace_id, id) ON DELETE NO ACTION
);

CREATE INDEX entry_workspace_id_board_id_activity_date_id_idx ON entry (workspace_id, board_id, activity_date, id);

CREATE TABLE target (
    workspace_id UUID        NOT NULL REFERENCES workspace (id) ON DELETE CASCADE,
    board_id     UUID        NOT NULL,
    starts_on    DATE        NOT NULL,
    period       TEXT,
    amount       BIGINT,
    created_at   TIMESTAMPTZ NOT NULL,
    updated_at   TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (workspace_id, board_id, starts_on),
    FOREIGN KEY (workspace_id, board_id) REFERENCES board (workspace_id, id) ON DELETE NO ACTION,
    CHECK ((period IS NULL) = (amount IS NULL))
);

CREATE TABLE operation_receipt (
    workspace_id UUID        NOT NULL REFERENCES workspace (id) ON DELETE CASCADE,
    method       TEXT        NOT NULL,
    request_id   UUID        NOT NULL,
    payload_hash BYTEA       NOT NULL,
    result       JSONB       NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL,
    updated_at   TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (workspace_id, method, request_id)
);

-- +goose Down
DROP TABLE operation_receipt;
DROP TABLE target;
DROP TABLE entry;
DROP TABLE board;
DROP TABLE session;
DROP TABLE workspace;
DROP TABLE account;
