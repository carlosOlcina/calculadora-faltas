import { describe, expect, it } from 'vitest';
import {
  buildGlobalRanking,
  buildRankTiers,
  computeAbsencePercentage,
  computeEffectiveCourseHours,
  resolveRankForAttendance,
  type RankDefinition,
  type UserAttendanceMetricsInput,
} from '../rank-calculator';

const SAMPLE_RANKS: RankDefinition[] = [
  { id: 'r-40', name: 'Leyenda de las Faltas', minAbsencePercentage: 40 },
  { id: 'r-0', name: 'Asistente Ejemplar', minAbsencePercentage: 0 },
  { id: 'r-15', name: 'Maestro del Límite', minAbsencePercentage: 15 },
  { id: 'r-5', name: 'Escapista Ocasional', minAbsencePercentage: 5 },
  { id: 'r-25', name: 'Fantasma del Aula', minAbsencePercentage: 25 },
];

describe('rank-calculator', () => {
  it('ordena los rangos de menor a mayor porcentaje y asigna niveles 1..N', () => {
    const tiers = buildRankTiers(SAMPLE_RANKS);
    expect(tiers.map((t) => ({ name: t.name, level: t.level }))).toEqual([
      { name: 'Asistente Ejemplar', level: 1 },
      { name: 'Escapista Ocasional', level: 2 },
      { name: 'Maestro del Límite', level: 3 },
      { name: 'Fantasma del Aula', level: 4 },
      { name: 'Leyenda de las Faltas', level: 5 },
    ]);
  });

  it('calcula horas efectivas y porcentaje de ausencia global con 2 decimales', () => {
    expect(computeEffectiveCourseHours(960, 200)).toBe(760);
    expect(computeEffectiveCourseHours(200, 300)).toBe(0);
    expect(computeAbsencePercentage(0, 960)).toBe(0);
    expect(computeAbsencePercentage(50, 0)).toBe(0);
    expect(computeAbsencePercentage(48, 960)).toBe(5);
    expect(computeAbsencePercentage(100, 960)).toBe(10.42);
  });

  it('resuelve el rango con exactitud sin errores de punto flotante (p. ej. 29/100)', () => {
    const tiers = buildRankTiers([
      { id: 'r-0', name: 'Base', minAbsencePercentage: 0 },
      { id: 'r-15', name: 'Límite', minAbsencePercentage: 15 },
      { id: 'r-29', name: 'Exacto 29', minAbsencePercentage: 29 },
      { id: 'r-50', name: 'Top', minAbsencePercentage: 50 },
    ]);

    const exact29 = resolveRankForAttendance(29, 100, tiers);
    expect(exact29.rank?.name).toBe('Exacto 29');
    expect(exact29.nextRank?.name).toBe('Top');

    const justBelow15 = resolveRankForAttendance(143, 960, tiers);
    expect(justBelow15.rank?.name).toBe('Base');
    expect(justBelow15.nextRank?.name).toBe('Límite');

    const exact15 = resolveRankForAttendance(144, 960, tiers);
    expect(exact15.rank?.name).toBe('Límite');
    expect(exact15.nextRank?.name).toBe('Exacto 29');

    const top = resolveRankForAttendance(80, 100, tiers);
    expect(top.rank?.name).toBe('Top');
    expect(top.nextRank).toBeNull();
  });

  it('devuelve null si no hay rangos configurados o no se alcanza el umbral mínimo', () => {
    expect(resolveRankForAttendance(10, 100, [])).toEqual({
      rank: null,
      nextRank: null,
    });

    const highStartTiers = buildRankTiers([
      { id: 'r-5', name: 'Escapista', minAbsencePercentage: 5 },
    ]);
    expect(resolveRankForAttendance(0, 960, highStartTiers)).toEqual({
      rank: null,
      nextRank: {
        id: 'r-5',
        name: 'Escapista',
        minAbsencePercentage: 5,
        level: 1,
      },
    });
  });

  it('construye el ranking global ordenado del más faltón al menos faltón con desempates deterministas', () => {
    const users: UserAttendanceMetricsInput[] = [
      {
        userId: 'u-carlos',
        name: 'Carlos',
        courseTotalHours: 960,
        convalidatedHours: 0,
        totalMissedHours: 0,
      },
      {
        userId: 'u-ana',
        name: 'Ana',
        courseTotalHours: 960,
        convalidatedHours: 0,
        totalMissedHours: 0,
      },
      {
        userId: 'u-elena',
        name: 'Elena',
        courseTotalHours: 960,
        convalidatedHours: 0,
        totalMissedHours: 96, // 10%
      },
      {
        userId: 'u-bruno',
        name: 'Bruno',
        courseTotalHours: 1040,
        convalidatedHours: 0,
        totalMissedHours: 104, // 10% con más horas faltadas
      },
      {
        userId: 'u-diego',
        name: 'Diego',
        courseTotalHours: 960,
        convalidatedHours: 360, // 600 efectivas
        totalMissedHours: 180, // 30%
      },
    ];

    const ranking = buildGlobalRanking(users, SAMPLE_RANKS);
    expect(ranking.map((entry) => entry.name)).toEqual([
      'Diego',
      'Bruno',
      'Elena',
      'Ana',
      'Carlos',
    ]);
    expect(ranking.map((entry) => entry.position)).toEqual([1, 2, 3, 4, 5]);
    expect(ranking[0]).toMatchObject({
      absencePercentage: 30,
      effectiveCourseTotalHours: 600,
      rank: { name: 'Fantasma del Aula', level: 4 },
    });
    expect(ranking[1]).toMatchObject({
      absencePercentage: 10,
      rank: { name: 'Escapista Ocasional', level: 2 },
    });
    expect(ranking[3]).toMatchObject({
      absencePercentage: 0,
      rank: { name: 'Asistente Ejemplar', level: 1 },
    });
  });
});
