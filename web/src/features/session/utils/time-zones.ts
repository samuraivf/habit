import type { TimeZoneOption } from '../types';

const renamedZones: ReadonlyMap<string, string> = new Map([
  ['Africa/Asmera', 'Africa/Asmara'],
  ['America/Buenos_Aires', 'America/Argentina/Buenos_Aires'],
  ['America/Catamarca', 'America/Argentina/Catamarca'],
  ['America/Coral_Harbour', 'America/Atikokan'],
  ['America/Cordoba', 'America/Argentina/Cordoba'],
  ['America/Godthab', 'America/Nuuk'],
  ['America/Indianapolis', 'America/Indiana/Indianapolis'],
  ['America/Jujuy', 'America/Argentina/Jujuy'],
  ['America/Louisville', 'America/Kentucky/Louisville'],
  ['America/Mendoza', 'America/Argentina/Mendoza'],
  ['Asia/Calcutta', 'Asia/Kolkata'],
  ['Asia/Katmandu', 'Asia/Kathmandu'],
  ['Asia/Rangoon', 'Asia/Yangon'],
  ['Asia/Saigon', 'Asia/Ho_Chi_Minh'],
  ['Asia/Thimbu', 'Asia/Thimphu'],
  ['Atlantic/Faeroe', 'Atlantic/Faroe'],
  ['Europe/Kiev', 'Europe/Kyiv'],
  ['Europe/Uzhgorod', 'Europe/Kyiv'],
  ['Europe/Zaporozhye', 'Europe/Kyiv'],
  ['Pacific/Enderbury', 'Pacific/Kanton'],
  ['Pacific/Ponape', 'Pacific/Pohnpei'],
  ['Pacific/Truk', 'Pacific/Chuuk'],
]);

export function currentZoneName(zone: string): string {
  return renamedZones.get(zone) ?? zone;
}

export function timeZoneOptions(current: string, now: Date): TimeZoneOption[] {
  const ids = new Set(
    [current, 'UTC', ...Intl.supportedValuesOf('timeZone')].map((zone) => currentZoneName(zone)),
  );

  return [...ids].toSorted().map((id) => ({ id, offset: utcOffset(id, now) }));
}

export function timeZoneLabel(option: TimeZoneOption): string {
  return `${option.id.replaceAll('_', ' ')} (${option.offset})`;
}

export function utcOffset(timeZone: string, now: Date): string {
  const offset = new Intl.DateTimeFormat('en', { timeZone, timeZoneName: 'shortOffset' })
    .formatToParts(now)
    .find((part) => part.type === 'timeZoneName')?.value;

  if (offset === undefined || offset === 'GMT' || offset === 'GMT+0') {
    return 'UTC';
  }

  return offset.replace('GMT', 'UTC');
}
