import type { Period, Units } from '../types';
import { formatThousandths, toThousandths } from './amount';

export type UnitLimits = {
  decimals: 0 | 1 | 2 | 3;
  dayMax: number;
};

export type UnitPreset = Units &
  UnitLimits & {
    group: UnitGroup;
    tap: string;
  };

export const unitGroups = ['Time', 'Count', 'Learning', 'Distance', 'Drinks'] as const;

type UnitGroup = (typeof unitGroups)[number];

export const unitPresets: readonly UnitPreset[] = [
  { group: 'Time', unit: 'minutes', unitSingular: 'minute', tap: '15', decimals: 0, dayMax: 1440 },
  { group: 'Time', unit: 'hours', unitSingular: 'hour', tap: '1', decimals: 2, dayMax: 24 },
  { group: 'Count', unit: 'times', unitSingular: 'time', tap: '1', decimals: 0, dayMax: 1000 },
  { group: 'Count', unit: 'sessions', unitSingular: 'session', tap: '1', decimals: 0, dayMax: 100 },
  { group: 'Count', unit: 'reps', unitSingular: 'rep', tap: '10', decimals: 0, dayMax: 10_000 },
  { group: 'Count', unit: 'sets', unitSingular: 'set', tap: '1', decimals: 0, dayMax: 1000 },
  {
    group: 'Count',
    unit: 'steps',
    unitSingular: 'step',
    tap: '1000',
    decimals: 0,
    dayMax: 200_000,
  },
  { group: 'Learning', unit: 'pages', unitSingular: 'page', tap: '10', decimals: 0, dayMax: 5000 },
  {
    group: 'Learning',
    unit: 'chapters',
    unitSingular: 'chapter',
    tap: '1',
    decimals: 0,
    dayMax: 500,
  },
  {
    group: 'Learning',
    unit: 'lessons',
    unitSingular: 'lesson',
    tap: '1',
    decimals: 0,
    dayMax: 100,
  },
  {
    group: 'Learning',
    unit: 'words',
    unitSingular: 'word',
    tap: '100',
    decimals: 0,
    dayMax: 100_000,
  },
  { group: 'Distance', unit: 'km', unitSingular: 'km', tap: '1', decimals: 2, dayMax: 1000 },
  { group: 'Distance', unit: 'miles', unitSingular: 'mile', tap: '1', decimals: 2, dayMax: 600 },
  { group: 'Drinks', unit: 'glasses', unitSingular: 'glass', tap: '1', decimals: 0, dayMax: 100 },
  { group: 'Drinks', unit: 'liters', unitSingular: 'liter', tap: '0.5', decimals: 2, dayMax: 20 },
];

export const customUnitMaxLength = 16;

export const customUnitLimits: UnitLimits = { decimals: 2, dayMax: 10_000 };

const periodDays = { day: 1, week: 7, month: 31, year: 366 } as const satisfies Record<
  Period,
  number
>;

export const customUnitItem = 'custom unit';

export function unitMatch(value: string, search: string, keywords: string[] = []): number {
  if (value === customUnitItem) {
    return 0.01;
  }

  const words = [value, ...keywords];

  if (words.some((word) => word.startsWith(search))) {
    return 1;
  }

  return words.some((word) => word.includes(search)) ? 0.5 : 0;
}

export function presetFor(unit: string): UnitPreset | undefined {
  return unitPresets.find((preset) => preset.unit === unit || preset.unitSingular === unit);
}

export function unitsOf(word: string): Units {
  const preset = presetFor(word);

  return preset === undefined
    ? { unit: word, unitSingular: singularOf(word) }
    : { unit: preset.unit, unitSingular: preset.unitSingular };
}

const ieNouns = new Set([
  'calorie',
  'cookie',
  'movie',
  'brownie',
  'smoothie',
  'selfie',
  'hoodie',
  'rookie',
  'zombie',
  'pie',
  'tie',
]);

function singularOf(word: string): string {
  if (/(?:ss|us|is|series|species)$/u.test(word)) {
    return word;
  }

  if (word.endsWith('ies')) {
    const ie = word.slice(0, -1);

    return ieNouns.has(ie) || !/[^aeiou]ies$/u.test(word) ? ie : `${word.slice(0, -3)}y`;
  }

  if (/(?:ch|sh|x|ss|zz)es$/u.test(word)) {
    return word.slice(0, -2);
  }

  return word.endsWith('s') ? word.slice(0, -1) : word;
}

export function unitLimits(unit: string): UnitLimits {
  return presetFor(unit) ?? customUnitLimits;
}

export function periodLimits(limits: UnitLimits, period: Period): UnitLimits {
  return { decimals: limits.decimals, dayMax: limits.dayMax * periodDays[period] };
}

export function customUnitText(value: string): string {
  return value
    .normalize('NFC')
    .replaceAll(/[^\p{L}\p{M}]/gu, '')
    .toLowerCase()
    .slice(0, customUnitMaxLength);
}

const serverDecimals = 3;

export function amountText(value: string, limits: UnitLimits): string {
  const [whole = '', ...rest] = value.replaceAll(/[^\d.,]/gu, '').split('.');
  const integer = whole.replace(/^0+(?=\d)/u, '');

  if (rest.length === 0) {
    return integer;
  }

  const decimals = limits.decimals === 0 ? serverDecimals : limits.decimals;
  const fraction = rest.join('').replaceAll(',', '').slice(0, decimals);

  return `${integer === '' ? '0' : integer}.${fraction}`;
}

const groupedThousands = /^[1-9]\d{0,2}(?:,\d{3})+(?:\.\d*)?$/u;

function decimalPoint(text: string): string {
  if (groupedThousands.test(text)) {
    return text.replaceAll(',', '');
  }

  return /^\d*,\d*$/u.test(text) ? text.replace(',', '.') : text;
}

export function amountValue(text: string): string {
  const decimal = decimalPoint(text);
  const complete = decimal.endsWith('.') ? decimal.slice(0, -1) : decimal;

  return complete.startsWith('.') ? `0${complete}` : complete;
}

export type AmountProblem = 'empty' | 'format' | 'zero' | 'decimals' | 'too-large';

export function amountProblem(value: string, limits: UnitLimits): AmountProblem | null {
  if (!/\d/u.test(value)) {
    return 'empty';
  }

  const match = /^(\d+)(?:\.(\d*))?$/u.exec(value);

  if (!match) {
    return 'format';
  }

  const fraction = match[2] ?? '';

  if (fraction.length > limits.decimals) {
    return 'decimals';
  }

  const thousandths = toThousandths(fraction === '' ? (match[1] ?? '0') : value);

  if (thousandths === 0n) {
    return 'zero';
  }

  return thousandths > BigInt(limits.dayMax) * 1000n ? 'too-large' : null;
}

export function amountRule(limits: UnitLimits, units: Units, per = ''): string {
  const max = `${maxLabel(limits, units)}${per}`;

  if (limits.decimals === 0) {
    return `Whole numbers up to ${max}`;
  }

  return `Up to ${max}, ${decimalsLabel(limits.decimals)}`;
}

export function amountMessage(
  problem: AmountProblem,
  limits: UnitLimits,
  units: Units,
  per = '',
): string {
  switch (problem) {
    case 'empty': {
      return 'Enter an amount.';
    }

    case 'format': {
      return 'Use commas only between thousands, like 1,500.';
    }

    case 'zero': {
      return 'Use an amount above 0.';
    }

    case 'decimals': {
      return limits.decimals === 0
        ? 'Use a whole number.'
        : `Use up to ${decimalsLabel(limits.decimals)}.`;
    }

    case 'too-large': {
      return `Use at most ${maxLabel(limits, units)}${per}.`;
    }

    default: {
      const unknown: never = problem;

      return unknown;
    }
  }
}

export function dayLimitNote(limits: UnitLimits, units: Units): string {
  return `A day holds at most ${maxLabel(limits, units)}.`;
}

export function canAdd(
  dayTotal: string,
  saving: string,
  clickAmount: string,
  limits: UnitLimits,
): boolean {
  const total = toThousandths(dayTotal) + toThousandths(saving) + toThousandths(clickAmount);

  return total <= BigInt(limits.dayMax) * 1000n;
}

export function dayRoom(dayTotal: string, entryAmount: string, limits: UnitLimits): string {
  const room = BigInt(limits.dayMax) * 1000n - toThousandths(dayTotal) + toThousandths(entryAmount);

  return formatThousandths(room > 0n ? room : 0n);
}

export function entryRule(room: string, limits: UnitLimits, units: Units): string {
  const max = `${roomLabel(room, units)} for this day`;

  if (limits.decimals === 0) {
    return `Whole numbers up to ${max}`;
  }

  return `Up to ${max}, ${decimalsLabel(limits.decimals)}`;
}

export function entryMessage(
  value: string,
  room: string,
  limits: UnitLimits,
  units: Units,
): string | null {
  const problem = amountProblem(value, limits);
  const tooLarge =
    problem === 'too-large' || (problem === null && toThousandths(value) > toThousandths(room));

  if (tooLarge) {
    return `Use at most ${roomLabel(room, units)} for this day.`;
  }

  return problem === null ? null : amountMessage(problem, limits, units);
}

const number = new Intl.NumberFormat('en', { maximumFractionDigits: 3 });

function roomLabel(room: string, units: Units): string {
  const value = Number(room);

  return `${number.format(value)} ${value === 1 ? units.unitSingular : units.unit}`;
}

function maxLabel(limits: UnitLimits, units: Units): string {
  return `${number.format(limits.dayMax)} ${limits.dayMax === 1 ? units.unitSingular : units.unit}`;
}

function decimalsLabel(decimals: number): string {
  return decimals === 1 ? '1 decimal' : `${String(decimals)} decimals`;
}
