import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setStoredAuthSession } from '../auth-storage';
import { fetchGlobalRanking, fetchMyRank, fetchRanks } from '../rank-client';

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

describe('rank-client', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_APP_TARGET', '');
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('obtiene el catálogo de rangos en modo web', async () => {
    const ranksPayload = {
      ranks: [
        {
          id: 'r-1',
          name: 'Asistente Ejemplar',
          minAbsencePercentage: 0,
          level: 1,
        },
        {
          id: 'r-2',
          name: 'Maestro del Límite',
          minAbsencePercentage: 15,
          level: 2,
        },
      ],
    };

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify(ranksPayload), { status: 200 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchRanks();
    expect(result).toEqual({ status: 'ok', data: ranksPayload.ranks });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/ranks',
      expect.objectContaining({ credentials: 'same-origin' }),
    );
  });

  it('obtiene el rango del usuario actual y el ranking global ordenado', async () => {
    const myRankPayload = {
      userId: 'u-1',
      name: 'Lucía',
      absencePercentage: 15,
      totalMissedHours: 144,
      effectiveCourseTotalHours: 960,
      rank: {
        id: 'r-2',
        name: 'Maestro del Límite',
        minAbsencePercentage: 15,
        level: 2,
      },
      nextRank: null,
    };

    const rankingPayload = {
      ranking: [
        {
          position: 1,
          userId: 'u-2',
          name: 'Mateo',
          rank: {
            id: 'r-3',
            name: 'Fantasma del Aula',
            minAbsencePercentage: 25,
            level: 3,
          },
          absencePercentage: 26,
          totalMissedHours: 260,
          effectiveCourseTotalHours: 1000,
          isCurrentUser: false,
        },
        {
          position: 2,
          userId: 'u-1',
          name: 'Lucía',
          rank: myRankPayload.rank,
          absencePercentage: 15,
          totalMissedHours: 144,
          effectiveCourseTotalHours: 960,
          isCurrentUser: true,
        },
      ],
      currentUser: {
        position: 2,
        userId: 'u-1',
        name: 'Lucía',
        rank: myRankPayload.rank,
        absencePercentage: 15,
        totalMissedHours: 144,
        effectiveCourseTotalHours: 960,
        isCurrentUser: true,
      },
    };

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify(myRankPayload), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(rankingPayload), { status: 200 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const myRank = await fetchMyRank();
    const ranking = await fetchGlobalRanking();

    expect(myRank).toEqual({ status: 'ok', data: myRankPayload });
    expect(ranking).toEqual({ status: 'ok', data: rankingPayload });
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/ranks/me');
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/ranking');
  });

  it('soporta modo móvil con Bearer token y refresco automático tras 401', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_TARGET', 'mobile');
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.web.test');
    vi.stubGlobal('window', {
      localStorage: createMemoryStorage(),
    });

    await setStoredAuthSession({
      accessToken: 'expired-token',
      refreshToken: 'valid-refresh',
    });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Expired' }), { status: 401 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: true, accessToken: 'fresh-token' }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ranking: [], currentUser: null }),
          { status: 200 },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchGlobalRanking();
    expect(result).toEqual({
      status: 'ok',
      data: { ranking: [], currentUser: null },
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://api.web.test/api/ranking');
    expect(fetchMock.mock.calls[2]?.[0]).toBe('https://api.web.test/api/ranking');
  });

  it('devuelve unauthorized o error controlado ante fallos de autenticación, servidor o formato', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'No autorizado' }), { status: 401 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'No autorizado' }), { status: 401 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: 'Fallo interno', code: 'INTERNAL_SERVER_ERROR' }),
          { status: 500 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ invalid: true }), { status: 200 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    expect(await fetchRanks()).toEqual({
      status: 'unauthorized',
      error: 'Sesión no autorizada.',
    });
    expect(await fetchMyRank()).toEqual({
      status: 'error',
      error: 'Fallo interno',
      code: 'INTERNAL_SERVER_ERROR',
    });
    expect(await fetchGlobalRanking()).toEqual({
      status: 'error',
      error: 'La respuesta del servidor no tiene el formato esperado.',
    });
  });

  it('propaga AbortError cuando se cancela la petición', async () => {
    const controller = new AbortController();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new DOMException('Aborted', 'AbortError'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      fetchRanks({ signal: controller.signal }),
    ).rejects.toThrow(/Aborted/);
  });
});
