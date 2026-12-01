import { page, userEvent } from 'vitest/browser';

import { addDays, displayDate, shortDate } from '@/utils/calendar';

import { today } from './fake-backend';

export function boardCard(name = 'Study') {
  return page.getByRole('article', { name });
}

export function dayName(date: string): string {
  return displayDate(date, today());
}

export function dayDialog(date = today()) {
  return page.getByRole('dialog', { name: dayName(date) });
}

export function recordButton(card = boardCard(), name = 'Study', amount = '1 hour') {
  return card.getByRole('button', { name: `Add ${amount} to ${name} today` });
}

export function dayCell(card: ReturnType<typeof boardCard>, date = today()) {
  return card.getByRole('button', { name: new RegExp(`^${shortDate(date, today())}: `, 'u') });
}

export async function openDay(card = boardCard(), date = today()) {
  await dayCell(card, date).click();

  return dayDialog(date);
}

export async function chooseUnit(form: ReturnType<typeof page.getByRole>, unit: string) {
  await form.getByRole('combobox', { name: 'Unit' }).click();
  await page.getByRole('combobox', { name: 'Search units or type your own' }).fill(unit);
  await userEvent.keyboard('{Enter}');
}

export function yesterday(): string {
  return addDays(today(), -1);
}

export async function goToSection(name: 'Activities' | 'Archive' | 'Settings') {
  await page.getByRole('link', { name }).click();
}
