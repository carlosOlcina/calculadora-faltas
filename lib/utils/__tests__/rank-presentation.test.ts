import { describe, expect, it } from 'vitest';
import type {
  GlobalRankingEntry,
  RankTier,
  UserRankSummary,
} from '@/lib/interfaces/rank';
import {
  computeGapToLeader,
  computeNextRankProgress,
  countUsersPerRankTier,
  filterRankingEntries,
  formatRankPercentage,
  getRankTierBand,
} from '../rank-presentation';

const TIERS: RankTier[] = [
  { id: 'r1', name: 'Asistente Ejemplar', minAbsencePercentage: 0, level: 1 },
  { id: 'r2', name: 'Faltón Principiante', minAbsencePercentage: 2, level: 2 },
  { id: 'r3', name: 'Escapista Ocasional', minAbsencePercentage: 5, level: 3 },
  { id: 'r4', name: 'Veterano del Pasillo', minAbsencePercentage: 10, level: 4 },
  { id: 'r5', name: 'Maestro del Límite', minAbsencePercentage: 15, level: 5 },
  { id: 'r6', name: 'Fantasma del Aula', minAbsencePercentage: 25, level: 6 },
  { id: 'r7', name: 'Leyenda de las Faltas', minAbsencePercentage: 40, level: 7 },
  { id: 'r8', name: 'Entidad Mitológica', minAbsencePercentage: 60, level: 8 },
];

const ENTRIES: GlobalRankingEntry[] = [
  {
    position: 1,
    userId: 'u1',
    name: 'Mateo Ruiz',
    rank: TIERS[7],
    absencePercentage: 63.5,
    totalMissedHours: 610,
    effectiveCourseTotalHours: 960,
    isCurrentUser: false,
  },
  {
    position: 2,
    userId: 'u2',
    name: 'Lucía Gómez',
    rank: TIERS[4],
    absencePercentage: 16.15,
    totalMissedHours: 155,
    effectiveCourseTotalHours: 960,
    isCurrentUser: true,
  },
  {
    position: 3,
    userId: 'u3',
    name: 'Álex Peña',
    rank: null,
    absencePercentage: 0,
    totalMissedHours: 0,
    effectiveCourseTotalHours: 960,
    isCurrentUser: false,
  },
];

describe('rank-presentation', () => {
  it('formatea porcentajes en español sin decimales innecesarios', () => {
    expect(formatRankPercentage(0)).toBe('0');
    expect(formatRankPercentage(15)).toBe('15');
    expect(formatRankPercentage(16.2)).toBe('16,2');
    expect(formatRankPercentage(16.25)).toBe('16,25');
    expect(formatRankPercentage(Number.NaN)).toBe('0');
  });

  it('calcula horas y porcentaje restantes hacia el siguiente rango', () => {
    const summary: UserRankSummary = {
      userId: 'u2',
      name: 'Lucía Gómez',
      absencePercentage: 16.15,
      totalMissedHours: 155,
      effectiveCourseTotalHours: 960,
      rank: TIERS[4],
      nextRank: TIERS[5],
    };

    const progress = computeNextRankProgress(summary);
    expect(progress).toEqual({
      hasNextRank: true,
      hasEffectiveHours: true,
      currentFloorPercentage: 15,
      targetPercentage: 25,
      remainingPercentage: 8.85,
      remainingHours: 85, // 25% de 960 = 240 h -> 240 - 155 = 85 h
      progressValue: 1.15,
      progressMax: 10,
    });
  });

  it('maneja el rango máximo y ausencia de horas efectivas', () => {
    const maxSummary: UserRankSummary = {
      userId: 'u1',
      name: 'Mateo Ruiz',
      absencePercentage: 63.5,
      totalMissedHours: 610,
      effectiveCourseTotalHours: 960,
      rank: TIERS[7],
      nextRank: null,
    };

    expect(computeNextRankProgress(maxSummary)).toEqual({
      hasNextRank: false,
      hasEffectiveHours: true,
      currentFloorPercentage: 60,
      targetPercentage: 60,
      remainingPercentage: 0,
      remainingHours: 0,
      progressValue: 1,
      progressMax: 1,
    });

    const zeroHoursSummary: UserRankSummary = {
      userId: 'u4',
      name: 'Nora',
      absencePercentage: 0,
      totalMissedHours: 0,
      effectiveCourseTotalHours: 0,
      rank: null,
      nextRank: TIERS[1],
    };

    expect(computeNextRankProgress(zeroHoursSummary).hasEffectiveHours).toBe(
      false,
    );
    expect(computeNextRankProgress(zeroHoursSummary).remainingHours).toBe(0);
  });

  it('calcula la diferencia respecto al líder global', () => {
    expect(computeGapToLeader(ENTRIES[0], ENTRIES[1])).toEqual({
      isLeader: false,
      leaderName: 'Mateo Ruiz',
      percentageGap: 47.35,
      hoursGap: 455,
    });

    expect(
      computeGapToLeader(
        { ...ENTRIES[0], isCurrentUser: true },
        { ...ENTRIES[0], isCurrentUser: true },
      ),
    ).toEqual({
      isLeader: true,
      leaderName: 'Mateo Ruiz',
      percentageGap: 0,
      hoursGap: 0,
    });
  });

  it('filtra entradas por nombre sin distinción de tildes ni mayúsculas y por rango', () => {
    expect(filterRankingEntries(ENTRIES, 'lucia', 'all')).toEqual([ENTRIES[1]]);
    expect(filterRankingEntries(ENTRIES, 'ALEX', 'unranked')).toEqual([
      ENTRIES[2],
    ]);
    expect(filterRankingEntries(ENTRIES, '', 'r8')).toEqual([ENTRIES[0]]);
    expect(filterRankingEntries(ENTRIES, 'lucia', 'r8')).toEqual([]);
  });

  it('cuenta usuarios por escalón de rango y clasifica bandas visuales', () => {
    const { countsByRankId, unrankedCount } = countUsersPerRankTier(
      TIERS,
      ENTRIES,
    );
    expect(countsByRankId.get('r8')).toBe(1);
    expect(countsByRankId.get('r5')).toBe(1);
    expect(countsByRankId.get('r1')).toBe(0);
    expect(unrankedCount).toBe(1);

    expect(getRankTierBand(null, 8)).toBe('none');
    expect(getRankTierBand(TIERS[0], 8)).toBe('base');
    expect(getRankTierBand(TIERS[2], 8)).toBe('mid');
    expect(getRankTierBand(TIERS[4], 8)).toBe('high');
    expect(getRankTierBand(TIERS[7], 8)).toBe('peak');
  });
});
