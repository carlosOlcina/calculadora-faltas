import { type NextRequest, NextResponse } from 'next/server';

const DEFAULT_TAURI_ORIGINS = new Set([
  'tauri://localhost',
  'http://tauri.localhost',
  'https://tauri.localhost',
]);

function isLocalDevOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    return (
      url.hostname === 'localhost' ||
      url.hostname === '127.0.0.1' ||
      url.hostname === '10.0.2.2'
    );
  } catch {
    return false;
  }
}

function resolveAllowedOrigin(origin: string | null): string | null {
  if (!origin) {
    return null;
  }

  const configured = (process.env.CORS_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (configured.includes('*')) {
    return origin;
  }

  if (
    configured.includes(origin) ||
    DEFAULT_TAURI_ORIGINS.has(origin) ||
    isLocalDevOrigin(origin)
  ) {
    return origin;
  }

  return null;
}

function applyCorsHeaders(
  headers: Headers,
  allowedOrigin: string | null,
): void {
  if (!allowedOrigin) {
    return;
  }

  headers.set('Access-Control-Allow-Origin', allowedOrigin);
  headers.set('Access-Control-Allow-Credentials', 'true');
  headers.set(
    'Access-Control-Allow-Methods',
    'GET, POST, PATCH, PUT, DELETE, OPTIONS',
  );
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  headers.set('Vary', 'Origin');
}

export function proxy(request: NextRequest) {
  const allowedOrigin = resolveAllowedOrigin(request.headers.get('origin'));

  if (request.method === 'OPTIONS') {
    const headers = new Headers();
    applyCorsHeaders(headers, allowedOrigin);
    return new NextResponse(null, { status: 204, headers });
  }

  const response = NextResponse.next();
  applyCorsHeaders(response.headers, allowedOrigin);
  return response;
}

export const config = {
  matcher: '/api/:path*',
};
