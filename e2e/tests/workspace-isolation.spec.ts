import { BoardService } from '@gen/habit/v1/board_pb';
import { EntryService } from '@gen/habit/v1/entry_pb';
import type { Page, Response } from '@playwright/test';

import {
  boardCard,
  createBoard,
  openBoardAction,
  openDay,
  recordButton,
  recordedEntries,
  uniqueName,
} from '../support/boards';
import { today } from '../support/calendar';
import { expect, test } from '../support/fixtures';

type RpcMethod = {
  parent: { typeName: string };
  name: string;
};

async function createdBoardId(response: Promise<Response>): Promise<string> {
  const created = await response;
  const body: unknown = await created.json();

  if (
    typeof body === 'object' &&
    body !== null &&
    'board' in body &&
    typeof body.board === 'object' &&
    body.board !== null &&
    'id' in body.board &&
    typeof body.board.id === 'string'
  ) {
    return body.board.id;
  }

  throw new Error('The response must hold the created board.');
}

async function sendNextRequestFor(
  page: Page,
  method: RpcMethod,
  field: string,
  value: string,
): Promise<void> {
  await page.route(
    `**/${method.parent.typeName}/${method.name}`,
    async (route) => {
      const body: unknown = route.request().postDataJSON();

      if (typeof body !== 'object' || body === null) {
        throw new Error('The request must hold a JSON object.');
      }

      await route.continue({ postData: JSON.stringify({ ...body, [field]: value }) });
    },
    { times: 1 },
  );
}

test('another account cannot rename or record into a board by its identifier', async ({
  signedIn: page,
  openDevice,
  bob,
}) => {
  const name = uniqueName('Alice board');
  const created = page.waitForResponse(
    (response) =>
      response
        .url()
        .endsWith(`/${BoardService.typeName}/${BoardService.method.createBoard.name}`) &&
      response.ok(),
  );
  const board = await createBoard(page, name);
  const target = { id: await createdBoardId(created) };
  const date = await today(page);

  const other = await openDevice(bob);
  const own = uniqueName('Bob board');
  const ownBoard = await createBoard(other, own);

  await sendNextRequestFor(other, BoardService.method.updateBoard, 'id', target.id);
  await openBoardAction(other, own, 'Rename');

  const dialog = other.getByRole('dialog', { name: 'Rename board', exact: true });

  await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill(uniqueName('Taken'));
  await dialog.getByRole('button', { name: 'Save name', exact: true }).click();

  await expect(dialog.getByRole('alert')).toBeVisible();

  await other.keyboard.press('Escape');
  await sendNextRequestFor(other, EntryService.method.createEntry, 'boardId', target.id);
  await recordButton(ownBoard, '1 session', own).click();

  await expect(other.getByRole('alert').filter({ hasText: own })).toBeVisible();

  await page.reload();

  await expect(boardCard(page, name)).toBeVisible();
  await expect(recordedEntries(board, 0, date)).toBeVisible();
});

test('another account cannot read the entries of a board by its identifier', async ({
  signedIn: page,
  openDevice,
  bob,
}) => {
  const name = uniqueName('Alice board');
  const created = page.waitForResponse(
    (response) =>
      response
        .url()
        .endsWith(`/${BoardService.typeName}/${BoardService.method.createBoard.name}`) &&
      response.ok(),
  );
  const board = await createBoard(page, name, { unit: 'hours', amount: '0.25' });
  const target = { id: await createdBoardId(created) };
  const date = await today(page);

  await recordButton(board, '0.25 hours', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  const other = await openDevice(bob);
  const own = uniqueName('Bob board');
  const ownBoard = await createBoard(other, own);

  await sendNextRequestFor(other, EntryService.method.listEntries, 'boardId', target.id);

  const read = other.waitForResponse((response) =>
    response.url().endsWith(`/${EntryService.typeName}/${EntryService.method.listEntries.name}`),
  );
  const details = await openDay(other, ownBoard, date, date);

  const rejected = await read;

  expect(rejected.ok()).toBe(false);

  await expect(
    details
      .getByText('Nothing recorded on this day yet.', { exact: true })
      .or(details.getByRole('alert')),
  ).toBeVisible();
  await expect(details.getByText('0.25 hours', { exact: false })).toHaveCount(0);
});
