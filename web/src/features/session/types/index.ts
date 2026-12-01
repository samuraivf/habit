export type Weekday = 'monday' | 'sunday' | 'saturday';

export type Identity = {
  displayName: string;
  csrfToken: string;
  workspaceId: string;
  timeZone: string;
  weekStart: Weekday;
};

export type WorkspaceSettings = Pick<Identity, 'timeZone' | 'weekStart'>;

export type TimeZoneOption = {
  id: string;
  offset: string;
};

export type SignedIn = {
  status: 'signed-in';
  identity: Identity;
  expired: boolean;
  unverified: boolean;
  check: () => void;
  refresh: () => Promise<void>;
  expire: () => void;
  forget: () => Promise<void>;
};

export type SessionState =
  | { status: 'loading' }
  | { status: 'unavailable'; check: () => void }
  | { status: 'signed-out' }
  | SignedIn;
