---
name: ui-ux
description: How to design, build and verify web UI that is easy to understand and has no friction, from the user's task to the finished screen. Use when adding or changing anything users see under web/src, including screens, components, forms, dialogs, copy, motion, and loading, empty and error states.
---

# UI and UX

A screen is done when a new user finishes the task on it without thinking about the interface.
Passing tests and matching the design is not enough; you prove it by using the screen yourself.

## Start from the user's task

- Before building, write the journey in 3-6 steps: who arrives, what they want, what they do most
  often and what they see after each step. Design for that journey, not for the data model.
- The most frequent action is the most visible control and takes one step. Rare actions (rename,
  archive, delete) go one level deeper, in a menu or a dialog.
- Each screen has one primary action. If two things compete for attention, one of them is wrong.
- Remove a control, field or line of text unless the user needs it for the task. A screen with
  less on it is easier to read.

## Structure and look

- Group by meaning: things that belong together sit together and look related; separate groups
  with space before lines or boxes. Align to a grid so the eye follows one edge.
- Show hierarchy with size, weight and color from the design tokens: one heading level per
  section, values larger than their labels, secondary text in the muted color.
- Take colors, type, radii, spacing and shadows only from the design tokens and the shared
  components. A one-off value is a defect even when it looks right on your screen.
- Every interactive element looks interactive and reacts to hover, press and keyboard focus.
  Motion explains a change (something opens, moves or appears), eases out over 150-250 ms and
  stops under `prefers-reduced-motion`.
- A change that restyles the whole screen (theme, density, language) lands in one frame for every
  element, or as one crossfade of the whole screen. Never let parts show the old state while
  others show the new.
- The layout holds at 320 px and at 1920 px, in light and dark: no horizontal scroll, no
  truncated values, no stretched lines of text.

## Behavior

- One action has one way in, and it works the same for every item. Two entry points that cover
  different cases make the user learn both.
- Change a value where it is shown. A value on a card is edited from that card, next to it.
- Prevent errors before reporting them: offer a list instead of free text when the answers are
  known, bound every number, drop characters a field can never accept, and pick defaults that are
  right for most users.
- Show the rule before the error: the field hint says what is accepted. Validate a field when the
  user leaves it and on submit, then on each change until it is valid. Show the error under the
  field and move focus to the first invalid field.
- Keep a form's submit button disabled until every required field has a value, and enable it as
  soon as they all do. A value that breaks a rule is still reported under its field.
- Show the state of every change: pending, failed with what was not saved and "Try again", done.
  Keep the user's input on failure. Say nothing when nothing is happening; a status that is always
  on teaches the user to ignore it.
- A control shows the user's choice at once and stays usable while it saves. Prevent duplicate
  requests in the data layer, not by disabling the control. Disable a control only for a reason
  that lasts, such as an empty required field. An edit made while the save runs is kept, and the
  last submitted values are the ones saved. A create form says what it created before it creates
  another item.
- Show a pending state only once a wait is noticeable (about 300 ms), and then keep it long enough
  to read (about 500 ms). A fast save shows only its result, so the screen changes once.
- Data the user has already seen shows again at once, with no spinner, skeleton or layout shift.
  A first load shows a skeleton of the real layout only when it takes long enough to notice.
- Every empty state says what will appear there and offers the action that fills it.

## Words

- Write copy by the `writing` skill. Name the object and the result: "Add 1 hour to Study today",
  not "Submit" or "+".
- One thing keeps one name everywhere: in the menu, the dialog title, the button and the docs.
- A placeholder shows one example of the expected value, never a list of options or the label.

## Accessibility

- Use the element that matches the role (`button`, `a`, a labelled field); when a custom control
  is needed, give it the full ARIA pattern (`combobox`, `radiogroup`, `dialog`).
- Every control has an accessible name that says what it does and to what. Icon-only buttons
  always have one.
- Everything works with the keyboard alone, in visual order, with a visible focus ring.
- Targets are at least 24 px, and 44 px for the main controls on phones. Text meets WCAG AA
  contrast in both themes.

## Building it

- Use the shared components (`web/src/components`) and the shadcn primitives under them. Never a
  native `select`, `dialog`, date or number input, or browser validation popups; they ignore the
  design. oxlint enforces this.
- Keep components thin: rules, limits and labels live in feature `utils` and `schemas` with unit
  tests; components wire them to the screen.
- Put every limit in one place and use it for the hint, the input filter, the schema and the
  error, so they never disagree.
- Test what the user sees: integration tests find elements by role and name and assert visible
  results; e2e tests cover each journey against the real server.

## Design source

The design is the Habit design artifact (https://claude.ai/artifact/S3qL6o4Jr9z1jVXxDjdXHY), and
`web/src/styles.css` holds its tokens. Read the artboard for the screen you change before writing
code. `docs/overview.md` wins over the design. Depart from the design when using the screen shows
friction the design causes, and name the departure and the reason in the report.

## Verify

Follow [verification.md](references/verification.md) before handing off. It is not optional: the
user is not the QA loop. [examples.md](references/examples.md) shows common defects next to their
fixes.
