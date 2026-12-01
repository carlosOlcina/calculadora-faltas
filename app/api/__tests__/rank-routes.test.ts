import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UnauthorizedError, rankDal } from '@/lib/server/dal';
import { signAccessToken } from '@/lib/server/jwt';
import { GET as getRankingRoute } from '../ranking/route';
import { GET as getMyRankRoute } from '../ranks/me/route';
import { GET as getRanksRoute } from '../ranks/route';

const USER_1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const COURSE_1 = '11111111-1111-4111-8111-111111111111';

describe('Rank & Ranking API route handlers', () => {
  beforeEach(() => {
    vi.stubEnv('JWT_SECRET', 'test-jwt-secret-para-rutas-de-rangos');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('rechaza peticiones sin access token con 401', async () => {
    const req = new NextRequest('http://localhost:3000/api/ranks');
    const res = await getRanksRoute(req);
    expect(res.status).toBe(401);

    const meRes = await getMyRankRoute(
      new NextRequest('http://localhost:3000/api/ranks/me'),
    );
    expect(meRes.status).toBe(401);

    const rankingRes = await getRankingRoute(
      new NextRequest('http://localhost:3000/api/ranking'),
    );
    expect(rankingRes.status).toBe(401);
  });

  it('GET /api/ranks devuelve el catálogo de rangos ordenado cuando está autenticado', async () => {
    const token = await signAccessToken({
      sub: USER_1,
      name: 'Lucía',
      courseId: COURSE_1,
    });

    const sampleRanks = [
      {
        id: '90000000-0000-4000-8000-000000000001',
        name: 'Asistente Ejemplar',
        minAbsencePercentage: 0,
        level: 1,
      },
      {
        id: '90000000-0000-4000-8000-000000000002',
        name: 'Maestro del Límite',
        minAbsencePercentage: 15,
        level: 2,
      },
    ];
    const spy = vi.spyOn(rankDal, 'listAll').mockResolvedValueOnce(sampleRanks);

    const req = new NextRequest('http://localhost:3000/api/ranks', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const res = await getRanksRoute(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ranks: sampleRanks });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('GET /api/ranks/me calcula el rango del usuario autenticado y traduce UnauthorizedError a 401', async () => {
    const token = await signAccessToken({
      sub: USER_1,
      name: 'Lucía',
      courseId: COURSE_1,
    });

    const summary = {
      userId: USER_1,
      name: 'Lucía',
      absencePercentage: 15,
      totalMissedHours: 144,
      effectiveCourseTotalHours: 960,
      rank: {
        id: '90000000-0000-4000-8000-000000000002',
        name: 'Maestro del Límite',
        minAbsencePercentage: 15,
        level: 2,
      },
      nextRank: null,
    };

    const spy = vi
      .spyOn(rankDal, 'getUserRank')
      .mockResolvedValueOnce(summary)
      .mockRejectedValueOnce(new UnauthorizedError('Usuario inexistente'));

    const okRes = await getMyRankRoute(
      new NextRequest('http://localhost:3000/api/ranks/me', {
        headers: { Cookie: `access_token=${token}` },
      }),
    );
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual(summary);
    expect(spy).toHaveBeenCalledWith(USER_1);

    const missingRes = await getMyRankRoute(
      new NextRequest('http://localhost:3000/api/ranks/me', {
        headers: { Authorization: `Bearer ${token}` },
      }),
    );
    expect(missingRes.status).toBe(401);
  });

  it('GET /api/ranking devuelve el ranking global ordenado e identifica al usuario actual', async () => {
    const token = await signAccessToken({
      sub: USER_1,
      name: 'Lucía',
      courseId: COURSE_1,
    });

    const entries = [
      {
        position: 1,
        userId: USER_2,
        name: 'Mateo',
        rank: {
          id: '90000000-0000-4000-8000-000000000003',
          name: 'Fantasma del Aula',
          minAbsencePercentage: 25,
          level: 3,
        },
        absencePercentage: 30,
        totalMissedHours: 300,
        effectiveCourseTotalHours: 1000,
      },
      {
        position: 2,
        userId: USER_1,
        name: 'Lucía',
        rank: {
          id: '90000000-0000-4000-8000-000000000002',
          name: 'Maestro del Límite',
          minAbsencePercentage: 15,
          level: 2,
        },
        absencePercentage: 15,
        totalMissedHours: 144,
        effectiveCourseTotalHours: 960,
      },
    ];
    const spy = vi
      .spyOn(rankDal, 'getGlobalRanking')
      .mockResolvedValueOnce(entries);

    const res = await getRankingRoute(
      new NextRequest('http://localhost:3000/api/ranking', {
        headers: { Authorization: `Bearer ${token}` },
      }),
    );
    expect(res.status).toBe(200);
    expect(spy).toHaveBeenCalledWith(USER_1);
    expect(await res.json()).toEqual({
      ranking: [
        { ...entries[0], isCurrentUser: false },
        { ...entries[1], isCurrentUser: true },
      ],
      currentUser: { ...entries[1], isCurrentUser: true },
    });
  });
});
