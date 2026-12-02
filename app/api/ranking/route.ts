import { NextResponse } from 'next/server';
import { rankDal } from '@/lib/server/dal';
import { protectedRoute } from '@/lib/server/route-helpers';

export const GET = protectedRoute(
  'GET /api/ranking',
  async (_request, userId) => {
    const entries = await rankDal.getGlobalRanking(userId);
    const ranking = entries.map((entry) => ({
      ...entry,
      isCurrentUser: entry.userId === userId,
    }));
    const currentUser = ranking.find((entry) => entry.isCurrentUser) ?? null;

    return NextResponse.json({ ranking, currentUser }, { status: 200 });
  },
);
