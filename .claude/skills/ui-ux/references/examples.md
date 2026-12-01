# Examples

Each pair shows a defect and its fix. The fix generalizes; apply the same idea elsewhere.

## Known answers get a list, not free text

Bad: a "Unit" text field with the placeholder "hours, pages, km", plus a second field for the
singular form. Users type "Hours ", "hrs" and "h" for the same thing and must spell the singular.

Good: a searchable list of common units, each with its own precision and limits, and "Use
“laps”" for a unit that is not listed. The singular form comes with the unit.

## Every number has bounds the user sees first

Bad: an amount field that accepts `999999999.999` and says "Up to 3 decimals" only after submit.

Good: the hint says "Up to 24, 2 decimals" before typing, the field drops a third decimal as it is
typed, and the schema rejects 25 with "Use at most 24 hours.". The hint, the filter and the schema
read the same limit.

## Validate when the user leaves the field

Bad: errors appear only after "Create", all at once, or on the first keystroke of a field the
user has not finished.

Good: a field is checked when the user leaves it; once it shows an error, it clears as soon as the
value is valid. Submit stays disabled until the required fields have values, and then focuses the
first invalid field.

## Whole-screen changes land at once

Bad: choosing the dark theme turns the page dark while buttons and fields fade to their new colors
at their own hover speed. For a moment the screen mixes both themes.

Good: element transitions are paused for the swap and the whole screen crossfades over 200 ms, or
switches at once under reduced motion. A test records each frame and expects no element to fade.

## Typed input is read the way it is typed

Bad: the amount field turns "10," into "10." on the comma key, so typing "10,000" saves 10.

Good: the field keeps the comma while the user types and reads "10,000" as ten thousand and "1,5"
as one and a half when the value is checked. Test input key by key, as the user types it.

## One way in for one action

Bad: today's entries open from a link above the grid, other days only from the grid. The user
learns 2 paths and wonders whether they differ.

Good: every day, today included, opens from its grid cell. The link is removed.

## Change a value where it is shown

Bad: the target progress sits on the card, but changing the target lives in the board's "..."
menu.

Good: the target section on the card has its own "Set target" or pencil button. The menu keeps
actions on the whole board.

## Status speaks only when something happens

Bad: "All changes saved" permanently in the header.

Good: the header says "Saving..." while a save runs and "Offline" when the network is gone, and
is empty otherwise. A failure shows next to the change it belongs to.

## A fast save changes the screen once

Bad: choosing "Sunday" as the first day of the week greys out the whole group and shows
"Saving..." for the 15 ms the request takes. The user sees a flicker on every click.

Good: "Sunday" is checked at once and the group stays as it is. "Saving..." appears only if the
request is still running after 300 ms. A test delays the fake server by 60 ms, records each frame
and expects the checked option to be the only change.

## Icon buttons say exactly what they do

Bad: a button labelled "+ +1 hour" that opens a menu of dates.

Good: one plus icon with the accessible name "Add 1 hour to Study today". It records for today;
other days are recorded from their day.

## Seen data shows without a flash

Bad: switching from Activities to Archive and back shows a skeleton each time.

Good: both lists are cached; the second loads in the background after the first, so switching is
instant.

## Feedback has motion

Bad: a card or cell changes color instantly on hover, or not at all.

Good: hover raises the card's shadow and press darkens the cell over about 200 ms, with no motion
under `prefers-reduced-motion`.
