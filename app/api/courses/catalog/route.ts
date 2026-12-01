import { connection, NextResponse } from 'next/server';
import { courseDal } from '@/lib/server/dal';
import { handleRouteError } from '@/lib/server/route-helpers';

export async function GET() {
  try {
    await connection();
    const courses = await courseDal.listAll();
    const sortedCourses = [...courses].sort((a, b) =>
      a.name.localeCompare(b.name, 'es'),
    );

    return NextResponse.json({ courses: sortedCourses }, { status: 200 });
  } catch (error) {
    return handleRouteError(error, 'GET /api/courses/catalog');
  }
}
