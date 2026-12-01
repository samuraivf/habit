import { create } from '@bufbuild/protobuf';
import { Code } from '@connectrpc/connect';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import { Period, TargetSchema } from '@/gen/habit/v1/target_pb';

import { createFakeBackend, today } from '../support/fake-backend';
import { boardCard, recordButton } from '../support/locators';
import { renderApp } from '../support/render-app';

function weeklyTarget(amount: bigint) {
  return create(TargetSchema, { period: Period.WEEK, amount });
}

async function openTargetForm() {
  await boardCard()
    .getByRole('button', { name: /^(Set target|Change target for Study)$/u })
    .click();

  return page.getByRole('dialog', { name: 'Target for Study' });
}

async function fillTarget(
  dialog: ReturnType<typeof page.getByRole>,
  period: 'Day' | 'Week' | 'Month' | 'Year',
  amount: string,
) {
  await dialog
    .getByRole('radiogroup', { name: 'Target period' })
    .getByRole('radio', { name: period })
    .click();
  await dialog.getByLabelText('Amount').fill(amount);
}

function targetProgress(target: string) {
  return boardCard().getByRole('progressbar', { name: `Progress toward ${target}` });
}

function applyNow(dialog: ReturnType<typeof page.getByRole>) {
  return dialog.getByRole('checkbox', { name: /^Apply to the current \w+ too/u });
}

describe('targets', () => {
  it('shows progress toward the target of the current period', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard({ target: weeklyTarget(4000n) });

    backend.addEntry(board.id, today(), 3000n);
    await renderApp(backend);

    const progress = targetProgress('4 hours per week');

    await expect.element(progress).toHaveAttribute('value', '75');
    await expect.element(boardCard().getByText('3 hours this week · 75%')).toBeVisible();

    await recordButton().click();

    await expect.element(progress).toHaveAttribute('value', '100');
    await expect.element(boardCard().getByText('Target met · 4 hours this week')).toBeVisible();
  });

  it('offers a target on a board without one', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    await renderApp(backend);
    await boardCard().getByRole('button', { name: 'Set target' }).click();

    const dialog = page.getByRole('dialog', { name: 'Target for Study' });

    await expect.element(dialog).toHaveAccessibleDescription('No target yet');

    await fillTarget(dialog, 'Week', '5');
    await expect.element(dialog.getByText('hours per week')).toBeVisible();
    await expect.element(applyNow(dialog)).toBeChecked();
    await dialog.getByRole('button', { name: 'Save target' }).click();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(targetProgress('5 hours per week')).toHaveAttribute('value', '0');
    expect(backend.boardOf(board.id)?.target?.amount).toBe(5000n);
  });

  it('keeps the totals on the target period after the shown period is clicked again', async () => {
    const backend = createFakeBackend();

    backend.addBoard({ target: weeklyTarget(4000n) });
    await renderApp(backend);

    const totals = boardCard().getByRole('region', { name: 'Totals for Study' });

    await totals.getByRole('radio', { name: 'Week' }).click();

    const dialog = await openTargetForm();

    await fillTarget(dialog, 'Month', '20');
    await applyNow(dialog).click();
    await dialog.getByRole('button', { name: 'Save target' }).click();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(totals.getByRole('radio', { name: 'Month' })).toBeChecked();
  });

  it('labels the totals with the period they were counted for while another period loads', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    backend.addEntry(board.id, today(), 2000n);
    await renderApp(backend);

    const totals = boardCard().getByRole('region', { name: 'Totals for Study' });

    await expect.element(totals.getByText(/this week/u)).toMatchTextContent(/2 hours this week/u);

    const release = backend.hold('summarizePeriod');

    await totals.getByRole('radio', { name: 'Month' }).click();

    await expect.element(totals.getByRole('radio', { name: 'Month' })).toBeChecked();
    await expect.element(totals.getByText(/this week/u)).toMatchTextContent(/2 hours this week/u);
    expect(totals.getByText(/this month/u).elements()).toHaveLength(0);

    release();
    await expect.element(totals.getByText(/this month/u)).toMatchTextContent(/2 hours this month/u);
  });

  it('never shows the previous target period progress under a new target period', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard({ target: weeklyTarget(4000n) });

    backend.addEntry(board.id, today(), 3000n);
    await renderApp(backend);

    const target = boardCard().getByRole('region', { name: 'Target for Study' });

    await expect.element(target.getByText('3 hours this week · 75%')).toBeVisible();

    const release = backend.hold('summarizePeriod');
    const dialog = await openTargetForm();

    await fillTarget(dialog, 'Month', '6');
    await applyNow(dialog).click();
    await dialog.getByRole('button', { name: 'Save target' }).click();

    await expect.element(targetProgress('6 hours per month')).toHaveAttribute('value', '0');
    expect(target.getByText(/this (week|month)/u).elements()).toHaveLength(0);

    release();
    await expect.element(target.getByText('3 hours this month · 50%')).toBeVisible();
  });

  it('keeps the totals period apart from the target period', async () => {
    const backend = createFakeBackend();

    backend.addBoard();
    await renderApp(backend);

    const totals = boardCard().getByRole('region', { name: 'Totals for Study' });
    const year = totals.getByRole('radio', { name: 'Year' });

    await year.click();

    const dialog = await openTargetForm();

    await fillTarget(dialog, 'Month', '20');
    await dialog.getByRole('button', { name: 'Save target' }).click();

    await expect.element(targetProgress('20 hours per month')).toBeVisible();
    await expect.element(year).toBeChecked();
  });

  it('schedules a changed target for the next period by default', async () => {
    const backend = createFakeBackend();

    backend.addBoard({ target: weeklyTarget(4000n) });
    await renderApp(backend);

    const dialog = await openTargetForm();

    await expect.element(dialog).toHaveAccessibleDescription('Current: 4 hours per week');
    await expect.element(applyNow(dialog)).not.toBeChecked();

    await dialog.getByLabelText('Amount').fill('6');
    await dialog.getByRole('button', { name: 'Save target' }).click();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(targetProgress('4 hours per week')).toBeVisible();
    await expect.element(boardCard().getByText(/^From .+: 6 hours per week$/u)).toBeVisible();

    const reopened = await openTargetForm();

    await expect
      .element(reopened)
      .toHaveAccessibleDescription(/^Current: 4 hours per week · From .+: 6 hours per week$/u);
  });

  it('keeps Save target disabled until an amount is typed', async () => {
    const backend = createFakeBackend();

    backend.addBoard();
    await renderApp(backend);

    const dialog = await openTargetForm();

    await expect.element(dialog.getByRole('button', { name: 'Save target' })).toBeDisabled();
    await dialog.getByLabelText('Amount').fill('0');
    await dialog.getByRole('button', { name: 'Save target' }).click();

    await expect
      .element(dialog.getByLabelText('Amount'))
      .toHaveAccessibleErrorMessage('Use an amount above 0.');
    await expect.element(dialog.getByLabelText('Amount')).toHaveFocus();
    expect(backend.calls).not.toContain('setBoardTarget');
  });

  it('keeps the target draft when the board was archived elsewhere', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    await renderApp(backend);

    const dialog = await openTargetForm();

    await fillTarget(dialog, 'Week', '3');
    backend.archiveElsewhere(board.id);
    await dialog.getByRole('button', { name: 'Save target' }).click();

    await expect
      .element(dialog.getByRole('alert'))
      .toHaveTextContent(
        'This board was archived on another device. Restore it from the archive to change it.',
      );
    await expect.element(dialog.getByLabelText('Amount')).toHaveValue('3');
  });

  it('explains a target that changed on another device', async () => {
    const backend = createFakeBackend();

    backend.addBoard();
    backend.fail('setBoardTarget', Code.Aborted);
    await renderApp(backend);

    const dialog = await openTargetForm();

    await fillTarget(dialog, 'Day', '1');
    await dialog.getByRole('button', { name: 'Save target' }).click();

    await expect
      .element(dialog.getByRole('alert'))
      .toHaveTextContent(
        'This board was changed on another device. The latest values are loaded; save again to replace them.',
      );
  });

  it('sends one removal for repeated clicks while it saves and keeps the current period target', async () => {
    const backend = createFakeBackend();

    backend.addBoard({ target: weeklyTarget(4000n) });
    await renderApp(backend);

    const dialog = await openTargetForm();
    const release = backend.hold('setBoardTarget');

    await dialog.getByRole('button', { name: 'Remove target' }).click();

    await expect.element(dialog.getByRole('button', { name: 'Removing…' })).toBeEnabled();
    await expect.element(dialog.getByLabelText('Amount')).toBeEnabled();

    await dialog.getByRole('button', { name: 'Removing…' }).click();

    release();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(targetProgress('4 hours per week')).toBeVisible();
    await expect
      .element(boardCard().getByText(/^No target from \w{3} \d{1,2} \w{3}$/u))
      .toBeVisible();
    expect(backend.calls.filter((call) => call === 'setBoardTarget')).toHaveLength(1);
  });

  it('saves the chosen target after a failed removal', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard({ target: weeklyTarget(4000n) });

    await renderApp(backend);

    const dialog = await openTargetForm();

    backend.fail('setBoardTarget', Code.Unavailable);
    await dialog.getByRole('button', { name: 'Remove target' }).click();

    await expect
      .element(dialog.getByRole('alert'))
      .toHaveTextContent('The target change was not confirmed. Try again.');

    await dialog.getByLabelText('Amount').fill('6');
    await applyNow(dialog).click();
    await dialog.getByRole('button', { name: 'Save target' }).click();

    await expect.element(dialog).not.toBeInTheDocument();
    expect(backend.boardOf(board.id)?.target?.amount).toBe(6000n);
    expect(backend.boardOf(board.id)?.target?.period).toBe(Period.WEEK);
  });

  it('removes the target when Remove target is clicked while a change saves', async () => {
    const backend = createFakeBackend();

    backend.addBoard({ target: weeklyTarget(4000n) });
    await renderApp(backend);

    const dialog = await openTargetForm();
    const release = backend.hold('setBoardTarget');

    await dialog.getByLabelText('Amount').fill('6');
    await dialog.getByRole('button', { name: 'Save target' }).click();
    await dialog.getByRole('button', { name: 'Remove target' }).click();

    release();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect
      .element(boardCard().getByText(/^No target from \w{3} \d{1,2} \w{3}$/u))
      .toBeVisible();
    expect(backend.calls.filter((call) => call === 'setBoardTarget')).toHaveLength(2);
  });

  it('removes the target when Remove target was clicked while a failing change saved', async () => {
    const backend = createFakeBackend();

    backend.addBoard({ target: weeklyTarget(4000n) });
    await renderApp(backend);

    const dialog = await openTargetForm();
    const release = backend.hold('setBoardTarget');

    backend.fail('setBoardTarget', Code.Unavailable);
    await dialog.getByLabelText('Amount').fill('6');
    await dialog.getByRole('button', { name: /^(Save target|Saving…)$/u }).click();
    await dialog.getByRole('button', { name: 'Remove target' }).click();

    release();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect
      .element(boardCard().getByText(/^No target from \w{3} \d{1,2} \w{3}$/u))
      .toBeVisible();
  });

  it('keeps a queued removal when Save target is clicked again while a change saves', async () => {
    const backend = createFakeBackend();

    backend.addBoard({ target: weeklyTarget(4000n) });
    await renderApp(backend);

    const dialog = await openTargetForm();
    const release = backend.hold('setBoardTarget');

    await dialog.getByLabelText('Amount').fill('6');
    await dialog.getByRole('button', { name: /^(Save target|Saving…)$/u }).click();
    await dialog.getByRole('button', { name: 'Remove target' }).click();
    await dialog.getByRole('button', { name: /^(Save target|Saving…)$/u }).click();

    release();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect
      .element(boardCard().getByText(/^No target from \w{3} \d{1,2} \w{3}$/u))
      .toBeVisible();
  });

  it('saves the target again when Save target is clicked while a removal runs', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard({ target: weeklyTarget(4000n) });

    await renderApp(backend);

    const dialog = await openTargetForm();
    const releaseSave = backend.hold('setBoardTarget');

    await dialog.getByLabelText('Amount').fill('6');
    await applyNow(dialog).click();
    await dialog.getByRole('button', { name: /^(Save target|Saving…)$/u }).click();
    await dialog.getByRole('button', { name: 'Remove target' }).click();

    const releaseRemove = backend.hold('setBoardTarget');

    releaseSave();
    await expect
      .poll(() => backend.calls.filter((call) => call === 'setBoardTarget'))
      .toHaveLength(2);
    await dialog.getByRole('button', { name: /^(Save target|Saving…)$/u }).click();
    releaseRemove();

    await expect.element(dialog).not.toBeInTheDocument();
    expect(backend.calls.filter((call) => call === 'setBoardTarget')).toHaveLength(3);
    expect(backend.boardOf(board.id)?.target?.amount).toBe(6000n);
  });

  it('sends one change when the same target is submitted twice while it saves', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard({ target: weeklyTarget(4000n) });

    await renderApp(backend);

    const dialog = await openTargetForm();
    const release = backend.hold('setBoardTarget');

    await dialog.getByLabelText('Amount').fill('6');
    await applyNow(dialog).click();
    await dialog.getByRole('button', { name: 'Save target' }).click();
    await dialog.getByRole('button', { name: /^(Save target|Saving…)$/u }).click();

    release();

    await expect.element(dialog).not.toBeInTheDocument();
    expect(backend.calls.filter((call) => call === 'setBoardTarget')).toHaveLength(1);
    expect(backend.boardOf(board.id)?.target?.amount).toBe(6000n);
  });

  it('shows no progress when it cannot be loaded and loads it on retry', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard({ target: weeklyTarget(4000n) });

    backend.addEntry(board.id, today(), 1000n);
    backend.fail('summarizePeriod', Code.Unavailable);
    await renderApp(backend);

    const target = boardCard().getByRole('region', { name: 'Target for Study' });

    await expect.element(target.getByText('Progress could not be loaded.')).toBeVisible();
    await expect.element(target.getByRole('progressbar')).not.toBeInTheDocument();

    await target.getByRole('button', { name: 'Reload progress' }).click();

    await expect.element(target.getByText('1 hour this week · 25%')).toBeVisible();
    await expect
      .element(targetProgress('4 hours per week'))
      .toHaveAttribute('aria-valuetext', '25% of 4 hours per week');
  });
});

describe('period totals', () => {
  it('compares the chosen period with the whole previous one', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    const year = Number(today().slice(0, 4));

    backend.addEntry(board.id, today(), 2000n);
    backend.addEntry(board.id, `${String(year - 1)}-12-31`, 1000n);
    await renderApp(backend);

    const totals = boardCard().getByRole('region', { name: 'Totals for Study' });

    await totals.getByRole('radio', { name: 'Month' }).click();

    await expect.element(totals.getByRole('radio', { name: 'Month' })).toBeChecked();
    await expect
      .element(totals.getByText(/this month/u))
      .toMatchTextContent(/: 2 hours this month · /u);

    await totals.getByRole('radio', { name: 'Year' }).click();

    await expect
      .element(totals.getByText(/this year/u))
      .toMatchTextContent(`${String(year)}: 2 hours this year · 1 hour last year`);
  });

  it('keeps the target draft through a session expiry and a new sign-in', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    await renderApp(backend);

    const dialog = await openTargetForm();

    await fillTarget(dialog, 'Month', '7');
    backend.signOut();
    await dialog.getByRole('button', { name: 'Save target' }).click();

    await expect.element(page.getByText(/^Session expired\./u)).toBeVisible();

    backend.signIn();
    await page.getByRole('button', { name: 'Check session' }).click();

    await expect.element(dialog.getByLabelText('Amount')).toHaveValue('7');
    await expect.element(applyNow(dialog)).toBeChecked();
    await dialog.getByRole('button', { name: 'Save target' }).click();

    await expect.element(dialog).not.toBeInTheDocument();
    expect(backend.boardOf(board.id)?.target?.amount).toBe(7000n);
  });
});
