'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type {
  GlobalRankingData,
  GlobalRankingEntry,
  RankTier,
  UserRankSummary,
} from '@/lib/interfaces/rank';
import {
  fetchGlobalRanking,
  fetchMyRank,
  fetchRanks,
  type RankClientResult,
  type RankRequestOptions,
} from '@/lib/utils/rank-client';

export interface UseRankConnectionOptions {
  enabled?: boolean;
}

export interface RankResourceState<T> {
  data: T;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

function useProtectedRankResource<T>(
  initialData: T,
  fetcher: (options?: RankRequestOptions) => Promise<RankClientResult<T>>,
  options?: UseRankConnectionOptions,
): RankResourceState<T> {
  const enabled = options?.enabled ?? true;
  const router = useRouter();
  const [data, setData] = useState<T>(initialData);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const reload = useCallback(() => {
    setReloadNonce((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let active = true;
    let redirected = false;
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const result = await fetcher({ signal: controller.signal });
        if (!active) {
          return;
        }

        if (result.status === 'unauthorized') {
          redirected = true;
          router.replace('/login');
          router.refresh();
          return;
        }

        if (result.status === 'error') {
          setError(result.error);
          return;
        }

        setData(result.data);
      } catch (err) {
        if (
          !active ||
          (err instanceof DOMException && err.name === 'AbortError')
        ) {
          return;
        }
        setError('No se pudo conectar con el servidor.');
      } finally {
        if (active && !redirected) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
      controller.abort();
    };
  }, [enabled, fetcher, reloadNonce, router]);

  return { data, loading: enabled ? loading : false, error, reload };
}

export function useRanksConnection(options?: UseRankConnectionOptions): {
  ranks: RankTier[];
  loading: boolean;
  error: string | null;
  reload: () => void;
} {
  const state = useProtectedRankResource<RankTier[]>(
    [],
    fetchRanks,
    options,
  );

  return {
    ranks: state.data,
    loading: state.loading,
    error: state.error,
    reload: state.reload,
  };
}

export function useMyRankConnection(
  options?: UseRankConnectionOptions,
): RankResourceState<UserRankSummary | null> {
  return useProtectedRankResource<UserRankSummary | null>(
    null,
    fetchMyRank,
    options,
  );
}

export function useGlobalRankingConnection(
  options?: UseRankConnectionOptions,
): {
  ranking: GlobalRankingEntry[];
  currentUser: GlobalRankingEntry | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
} {
  const state = useProtectedRankResource<GlobalRankingData>(
    { ranking: [], currentUser: null },
    fetchGlobalRanking,
    options,
  );

  return {
    ranking: state.data.ranking,
    currentUser: state.data.currentUser,
    loading: state.loading,
    error: state.error,
    reload: state.reload,
  };
}

export interface RankSystemSnapshot {
  ranks: RankTier[];
  myRank: UserRankSummary | null;
  ranking: GlobalRankingEntry[];
  currentUser: GlobalRankingEntry | null;
}

const INITIAL_RANK_SYSTEM_SNAPSHOT: RankSystemSnapshot = {
  ranks: [],
  myRank: null,
  ranking: [],
  currentUser: null,
};

async function fetchRankSystemSnapshot(
  options?: RankRequestOptions,
): Promise<RankClientResult<RankSystemSnapshot>> {
  const [ranksResult, myRankResult, rankingResult] = await Promise.all([
    fetchRanks(options),
    fetchMyRank(options),
    fetchGlobalRanking(options),
  ]);

  if (
    ranksResult.status === 'unauthorized' ||
    myRankResult.status === 'unauthorized' ||
    rankingResult.status === 'unauthorized'
  ) {
    return {
      status: 'unauthorized',
      error: 'Sesión no autorizada.',
    };
  }

  if (ranksResult.status === 'error') {
    return ranksResult;
  }
  if (myRankResult.status === 'error') {
    return myRankResult;
  }
  if (rankingResult.status === 'error') {
    return rankingResult;
  }

  return {
    status: 'ok',
    data: {
      ranks: ranksResult.data,
      myRank: myRankResult.data,
      ranking: rankingResult.data.ranking,
      currentUser: rankingResult.data.currentUser,
    },
  };
}

export function useRankSystemConnection(
  options?: UseRankConnectionOptions,
): RankSystemSnapshot & {
  loading: boolean;
  error: string | null;
  reload: () => void;
} {
  const state = useProtectedRankResource<RankSystemSnapshot>(
    INITIAL_RANK_SYSTEM_SNAPSHOT,
    fetchRankSystemSnapshot,
    options,
  );

  return {
    ...state.data,
    loading: state.loading,
    error: state.error,
    reload: state.reload,
  };
}
