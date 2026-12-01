import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchWithAuth, logoutSession } from '../auth-fetch';
import { getStoredAuthSession, setStoredAuthSession } from '../auth-storage';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('fetchWithAuth y logoutSession en modo móvil', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_APP_TARGET', 'mobile');
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.web.test');
    vi.stubGlobal('window', {
      localStorage: createMemoryStorage(),
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('envía Bearer token hacia el endpoint web, refresca ante 401 y reintenta', async () => {
    await setStoredAuthSession({
      accessToken: 'expired-access',
      refreshToken: 'valid-refresh',
    });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Expired' }), { status: 401 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: true, accessToken: 'fresh-access' }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ subjects: [] }), { status: 200 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchWithAuth('/api/subjects');

    expect(result.unauthorized).toBe(false);
    expect(result.response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://api.web.test/api/subjects',
    );
    expect(
      new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('Authorization'),
    ).toBe('Bearer expired-access');

    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      'https://api.web.test/api/users/refresh',
    );
    expect(fetchMock.mock.calls[1]?.[1]?.body).toBe(
      JSON.stringify({ refreshToken: 'valid-refresh' }),
    );

    expect(fetchMock.mock.calls[2]?.[0]).toBe(
      'https://api.web.test/api/subjects',
    );
    expect(
      new Headers(fetchMock.mock.calls[2]?.[1]?.headers).get('Authorization'),
    ).toBe('Bearer fresh-access');

    const stored = await getStoredAuthSession();
    expect(stored?.accessToken).toBe('fresh-access');
  });

  it('cierra sesión enviando refreshToken al backend web y limpia el almacenamiento local', async () => {
    await setStoredAuthSession({
      accessToken: 'active-access',
      refreshToken: 'active-refresh',
    });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const response = await logoutSession();

    expect(response.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.web.test/api/users/log-out',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ refreshToken: 'active-refresh' }),
      }),
    );
    expect(await getStoredAuthSession()).toBeNull();
  });
});
