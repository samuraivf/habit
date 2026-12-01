# Habit

Habit is an all-in-one personal productivity workspace: tracking activities, planning free time,
keeping important obligations visible and writing short notes, with an AI assistant that can add
and pick up work. It replaces a scattered set of activity trackers, calendars, reminder apps and
note apps with one place that is quick to use every day, so free time goes to planned activity
instead of endless scrolling.

The core loop is simple: open the workspace, see what is planned and what is due, do something,
and record it with one click. Visible progress over weeks and months is what makes the record
worth keeping. Anything that comes up along the way is captured in seconds, by hand or by asking
the assistant, and comes back as a reminder at the right time.

Habit runs in the browser on desktop, iPhone and iPad. Each person signs in with an existing
account and gets a private workspace.

## Principles

- **Low friction.** Recording today's standard amount on a board takes one action and no typing.
  There is no timer and no journal to fill in.
- **Activity-agnostic.** Boards, units, amounts and targets are configured by the user. Gym or
  study are examples, not built-in categories.
- **Trustworthy history.** Activity can be corrected and backdated. Configuration changes never
  silently rewrite recorded amounts or the targets of completed periods. Planned, recorded,
  acknowledged and completed are always distinct states.
- **Private data.** A workspace belongs to one person. Every read, write, link, summary and
  notification is scoped to the signed-in user's workspace.
- **Honest saving.** A change is shown as saved only after the server confirms it. Failed,
  pending and conflicting saves stay visible, and entered content is never silently discarded.
  A save that finishes too fast to notice shows only its result, with no saving state. A form
  edited while it saves stays open with the new values and says that the earlier values were
  saved; submitting again during the save saves the latest values. A removal asked for while a
  change saves still runs when that change fails. A form that creates something
  never creates a second item on its own: it says what was created and waits for another submit.
- **Progress, not pressure.** History and totals are the motivation. There are no points, streak
  penalties or reward shops, and lower totals are not labelled as personal decline.

## Workspace

Each workspace has a timezone and a week start (Monday, Sunday or Saturday), Monday by default.
The timezone comes from the browser at the first sign-in, or UTC when the browser reports none the
server knows. Timezones use their current IANA names, such as Europe/Kyiv, and an older alias the
browser reports, such as Europe/Kiev, is stored under its current name. All calendar
periods (day, week, month, year) use them. Changing the timezone affects planning from then on and
never moves recorded activity dates.

## Boards and entries

A board tracks one activity. It has a name, a unit (such as hours), a click amount (such as 1 hour)
and a color from a named palette: teal, blue, violet, rose, amber or green. Every amount on screen
uses the form that matches it: 1 hour, 0.5 hours, 3 hours.

- A name has up to 60 characters: letters and digits in any script with their accents, single
  spaces between words and the marks - ' & . , ( ) +, starting with a letter or digit. Extra spaces
  are removed as the name is saved.
- A unit is picked from a list of common units or typed as one word of up to 16 letters. Each unit
  sets how precise an amount can be and how much one day can hold: pages are whole numbers, hours
  allow 2 decimals and at most 24 a day.

- Clicking a board's tracking control adds one entry of the click amount to today. A day can hold
  many entries. Every click counts, also while an earlier one is still saving.
- An entry's amount can be corrected and an entry can be removed. An entry stays on the day it was
  recorded for; a wrong day is fixed by removing the entry and recording on the right day. Each
  entry keeps the time it was recorded, so a day's entries can be told apart. Removing an entry
  that another tab or device already removed counts as done.
- Activity for a past day in the grid is recorded from that day's dialog. Future dates are
  rejected; future intentions belong in the planner.
- An amount is positive and keeps to its unit's precision and daily maximum, for the click amount,
  a correction and a day's total alike. The server enforces a wider limit for every unit: below one
  billion with at most three decimals.
- Changing the click amount affects new entries only. Existing entries keep their amounts.
- A different unit means a different board. A board with history is archived rather than deleted.
  An archived board keeps its history, accepts no new entries and can be restored. Until it is
  restored, its name, click amount, color, target and entries cannot be changed.
- Retrying a recording or a board creation within 24 hours never adds a second copy. A retry
  returns the entry or board as it is now, and reports an entry removed since then as not found.
  The next new recording or board in the workspace deletes the records of older requests.

## Progress

Each board shows a day grid of 53 weeks, the current week and the 52 before it, one column per
week starting on the workspace week start. Empty days are neutral, and stronger color means more
activity on that day. The scale is relative to the busiest day in the grid, with five levels above
none: a day with a fifth of the busiest day's total or less gets the first level, and the busiest
day gets the fifth. Days after today are shown but cannot be selected. Selecting a day opens a
dialog with its exact total and entries. On narrow screens the grid scrolls horizontally and opens
on the newest days. Grid columns and weekly totals follow the workspace week start.

Each board shows totals for the current week, month or year, compared with the whole previous
period of the same kind. The selection starts at the target's period, or the week when the board
has no target or a daily one. Target progress always shows the target's own period, whatever
period is selected for totals. Totals always carry their unit; sessions and hours are never added
together.

## Targets

A board has no target or exactly one: a positive amount per calendar day, week, month or year.
Periods are calendar periods, not rolling windows; a year runs from January 1 to December 31.

- Progress shows the actual total, including anything beyond the target.
- A board's first target applies to the current period by default. A changed target takes effect
  from the next period, and applying it to the current period is an explicit choice: the change,
  including removal, then starts on the later of the two start days of the current periods of the
  old and the new target. A period that began before that day keeps its old target: a switch from
  weekly to monthly keeps the weekly target for a week that began in the previous month, and a
  switch from monthly to weekly in mid-month keeps the monthly target for the current month.
  Completed periods keep the target they had.
- Corrections and backdated entries are measured against the target of the period they belong to.
- A board without a target shows the same grid and totals, with no "unmet" label.

## Screens

The first release covers sign-in, boards, entries, targets and settings. The planner, tasks,
reminders, notes and the AI assistant described below come later.

- **Sign-in.** One action: sign in with Google. After a session expires, Habit offers to sign in
  again in a new window and keeps the unsaved change on screen.
- **Activities.** The active boards. Each board shows today's total with a one-click record action
  for today, period totals, target progress and the day grid. Selecting any day in the grid shows
  its entries for correction or removal and records more for that day. The target is set and
  changed on the board itself; the board's menu renames it, changes its color and archives it.
- **Archive.** Archived boards with their history, read-only, each with a restore action.
- **Settings.** The account, sign-out, the workspace timezone and week start, and the appearance:
  light, dark or the system setting, remembered per device. A settings change saves as soon as it
  is chosen; a failed save shows the saved value again with a retry.

On desktop a sidebar holds the navigation; on phones a bottom tab bar does. The header says when
the browser is offline and when a change takes noticeable time to save; a settings change shows
its own status instead. A failed save is shown next to the change it belongs to, in its card or
dialog. A recording shows a confirmation for 4 seconds, or a failure with a retry, at the bottom
of the screen.

Forms state each field's rule up front, keep their submit action disabled until the required
fields have values, check a field when the user leaves it and show each problem under its field
in Habit's own style. An amount accepts a comma as a thousands separator ("1,500") or as a decimal
mark ("1,5"). Dates read as "Fri 20 Nov" in compact places and "Friday, 20 November" in headings,
with the year added when it is not the current one.

## Later screens

The design also covers screens that come with the planner, tasks, notes and assistant:

- **Today.** The day's planned blocks, due tasks and boards in one view.
- **Phone navigation.** Five tabs, with the less used sections under More.
- **Block states.** Planned, in progress, completed, missed and skipped, each with its own style.
- **History.** A change log for each task and block, including the assistant's actions.
- **Delegated tasks.** Tasks handed to the assistant, with their claim, result and hand-back.
- **Notes.** Notes attached to tasks and blocks, shown inline.
- **Planner views.** Day, week and month views of blocks.
- **Analytics.** Completed, missed and skipped blocks with skip reasons.
- **Board settings.** Renaming a board and changing its click amount.
- **Settings.** Notification devices and assistant connections.

Every screen works from a 320 px wide phone to a 1920 px wide desktop without horizontal page
scrolling; only the day grid scrolls on its own.

## Planner

The planner shows activity blocks for today and upcoming days. It structures free time; it is not
a replacement for an external calendar.

- A block is one-off or recurring: daily, on selected weekdays, on a date each month, or on a date
  each year, with an optional end date.
- Editing a recurring block applies to this occurrence or to this and future occurrences. Past
  occurrences never change.
- A block can stand alone or link to a board. Completing a linked block shows the board's click
  amount, then records exactly one entry of that amount. Block duration does not decide the amount.
  Repeating the completion adds nothing.
- Reversing a completion removes only the entry it created.
- Logging directly on a board never completes a block. Habit offers the incomplete or missed
  same-board blocks from that date, and the user chooses whether to connect the entry to one.
  Connecting creates no extra entry. Reversing a connected completion keeps the manual entry.
- A block linked to an archived board cannot record into it. The user restores the board or
  completes the block without recording.
- An unfinished block becomes missed when its end passes. It can still be completed, moved or
  skipped. A skip records a short reason and optional text, records no activity and leaves the
  target unchanged.
- Overlapping blocks are allowed. A block crossing midnight records its activity on the end date
  unless the user picks another date.
- Analytics show completed, missed and skipped blocks with skip reasons, separately from recorded
  activity.

## Tasks and reminders

A task is an obligation, such as paying a bill or buying groceries. It can be one-off or recurring
with the same patterns as planner blocks, and has an optional due date and an optional reminder.

- An unfinished task past its due date stays overdue until it is completed or rescheduled.
- Completing a recurring task late keeps the original schedule for the next occurrence and does not
  complete other overdue occurrences.
- A reminder sends one notification per occurrence to the devices the user enabled, including when
  Habit is closed. Notifications are opt-in per task.
- Snoozing moves only the next alert. Rescheduling changes the occurrence's due date and offers to
  move its alert. Completing or rescheduling cancels alerts that no longer apply.
- Acknowledging a reminder leaves the task unfinished, unless that reminder is set to complete the
  task on acknowledgment. A delivered or dismissed notification is not an acknowledgment.
- When notifications are unsupported or not permitted on a device, Habit says so, and the task
  stays visible in the workspace. There is no email or SMS fallback.

## Notes

Notes are short Markdown documents with headings, lists, links and checklists whose items can be
ticked.

- A note can stand alone or be attached to planner blocks and tasks.
- Ticking every checklist item does not complete the task the note is attached to.
- Detaching a note keeps it as a standalone note. Deleting an item offers to keep its notes.

## AI assistant

The user connects an AI assistant, such as Claude, to the workspace through an MCP server. The
assistant captures work the user describes in conversation and picks up work the user hands to
it. For example: "Remind me on Saturday at 11:00 to buy new sneakers; note that I need Gore-Tex
sneakers for autumn, winter and early spring" becomes a task due Saturday with an 11:00 reminder
and that note attached.

- The assistant creates tasks, recurring tasks, reminders, notes and planner blocks with the same
  rules as the user, for example "plan 2 hours of study on Sunday afternoon". Its items appear
  right away, without an approval step, and are labeled with the assistant that created them.
- The assistant reads tasks, notes and planner blocks, so it can find existing items, avoid
  duplicates and plan around what is already scheduled.
- The user marks a task as delegable. The assistant changes or completes only delegable tasks and
  its own items, and it never completes a planner block. It claims a delegable task, writes its
  result into the task's note, and then completes it or hands it back with an explanation. The
  user can reopen a task the assistant completed.
- The assistant never records board activity, deletes anything or changes settings.
- Each connection is authorized by the user through OAuth, works only inside that user's
  workspace, and can be revoked in Settings. Every assistant action appears in the item's history.

## Dates and recurrence

- Recurrence uses the workspace timezone recorded on the series and keeps local wall-clock time
  across daylight-saving changes. A time that does not exist moves forward by the gap; an ambiguous
  time uses its first occurrence.
- A monthly date that does not exist in a month, such as the 31st, falls on that month's last day.
  February 29 falls on February 28 in non-leap years.

## Accounts and sync

People sign in with an existing account through OpenID Connect; Google is the default provider.
The first sign-in creates the user's workspace. There is no owner allowlist, and workspaces are
never shared.

Saved changes are available on all of the user's devices. Habit needs a connection to save.
Concurrent edits from two devices either both survive or the conflict is shown to the user; data
is never silently lost. Workspace settings are the exception: when two devices change the same
setting, the later change wins. When a session expires, the failed change stays on screen so it can be
saved again after signing in.
