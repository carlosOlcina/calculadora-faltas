import { NextResponse } from 'next/server';
import { rankDal } from '@/lib/server/dal';
import { protectedRoute } from '@/lib/server/route-helpers';

export const GET = protectedRoute('GET /api/ranks', async () => {
  const ranks = await rankDal.listAll();
  return NextResponse.json({ ranks }, { status: 200 });
});
