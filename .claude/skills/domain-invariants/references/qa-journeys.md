# QA journeys

Pick the journeys the change affects.

| Journey | Outcomes to assert |
| --- | --- |
| Recording | One click adds one configured amount; 2 clicks add 2; a reload keeps the entries |
| Correction | Edit, backdate and undo update the grid and totals; unrelated history stays |
| Linked plan | Completing a block creates one entry; a retry adds none; undo keeps manually attached entries |
| Failed save | The error shows; the input stays; the optimistic state is reconciled |
| Concurrent editing | An older draft on another device does not overwrite newer saved data |
| Multi-user access | User B cannot read, change or link user A's records; after logout and login no A data shows |
| Recurrence | Editing one occurrence and editing future occurrences keep past outcomes and next due dates right |
| Reminder | Snooze moves the alert, not the due date; acknowledgment and completion follow the settings; the worker sends to the right user's devices |
| Notes | Markdown and checklists persist; checking a checklist item does not complete the parent task; unsafe HTML and links do not run |

A local identity provider fixture replaces Google and an observable push endpoint replaces the
push provider. Authentication middleware, sessions, the API, migrations and the database stay
real. Check access rules both in the UI and in backend tests: a hidden button does not prove
access is denied.

Playwright mobile viewports and WebKit check layout and engine behavior. iPhone notification
permission, background delivery and Focus need a check on a real device.
