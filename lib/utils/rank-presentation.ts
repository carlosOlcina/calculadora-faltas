import type {
  GlobalRankingEntry,
  RankTier,
  UserRankSummary,
} from '@/lib/interfaces/rank';

export type RankTierBand = 'none' | 'base' | 'mid' | 'high' | 'peak';

export interface NextRankProgress {
  hasNextRank: boolean;
  hasEffectiveHours: boolean;
  currentFloorPercentage: number;
  targetPercentage: number;
  remainingPercentage: number;
  remainingHours: number;
  progressValue: number;
  progressMax: number;
}

export interface LeaderGapInfo {
  isLeader: boolean;
  leaderName: string;
  percentageGap: number;
  hoursGap: number;
}

const BASIS_POINTS_SCALE = 10_000;

const PERCENTAGE_FORMATTER = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatRankPercentage(value: number): string {
  if (!Number.isFinite(value)) {
    return '0';
  }

  return PERCENTAGE_FORMATTER.format(Math.max(0, value));
}

export function normalizeRankSearchText(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Calcula el avance dentro del escalón actual hacia el siguiente rango oficial
 * replicando la comparación por puntos básicos del calculador del servidor.
 */
export function computeNextRankProgress(
  summary: UserRankSummary,
): NextRankProgress {
  const currentFloorPercentage = summary.rank?.minAbsencePercentage ?? 0;
  const hasEffectiveHours = summary.effectiveCourseTotalHours > 0;

  if (!summary.nextRank) {
    return {
      hasNextRank: false,
      hasEffectiveHours,
      currentFloorPercentage,
      targetPercentage: currentFloorPercentage,
      remainingPercentage: 0,
      remainingHours: 0,
      progressValue: 1,
      progressMax: 1,
    };
  }

  const targetPercentage = summary.nextRank.minAbsencePercentage;
  const remainingPercentage = Math.max(
    0,
    Math.round((targetPercentage - summary.absencePercentage) * 100) / 100,
  );

  const thresholdBasisPoints = Math.round(targetPercentage * 100);
  const remainingHours = hasEffectiveHours
    ? Math.max(
        0,
        Math.ceil(
          (thresholdBasisPoints * summary.effectiveCourseTotalHours) /
            BASIS_POINTS_SCALE,
        ) - Math.max(0, summary.totalMissedHours),
      )
    : 0;

  const span = Math.round((targetPercentage - currentFloorPercentage) * 100) / 100;
  const progressMax = span > 0 ? span : 1;
  const progressValue =
    span > 0
      ? Math.min(
          progressMax,
          Math.max(
            0,
            Math.round((summary.absencePercentage - currentFloorPercentage) * 100) /
              100,
          ),
        )
      : 1;

  return {
    hasNextRank: true,
    hasEffectiveHours,
    currentFloorPercentage,
    targetPercentage,
    remainingPercentage,
    remainingHours,
    progressValue,
    progressMax,
  };
}

export function computeGapToLeader(
  leader: GlobalRankingEntry | null,
  currentUser: GlobalRankingEntry | null,
): LeaderGapInfo | null {
  if (!leader || !currentUser) {
    return null;
  }

  if (leader.userId === currentUser.userId || leader.isCurrentUser) {
    return {
      isLeader: true,
      leaderName: leader.name,
      percentageGap: 0,
      hoursGap: 0,
    };
  }

  return {
    isLeader: false,
    leaderName: leader.name,
    percentageGap: Math.max(
      0,
      Math.round((leader.absencePercentage - currentUser.absencePercentage) * 100) /
        100,
    ),
    hoursGap: Math.max(0, leader.totalMissedHours - currentUser.totalMissedHours),
  };
}

export function filterRankingEntries(
  entries: readonly GlobalRankingEntry[],
  searchQuery: string,
  rankFilterId: string,
): GlobalRankingEntry[] {
  const normalizedQuery = normalizeRankSearchText(searchQuery);

  return entries.filter((entry) => {
    if (rankFilterId === 'unranked') {
      if (entry.rank !== null) {
        return false;
      }
    } else if (rankFilterId !== 'all' && entry.rank?.id !== rankFilterId) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    return normalizeRankSearchText(entry.name).includes(normalizedQuery);
  });
}

export function countUsersPerRankTier(
  ranks: readonly RankTier[],
  entries: readonly GlobalRankingEntry[],
): { countsByRankId: Map<string, number>; unrankedCount: number } {
  const countsByRankId = new Map<string, number>();
  for (const tier of ranks) {
    countsByRankId.set(tier.id, 0);
  }

  let unrankedCount = 0;
  for (const entry of entries) {
    if (!entry.rank) {
      unrankedCount += 1;
      continue;
    }
    countsByRankId.set(
      entry.rank.id,
      (countsByRankId.get(entry.rank.id) ?? 0) + 1,
    );
  }

  return { countsByRankId, unrankedCount };
}

export function getRankTierBand(
  rank: RankTier | null,
  totalTiers: number,
): RankTierBand {
  if (!rank || totalTiers <= 0) {
    return 'none';
  }

  const ratio = rank.level / totalTiers;
  if (ratio >= 0.75) {
    return 'peak';
  }
  if (ratio >= 0.5) {
    return 'high';
  }
  if (ratio >= 0.25) {
    return 'mid';
  }
  return 'base';
}
