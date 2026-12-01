export function loginURL(timeZone: string): string {
  return `/auth/login?${new URLSearchParams({ timezone: timeZone }).toString()}`;
}

export function browserTimeZone(): string {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone;
}
