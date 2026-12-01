# Habit

A personal workspace for tracking activities with progress grids, planning free time, keeping
obligations visible with reminders, and writing Markdown notes. Each user has a private workspace.

## Where things are

- `docs/overview.md`: what the application does and the rules it follows.
- `README.md`: setup, the `make` commands and where each kind of test lives.
- `web/src`: `app` composes the routes, `features/<name>` holds api, components, hooks, schemas,
  types, errors and utils of one feature, `lib` and `utils` hold shared code, and
  `components/ui` is shadcn output. Features do not import each other.
- `skills` plugin (`~/projects/skills`): the general Go, TypeScript, PostgreSQL, Protobuf,
  logging, metrics, writing and workflow skills, and the `reviewer` and `qa` agents.
- `.claude/skills/ui-ux`: how to design, build and verify web UI, with examples of good and bad.
- `.claude/skills/domain-invariants`: habit's rules for recording, targets, recurrence and
  reminders, with their test cases and QA journeys.

## Rules

- UI changes follow the `ui-ux` skill and the design artifact it names.
- Behavior changes follow `docs/overview.md` and update it when the behavior changes.
- Implementation, independent review and QA follow the `workflow` skill.
- Nothing is deployed. Change the init migration and the Protobuf contract in place instead of
  adding migrations or keeping old fields.
- Scope every read and write to the authenticated workspace. Never accept a workspace ID from the
  client.
- The mutation interceptor skips CSRF and origin checks for RPCs marked
  `idempotency_level = NO_SIDE_EFFECTS`, so mark only RPCs that write nothing.
- Run `make pre-commit` before handing off a change.
- Generated code is never edited by hand; change the source and run `make generate`.
- The repository is being reworked and much of the existing code predates its current standards.
  Do not treat existing code as a convention; justify each design choice on its own merits.
- Every change, including tests and tooling, must meet the quality bar immediately.
- Do not write comments unless the user explicitly requests them.
