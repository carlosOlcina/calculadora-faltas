import type {
  GlobalRankingData,
  GlobalRankingEntry,
  RankTier,
  UserRankSummary,
} from '@/lib/interfaces/rank';
import { fetchWithAuth } from './auth-fetch';

export interface RankRequestOptions {
  signal?: AbortSignal;
}

export type RankClientResult<T> =
  | { status: 'ok'; data: T }
  | { status: 'unauthorized'; error: string }
  | { status: 'error'; error: string; code?: string };

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isRankTier(value: unknown): value is RankTier {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    typeof record.name === 'string' &&
    isFiniteNumber(record.minAbsencePercentage) &&
    isFiniteNumber(record.level)
  );
}

export function isUserRankSummary(value: unknown): value is UserRankSummary {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    typeof record.userId === 'string' &&
    typeof record.name === 'string' &&
    isFiniteNumber(record.absencePercentage) &&
    isFiniteNumber(record.totalMissedHours) &&
    isFiniteNumber(record.effectiveCourseTotalHours) &&
    (record.rank === null || isRankTier(record.rank)) &&
    (record.nextRank === null || isRankTier(record.nextRank))
  );
}

export function isGlobalRankingEntry(
  value: unknown,
): value is GlobalRankingEntry {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    isFiniteNumber(record.position) &&
    typeof record.userId === 'string' &&
    typeof record.name === 'string' &&
    (record.rank === null || isRankTier(record.rank)) &&
    isFiniteNumber(record.absencePercentage) &&
    isFiniteNumber(record.totalMissedHours) &&
    isFiniteNumber(record.effectiveCourseTotalHours) &&
    typeof record.isCurrentUser === 'boolean'
  );
}

async function readErrorPayload(
  response: Response,
): Promise<{ error?: string; code?: string }> {
  try {
    const payload: unknown = await response.json();
    if (typeof payload === 'object' && payload !== null) {
      const record = payload as Record<string, unknown>;
      return {
        error: typeof record.error === 'string' ? record.error : undefined,
        code: typeof record.code === 'string' ? record.code : undefined,
      };
    }
  } catch {
    // Ignora respuestas no JSON del servidor
  }

  return {};
}

async function requestProtectedJson<T>(
  path: string,
  parse: (payload: unknown) => T | null,
  fallbackError: string,
  options?: RankRequestOptions,
): Promise<RankClientResult<T>> {
  try {
    const { response, unauthorized } = await fetchWithAuth(path, {
      signal: options?.signal,
    });

    if (unauthorized) {
      return {
        status: 'unauthorized',
        error: 'Sesión no autorizada.',
      };
    }

    if (!response.ok) {
      const apiError = await readErrorPayload(response);
      return {
        status: 'error',
        error: apiError.error ?? fallbackError,
        code: apiError.code,
      };
    }

    const payload: unknown = await response.json();
    const parsed = parse(payload);
    if (parsed === null) {
      return {
        status: 'error',
        error: 'La respuesta del servidor no tiene el formato esperado.',
      };
    }

    return { status: 'ok', data: parsed };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }

    return {
      status: 'error',
      error: 'No se pudo conectar con el servidor.',
    };
  }
}

export async function fetchRanks(
  options?: RankRequestOptions,
): Promise<RankClientResult<RankTier[]>> {
  return requestProtectedJson(
    '/api/ranks',
    (payload) => {
      if (
        typeof payload !== 'object' ||
        payload === null ||
        !Array.isArray((payload as { ranks?: unknown }).ranks)
      ) {
        return null;
      }

      const rawRanks = (payload as { ranks: unknown[] }).ranks;
      return rawRanks.every(isRankTier) ? rawRanks : null;
    },
    'No pudimos cargar el catálogo de rangos.',
    options,
  );
}

export async function fetchMyRank(
  options?: RankRequestOptions,
): Promise<RankClientResult<UserRankSummary>> {
  return requestProtectedJson(
    '/api/ranks/me',
    (payload) => (isUserRankSummary(payload) ? payload : null),
    'No pudimos calcular tu rango actual.',
    options,
  );
}

export async function fetchGlobalRanking(
  options?: RankRequestOptions,
): Promise<RankClientResult<GlobalRankingData>> {
  return requestProtectedJson(
    '/api/ranking',
    (payload) => {
      if (typeof payload !== 'object' || payload === null) {
        return null;
      }

      const record = payload as {
        ranking?: unknown;
        currentUser?: unknown;
      };
      if (
        !Array.isArray(record.ranking) ||
        !record.ranking.every(isGlobalRankingEntry)
      ) {
        return null;
      }

      if (
        record.currentUser !== undefined &&
        record.currentUser !== null &&
        !isGlobalRankingEntry(record.currentUser)
      ) {
        return null;
      }

      return {
        ranking: record.ranking,
        currentUser: record.currentUser ?? null,
      };
    },
    'No pudimos cargar el ranking global.',
    options,
  );
}
