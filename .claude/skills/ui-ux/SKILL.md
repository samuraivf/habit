---
name: ui-ux
description: Habit's design source, components and verification steps, on top of the general `skills:ui` skill. Use with `skills:ui` when adding or changing anything users see under web/src, including screens, components, forms, dialogs, copy, motion, and loading, empty and error states.
---

# Habit UI

Follow the `skills:ui` skill and its references first. This skill adds what is specific to habit.

## Design source

The design is the Habit design artifact (https://claude.ai/artifact/S3qL6o4Jr9z1jVXxDjdXHY), and
`web/src/styles.css` holds its tokens. Read the artboard for the screen you change before writing
code. `docs/overview.md` wins over the design.

## Building it

- Use the shared components (`web/src/components`) and the shadcn primitives under them. Never a
  native `select`, `dialog`, date or number input, or browser validation popups: they ignore the
  design. oxlint enforces this.
- Rules, limits and labels live in the feature's `utils` and `schemas` with unit tests.
- Integration tests in `web/tests` find elements by role and name. e2e tests in `e2e/` cover each
  journey against the real server.
- A test of a save or a whole-screen change records frames with `recordFrames` from
  `web/tests/support/frames.ts`, delays the fake server by `fastSaveMs` (60 ms) and expects the
  intended change to be the only one.
- The Activities and Archive lists are both cached: the other list loads in the background after
  the first (`otherView` in `use-boards.ts`), so switching shows no skeleton.
- Hover raises a card's shadow and press darkens a cell over about 200 ms, with no motion under
  `prefers-reduced-motion`.
- The app has a light and a dark theme. Check both.

## Forms and saves

- Keep a form's submit button disabled until every required field has a value, and enable it as
  soon as they all do. A value that breaks a rule is still reported under its field.
- A control stays usable while it saves. An edit made while the save runs is kept, and the last
  submitted values are the ones saved.
- A create form says what it created before it creates another item.
- A failed save names what was not saved and offers "Try again".
- A unit comes from a list, with its own precision, limits and singular form ("hour", "hours").
  A hint states the limit and precision before typing, such as "Up to 24 hours, 2 decimals".

## Verify

Follow the `skills:ui` verification steps with these habit specifics:

- Checks: `make lint` and `make test-web`, then `make e2e` for journeys that cross the server.
- Start the app with `make db run` and `pnpm dev` in `web/`, or use the e2e stack.
- Data: an empty workspace first, then a workspace with several boards, long names, large amounts
  and months of history.
- Compare each screenshot with the artboard. Numbers show grouped thousands and no float noise
  (`0.30000000000000004`).
