import { isMobileAppTarget, isTauriRuntime } from './app-target';

export interface StoredSessionUser {
  id: string;
  name: string;
  courseId: string;
  course: {
    id: string;
    name: string;
    totalHours: number;
  };
}

export interface StoredAuthSession {
  accessToken: string;
  refreshToken: string;
  user?: StoredSessionUser;
}

const STORE_FILE = 'auth.json';
const SESSION_KEY = 'auth_session';
const LOCAL_STORAGE_KEY = 'cf_mobile_auth_session';

type LazyStoreInstance = import('@tauri-apps/plugin-store').LazyStore;

let storePromise: Promise<LazyStoreInstance> | null = null;

async function getTauriStore(): Promise<LazyStoreInstance> {
  if (!storePromise) {
    storePromise = import('@tauri-apps/plugin-store').then(
      ({ LazyStore }) => new LazyStore(STORE_FILE),
    );
  }
  return storePromise;
}

function isStoredSessionUser(value: unknown): value is StoredSessionUser {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;
  const course = record.course as Record<string, unknown> | undefined;

  return (
    typeof record.id === 'string' &&
    typeof record.name === 'string' &&
    typeof record.courseId === 'string' &&
    typeof course === 'object' &&
    course !== null &&
    typeof course.id === 'string' &&
    typeof course.name === 'string' &&
    typeof course.totalHours === 'number'
  );
}

function isStoredAuthSession(value: unknown): value is StoredAuthSession {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    typeof record.accessToken === 'string' &&
    record.accessToken.length > 0 &&
    typeof record.refreshToken === 'string' &&
    record.refreshToken.length > 0 &&
    (record.user === undefined || isStoredSessionUser(record.user))
  );
}

export async function getStoredAuthSession(): Promise<StoredAuthSession | null> {
  if (typeof window === 'undefined' || !isMobileAppTarget()) {
    return null;
  }

  try {
    if (isTauriRuntime()) {
      const store = await getTauriStore();
      const raw = await store.get<unknown>(SESSION_KEY);
      return isStoredAuthSession(raw) ? raw : null;
    }

    const rawText = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!rawText) {
      return null;
    }

    const parsed: unknown = JSON.parse(rawText);
    return isStoredAuthSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function setStoredAuthSession(
  session: StoredAuthSession,
): Promise<void> {
  if (typeof window === 'undefined' || !isMobileAppTarget()) {
    return;
  }

  if (isTauriRuntime()) {
    const store = await getTauriStore();
    await store.set(SESSION_KEY, session);
    await store.save();
    return;
  }

  window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(session));
}

export async function updateStoredAccessToken(
  accessToken: string,
): Promise<void> {
  const existing = await getStoredAuthSession();
  if (!existing) {
    return;
  }

  await setStoredAuthSession({
    ...existing,
    accessToken,
  });
}

export async function updateStoredSessionUser(
  user: StoredSessionUser,
): Promise<void> {
  const existing = await getStoredAuthSession();
  if (!existing) {
    return;
  }

  await setStoredAuthSession({
    ...existing,
    user,
  });
}

export async function clearStoredAuthSession(): Promise<void> {
  if (typeof window === 'undefined' || !isMobileAppTarget()) {
    return;
  }

  try {
    if (isTauriRuntime()) {
      const store = await getTauriStore();
      await store.delete(SESSION_KEY);
      await store.save();
      return;
    }

    window.localStorage.removeItem(LOCAL_STORAGE_KEY);
  } catch {
    // Ignora errores al limpiar almacenamiento persistente
  }
}

export function extractAuthSessionPayload(
  payload: unknown,
): StoredAuthSession | null {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }

  const record = payload as Record<string, unknown>;
  if (
    typeof record.accessToken !== 'string' ||
    record.accessToken.length === 0 ||
    typeof record.refreshToken !== 'string' ||
    record.refreshToken.length === 0
  ) {
    return null;
  }

  return {
    accessToken: record.accessToken,
    refreshToken: record.refreshToken,
    user: isStoredSessionUser(record.user) ? record.user : undefined,
  };
}
