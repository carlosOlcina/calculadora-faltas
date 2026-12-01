import 'server-only';
import { type NextRequest, NextResponse } from 'next/server';
import {
  ACCESS_TOKEN_COOKIE_NAME,
  REFRESH_TOKEN_COOKIE_NAME,
} from '@/lib/const/auth';
import { getCookieValue } from '@/lib/utils/cookies';
import { ServerError, UnauthorizedError, ValidationError } from './errors';
import { verifyAccessToken } from './jwt';
import { parseOrThrow, userSchemas } from './schemas';

type DefaultRouteContext = {
  params: Promise<Record<string, string | string[] | undefined>>;
};

export type ProtectedRouteHandler<TContext = DefaultRouteContext> = (
  request: NextRequest,
  userId: string,
  context: TContext,
) => Promise<Response> | Response;

/**
 * Extrae el token de la cabecera `Authorization: Bearer <token>`.
 */
export function extractBearerToken(
  request: NextRequest | Request,
): string | undefined {
  const header = request.headers.get('authorization');
  if (!header) {
    return undefined;
  }

  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const token = match?.[1]?.trim();
  return token && token.length > 0 ? token : undefined;
}

/**
 * Obtiene el `refresh_token` desde cookies HttpOnly (web) o desde
 * cabecera Bearer / cuerpo JSON `{ refreshToken }` (clientes móviles Tauri).
 */
export async function extractRefreshToken(
  request: NextRequest | Request,
): Promise<string | undefined> {
  const fromCookie = getCookieValue(request, REFRESH_TOKEN_COOKIE_NAME);
  if (fromCookie) {
    return fromCookie;
  }

  const fromHeader = extractBearerToken(request);
  if (fromHeader) {
    return fromHeader;
  }

  const rawBody = await request.text();
  if (rawBody.trim().length === 0) {
    return undefined;
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch (error) {
    throw new ValidationError(
      'El cuerpo de la petición debe ser un JSON válido',
      { cause: error },
    );
  }

  const input = parseOrThrow(userSchemas.refreshTokenBody, parsedBody);
  return input.refreshToken;
}

/**
 * Envuelve un Route Handler exigiendo un `access_token` válido (Bearer o cookie)
 * e inyecta el `userId` autenticado al handler protegido.
 */
export function requireAuth<TContext = DefaultRouteContext>(
  handler: ProtectedRouteHandler<TContext>,
): (request: NextRequest, context?: TContext) => Promise<Response> {
  return async (
    request: NextRequest,
    context?: TContext,
  ): Promise<Response> => {
    try {
      const accessToken =
        extractBearerToken(request) ??
        getCookieValue(request, ACCESS_TOKEN_COOKIE_NAME);
      if (!accessToken) {
        throw new UnauthorizedError('Falta el access token');
      }

      const payload = await verifyAccessToken(accessToken);
      return await handler(request, payload.sub, context as TContext);
    } catch (error) {
      if (error instanceof ServerError) {
        return NextResponse.json(
          { error: error.message, code: error.code },
          { status: error.statusCode },
        );
      }

      throw error;
    }
  };
}
