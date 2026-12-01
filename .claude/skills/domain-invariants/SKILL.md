---
name: domain-invariants
description: Habit's rules for recording activity, corrections, targets, recurrence, reminders and client cache updates, with the test cases and QA journeys each one needs. Use when changing, reviewing or testing boards, entries, targets, planner blocks, tasks, reminders or notifications.
---

# Domain invariants

The product rules are in `docs/overview.md`. These are the rules behind them that code and tests
must keep.

## Recording and completion

- One intentional click is one entry. A retry of that click must not add another entry; a second
  click must. The client generates the `request_id` at the click and keeps it across retries; the
  server deduplicates it per workspace and payload.
- Completing a planner block and creating its entry happen in one transaction. A unique index in
  PostgreSQL enforces one entry per completion, not a read before the write.
- Undoing a completion removes the entry it generated but keeps an entry that was recorded by hand
  and attached later.
- A correction recalculates totals and never rewrites the board's click amount into old entries.

Test cases: 2 concurrent completions; a retry after a lost response; a failure between the 2
writes; 2 real clicks; undo after attaching a manual entry; completing against an archived board;
another workspace's identifiers.

## Targets and amounts

- Amounts are exact: decimal strings in the API, `int64` thousandths in transport and `BIGINT`
  thousandths in PostgreSQL, `amount.Amount` in services. No floating point anywhere.
- Keep the unit label and the target definition that was in effect for each period. Changing a
  target does not change how completed periods are judged.
- An entry date is a calendar day in the workspace timezone, not an instant.

Test cases: 0.1 + 0.2; a backdated correction across a period boundary; no target; an amount above
the target; the same calendar day in 2 timezones.

## Recurrence and background work

- A service reads `time.Now()` once per operation and passes it down as a value. Rules and
  recurrence take `now` as a parameter, so unit tests pick any date, such as February 29 or a
  daylight-saving day. Integration tests assert time windows instead of freezing time.
- Recurrence expansion lives in one backend place and follows the month-end, leap-year and
  daylight-saving rules in `docs/overview.md`.
- A restarted worker finds due work again from the database.
- A claimed job may be stale by send time. Recheck cancellation, version and the recipient's
  workspace before delivery. Delivery can succeed without the commit; test the retry and
  deduplication policy, not exactly-once display.

Test cases: complete or snooze while a job is claimed; a worker restart; an expired push
subscription; a transient delivery failure; the same alert for devices of 2 users; jobs from an
older version of the plan.

## Client updates

- After recording or correcting activity, refresh the day's entries, the grid, the period totals
  and target progress.
- After completing a block, also refresh the planner. After completing a task, refresh overdue
  lists and reminders.

Acceptance example: add one gym session, the card increments, the board shows one entry, a reload
keeps it, and a second signed-in browser sees it after refresh. A failed save never leaves an
apparent success.

## QA journeys

Read [qa-journeys.md](references/qa-journeys.md) when choosing system test cases.
