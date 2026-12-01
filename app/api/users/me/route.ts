import { NextResponse } from 'next/server';
import { UnauthorizedError, userDal } from '@/lib/server/dal';
import { protectedRoute } from '@/lib/server/route-helpers';

export const GET = protectedRoute(
  'GET /api/users/me',
  async (_request, userId) => {
    const user = await userDal.findById(userId);
    if (!user) {
      throw new UnauthorizedError('Sesión no válida.');
    }

    return NextResponse.json({ user }, { status: 200 });
  },
);
