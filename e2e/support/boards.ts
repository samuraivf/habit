import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { dayName, shortDayName } from './calendar';

export type BoardSettings = {
  unit?: string;
  amount?: string;
  color?: 'Teal' | 'Blue' | 'Violet' | 'Rose' | 'Amber' | 'Green';
};

export function uniqueName(prefix: string): string {
  return `${prefix} ${crypto.randomUUID().slice(0, 8)}`;
}

export async function openBoardForm(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'New activity board', exact: true }).first().click();

  return page.getByRole('dialog', { name: 'New activity board', exact: true });
}

export function boardFormField(dialog: Locator, label: 'Name' | 'Amount per tap') {
  return dialog.getByRole('textbox', { name: label, exact: true });
}

export function unitField(dialog: Locator): Locator {
  return dialog.getByRole('combobox', { name: 'Unit', exact: true });
}

export async function chooseUnit(page: Page, dialog: Locator, unit: string): Promise<void> {
  await unitField(dialog).click();
  await page
    .getByRole('combobox', { name: 'Search units or type your own', exact: true })
    .fill(unit);
  await page
    .getByRole('option', { name: unit, exact: true })
    .or(page.getByRole('option', { name: `Use “${unit}”`, exact: true }))
    .click();
  await expect(unitField(dialog)).toHaveText(unit);
}

export async function createBoard(
  page: Page,
  name: string,
  settings: BoardSettings = {},
): Promise<Locator> {
  const dialog = await openBoardForm(page);

  await boardFormField(dialog, 'Name').fill(name);
  await chooseUnit(page, dialog, settings.unit ?? 'sessions');

  if (settings.amount !== undefined) {
    await boardFormField(dialog, 'Amount per tap').fill(settings.amount);
  }

  if (settings.color !== undefined) {
    await dialog.getByRole('radio', { name: settings.color, exact: true }).check();
  }

  await dialog.getByRole('button', { name: 'Create board', exact: true }).click();
  await expect(dialog).toHaveCount(0);

  return boardCard(page, name);
}

export function boardCard(page: Page, name: string): Locator {
  return page.getByRole('article', { name, exact: true });
}

export function recordButton(scope: Locator, amount: string, name: string): Locator {
  return scope.getByRole('button', {
    name: new RegExp(`^Add ${escaped(amount)} to ${escaped(name)} (today|on .+)$`, 'u'),
  });
}

export function recordedEntries(board: Locator, count: number, current: string): Locator {
  const summary =
    count === 0
      ? 'nothing recorded'
      : `.+, ${count === 1 ? '1 entry' : `${String(count)} entries`}`;

  return board.getByRole('button', {
    name: new RegExp(`^${escaped(shortDayName(current, current))}: ${summary}$`, 'u'),
  });
}

export function yearSummary(board: Locator): Locator {
  return board.getByRole('paragraph').filter({ hasText: 'in the past year' });
}

export function shownText(board: Locator, value: string): Locator {
  return board.getByText(value, { exact: true });
}

export function dayCell(board: Locator, date: string, current: string): Locator {
  return board.getByRole('button', {
    name: new RegExp(`^${escaped(shortDayName(date, current))}: `, 'u'),
  });
}

export function dayDetails(page: Page, date: string, current: string): Locator {
  return page.getByRole('dialog', { name: dayName(date, current), exact: true });
}

export async function openDay(
  page: Page,
  board: Locator,
  date: string,
  current: string,
): Promise<Locator> {
  await dayCell(board, date, current).click();

  const details = dayDetails(page, date, current);

  await expect(details).toBeVisible();

  return details;
}

export async function recordOn(
  page: Page,
  board: Locator,
  name: string,
  amount: string,
  date: string,
  current: string,
): Promise<void> {
  const details = await openDay(page, board, date, current);

  await expect(
    details
      .getByRole('list', { name: 'Entries', exact: true })
      .or(details.getByText('Nothing recorded on this day yet.', { exact: true })),
  ).toBeVisible();

  const count = await entries(details).count();

  await recordButton(details, amount, name).click();
  await expect(entries(details)).toHaveCount(count + 1);
  await page.keyboard.press('Escape');
  await expect(details).toHaveCount(0);
}

export function entries(details: Locator): Locator {
  return details.getByRole('list', { name: 'Entries', exact: true }).getByRole('listitem');
}

export function entryEditor(details: Locator): Locator {
  return details.getByRole('form', { name: /^Edit the entry of /u });
}

export function entryAmount(details: Locator): Locator {
  return entryEditor(details).getByRole('textbox', { name: 'Amount', exact: true });
}

export async function startCorrection(details: Locator): Promise<Locator> {
  await details
    .getByRole('button', { name: /^Correct amount of /u })
    .first()
    .click();

  return entryAmount(details);
}

export async function saveEntry(details: Locator): Promise<void> {
  await entryEditor(details).getByRole('button', { name: 'Save', exact: true }).click();
}

export async function removeEntry(details: Locator): Promise<void> {
  await details
    .getByRole('button', { name: /^Remove entry of /u })
    .first()
    .click();
}

export async function boardActions(page: Page, name: string): Promise<Locator> {
  await page.getByRole('button', { name: `Board actions for ${name}`, exact: true }).click();

  return page.getByRole('menu');
}

export async function openBoardAction(page: Page, name: string, action: string): Promise<void> {
  const menu = await boardActions(page, name);

  await menu.getByRole('menuitem', { name: action, exact: true }).click();
}

export async function openTargetForm(page: Page, name: string): Promise<Locator> {
  await boardCard(page, name)
    .getByRole('region', { name: `Target for ${name}`, exact: true })
    .getByRole('button', {
      name: new RegExp(`^(Set target|Change target for ${escaped(name)})$`, 'u'),
    })
    .click();

  return page.getByRole('dialog', { name: `Target for ${name}`, exact: true });
}

export type TargetSettings = {
  period: 'Day' | 'Week' | 'Month' | 'Year';
  amount: string;
  applyToCurrentPeriod: boolean;
};

export async function fillTarget(dialog: Locator, target: TargetSettings): Promise<void> {
  await dialog
    .getByRole('radiogroup', { name: 'Target period', exact: true })
    .getByRole('radio', { name: target.period, exact: true })
    .click();
  await targetAmount(dialog).fill(target.amount);

  const apply = applyToCurrentPeriod(dialog);

  if ((await apply.isChecked()) !== target.applyToCurrentPeriod) {
    await apply.click();
  }
}

export function targetAmount(dialog: Locator): Locator {
  return dialog.getByRole('textbox', { name: 'Amount', exact: true });
}

export function applyToCurrentPeriod(dialog: Locator): Locator {
  return dialog.getByRole('checkbox', { name: /^Apply to the current \w+ too/u });
}

export function totals(board: Locator, name: string): Locator {
  return board.getByRole('region', { name: `Totals for ${name}`, exact: true });
}

export async function choosePeriod(region: Locator, period: TargetSettings['period']) {
  await region
    .getByRole('radiogroup', { name: 'Period', exact: true })
    .getByRole('radio', { name: period, exact: true })
    .click();
}

function escaped(text: string): string {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);
}
