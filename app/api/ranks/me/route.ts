import { NextResponse } from 'next/server';
import { rankDal } from '@/lib/server/dal';
import { protectedRoute } from '@/lib/server/route-helpers';

export const GET = protectedRoute(
  'GET /api/ranks/me',
  async (_request, userId) => {
    const userRank = await rankDal.getUserRank(userId);
    return NextResponse.json(userRank, { status: 200 });
  },
);
