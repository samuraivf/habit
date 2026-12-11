import { z } from 'zod';

import type { Units } from '../types';
import { boardColors } from '../utils/colors';
import { periods } from '../utils/periods';
import {
  amountMessage,
  amountProblem,
  amountValue,
  customUnitMaxLength,
  entryMessage,
  periodLimits,
  unitLimits,
  unitsOf,
} from '../utils/units';
import type { UnitLimits } from '../utils/units';

export const boardNameMaxLength = 60;

const boardName = z
  .string()
  .trim()
  .overwrite((value) => value.replaceAll(/\s+/gu, ' '))
  .min(1, 'Give the board a name.')
  .max(boardNameMaxLength, `Use ${String(boardNameMaxLength)} characters or fewer.`)
  .regex(/^[\p{L}\p{N}]/u, 'Start with a letter or number.')
  .regex(/^[\p{L}\p{M}\p{N}'&.,()+ -]*$/u, "Use letters, numbers, spaces and - ' & . , ( ) +");

const amount = z.string().overwrite(amountValue);

const unit = z
  .string()
  .trim()
  .min(1, 'Choose a unit.')
  .max(customUnitMaxLength, `Use ${String(customUnitMaxLength)} letters or fewer.`)
  .regex(/^\p{L}[\p{L}\p{M}]*$/u, 'Use letters only, as one word.');

type AmountCheck = {
  value: string;
  limits: UnitLimits;
  units: Units;
  per: string;
  path: string[];
};

function checkAmount(check: AmountCheck, context: z.RefinementCtx) {
  const problem = amountProblem(check.value, check.limits);

  if (problem !== null) {
    context.addIssue({
      code: 'custom',
      path: check.path,
      message: amountMessage(problem, check.limits, check.units, check.per),
    });
  }
}

function checkClickAmount(value: string, units: Units, context: z.RefinementCtx) {
  checkAmount(
    { value, limits: unitLimits(units.unit), units, per: '', path: ['clickAmount'] },
    context,
  );
}

export const boardSchema = z
  .object({
    name: boardName,
    unit,
    clickAmount: amount,
    color: z.enum(boardColors),
  })
  .superRefine((board, context) => {
    checkClickAmount(board.clickAmount, unitsOf(board.unit), context);
  });

export const renameSchema = z.object({
  name: boardName,
});

export function clickAmountSchema(units: Units) {
  return z
    .object({
      clickAmount: amount,
    })
    .superRefine((input, context) => {
      checkClickAmount(input.clickAmount, units, context);
    });
}

export function targetSchema(units: Units) {
  return z
    .object({
      period: z.enum(periods),
      amount,
      applyToCurrentPeriod: z.boolean(),
    })
    .superRefine((target, context) => {
      checkAmount(
        {
          value: target.amount,
          limits: periodLimits(unitLimits(units.unit), target.period),
          units,
          per: ` a ${target.period}`,
          path: ['amount'],
        },
        context,
      );
    });
}

export function entrySchema(units: Units, room: string) {
  return z
    .object({
      amount,
    })
    .superRefine((entry, context) => {
      const message = entryMessage(entry.amount, room, unitLimits(units.unit), units);

      if (message !== null) {
        context.addIssue({ code: 'custom', path: ['amount'], message });
      }
    });
}
