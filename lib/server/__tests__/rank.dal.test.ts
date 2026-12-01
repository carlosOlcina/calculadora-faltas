import { describe, expect, it } from 'vitest';
import { Prisma, type PrismaClient } from '@/generated/prisma/client';
import { RankDAL } from '../dal/rank.dal';
import {
  NotFoundError,
  UnauthorizedError,
  UniqueConstraintError,
  ValidationError,
} from '../errors';

const COURSE_1 = '11111111-1111-4111-8111-111111111111';
const COURSE_2 = '22222222-2222-4222-8222-222222222222';
const USER_1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const USER_3 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const UNKNOWN_USER = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

const SUBJ_1A = '00000000-0000-4000-8000-000000000001';
const SUBJ_1B = '00000000-0000-4000-8000-000000000002';
const SUBJ_2A = '00000000-0000-4000-8000-000000000003';

interface MockRankRow {
  id: string;
  name: string;
  minAbsencePercentage: string;
}

interface MockUserRow {
  id: string;
  name: string;
  courseId: string;
  courseTotalHours: number;
  convalidatedSubjectIds: string[];
}

interface MockSubjectRow {
  id: string;
  hours: number;
  courseId: string;
}

interface MockAbsenceRow {
  userId: string;
  subjectId: string;
  hoursMissed: number;
  justified: boolean;
}

function createInMemoryRankPrisma() {
  let nextRankIdx = 1;
  const ranks: MockRankRow[] = [
    {
      id: '90000000-0000-4000-8000-000000000001',
      name: 'Asistente Ejemplar',
      minAbsencePercentage: '0.00',
    },
    {
      id: '90000000-0000-4000-8000-000000000002',
      name: 'Escapista Ocasional',
      minAbsencePercentage: '5.00',
    },
    {
      id: '90000000-0000-4000-8000-000000000003',
      name: 'Maestro del Límite',
      minAbsencePercentage: '15.00',
    },
    {
      id: '90000000-0000-4000-8000-000000000004',
      name: 'Fantasma del Aula',
      minAbsencePercentage: '25.00',
    },
  ];

  const subjects: MockSubjectRow[] = [
    { id: SUBJ_1A, hours: 200, courseId: COURSE_1 },
    { id: SUBJ_1B, hours: 300, courseId: COURSE_1 },
    { id: SUBJ_2A, hours: 250, courseId: COURSE_2 },
  ];
  const subjectById = new Map(subjects.map((s) => [s.id, s]));

  const users: MockUserRow[] = [
    {
      id: USER_1,
      name: 'Lucía',
      courseId: COURSE_1,
      courseTotalHours: 1000,
      convalidatedSubjectIds: [SUBJ_1A], // 200h convalidadas -> 800h efectivas
    },
    {
      id: USER_2,
      name: 'Mateo',
      courseId: COURSE_1,
      courseTotalHours: 1000,
      convalidatedSubjectIds: [],
    },
    {
      id: USER_3,
      name: 'Sofía',
      courseId: COURSE_2,
      courseTotalHours: 1000,
      convalidatedSubjectIds: [],
    },
  ];

  const absences: MockAbsenceRow[] = [
    // Lucía: 120h injustificadas en SUBJ_1B + 40h justificadas + 50h en SUBJ_1A convalidada + 99h en otro curso
    { userId: USER_1, subjectId: SUBJ_1B, hoursMissed: 120, justified: false },
    { userId: USER_1, subjectId: SUBJ_1B, hoursMissed: 40, justified: true },
    { userId: USER_1, subjectId: SUBJ_1A, hoursMissed: 50, justified: false },
    { userId: USER_1, subjectId: SUBJ_2A, hoursMissed: 99, justified: false },
    // Mateo: 260h injustificadas sobre 1000h = 26%
    { userId: USER_2, subjectId: SUBJ_1A, hoursMissed: 260, justified: false },
    // Sofía: 0 faltas injustificadas (solo justificadas) = 0%
    { userId: USER_3, subjectId: SUBJ_2A, hoursMissed: 30, justified: true },
  ];

  const client = {
    rank: {
      create: async ({
        data,
      }: {
        data: { name: string; minAbsencePercentage: string };
      }) => {
        const dupName = ranks.some((r) => r.name === data.name);
        const dupPct = ranks.some(
          (r) =>
            Number(r.minAbsencePercentage) === Number(data.minAbsencePercentage),
        );
        if (dupName || dupPct) {
          throw new Prisma.PrismaClientKnownRequestError(
            'Unique constraint failed',
            {
              code: 'P2002',
              clientVersion: '7.10.1',
              meta: { target: dupName ? ['nombre'] : ['porcentaje_ausencia'] },
            },
          );
        }

        const created: MockRankRow = {
          id: `90000000-0000-4000-8000-${String(10 + nextRankIdx++).padStart(12, '0')}`,
          name: data.name,
          minAbsencePercentage: data.minAbsencePercentage,
        };
        ranks.push(created);
        return created;
      },
      findUnique: async ({
        where,
      }: {
        where: { id?: string; name?: string };
      }) => {
        return (
          ranks.find(
            (r) =>
              (where.id !== undefined && r.id === where.id) ||
              (where.name !== undefined && r.name === where.name),
          ) ?? null
        );
      },
      findMany: async () => {
        return [...ranks].sort(
          (a, b) =>
            Number(a.minAbsencePercentage) - Number(b.minAbsencePercentage),
        );
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { name?: string; minAbsencePercentage?: string };
      }) => {
        const index = ranks.findIndex((r) => r.id === where.id);
        if (index === -1) {
          throw new Prisma.PrismaClientKnownRequestError('Record not found', {
            code: 'P2025',
            clientVersion: '7.10.1',
          });
        }

        const nextName = data.name ?? ranks[index].name;
        const nextPct =
          data.minAbsencePercentage ?? ranks[index].minAbsencePercentage;
        const conflict = ranks.some(
          (r, i) =>
            i !== index &&
            (r.name === nextName ||
              Number(r.minAbsencePercentage) === Number(nextPct)),
        );
        if (conflict) {
          throw new Prisma.PrismaClientKnownRequestError(
            'Unique constraint failed',
            {
              code: 'P2002',
              clientVersion: '7.10.1',
            },
          );
        }

        ranks[index] = {
          ...ranks[index],
          name: nextName,
          minAbsencePercentage: nextPct,
        };
        return ranks[index];
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const index = ranks.findIndex((r) => r.id === where.id);
        if (index === -1) {
          throw new Prisma.PrismaClientKnownRequestError('Record not found', {
            code: 'P2025',
            clientVersion: '7.10.1',
          });
        }
        const [deleted] = ranks.splice(index, 1);
        return deleted;
      },
    },
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => {
        const user = users.find((u) => u.id === where.id);
        if (!user) return null;

        return {
          id: user.id,
          name: user.name,
          courseId: user.courseId,
          course: { totalHours: user.courseTotalHours },
          convalidatedSubjects: user.convalidatedSubjectIds.map((subjectId) => {
            const subj = subjectById.get(subjectId)!;
            return {
              subjectId,
              subject: { hours: subj.hours, courseId: subj.courseId },
            };
          }),
        };
      },
      findMany: async () => {
        return users.map((user) => ({
          id: user.id,
          name: user.name,
          courseId: user.courseId,
          course: { totalHours: user.courseTotalHours },
          convalidatedSubjects: user.convalidatedSubjectIds.map((subjectId) => {
            const subj = subjectById.get(subjectId)!;
            return {
              subjectId,
              subject: { hours: subj.hours, courseId: subj.courseId },
            };
          }),
        }));
      },
    },
    subject: {
      findMany: async () =>
        subjects.map((s) => ({ id: s.id, courseId: s.courseId })),
    },
    absence: {
      findMany: async ({
        where,
      }: {
        where: { userId: string; justified: boolean };
      }) => {
        return absences
          .filter(
            (a) =>
              a.userId === where.userId && a.justified === where.justified,
          )
          .map((a) => ({
            subjectId: a.subjectId,
            hoursMissed: a.hoursMissed,
            subject: {
              courseId: subjectById.get(a.subjectId)!.courseId,
            },
          }));
      },
      groupBy: async ({
        where,
      }: {
        where: { justified: boolean };
      }) => {
        const sums = new Map<string, number>();
        for (const row of absences) {
          if (row.justified !== where.justified) continue;
          const key = `${row.userId}|${row.subjectId}`;
          sums.set(key, (sums.get(key) ?? 0) + row.hoursMissed);
        }
        return Array.from(sums.entries()).map(([key, hoursMissed]) => {
          const [userId, subjectId] = key.split('|');
          return {
            userId,
            subjectId,
            _sum: { hoursMissed },
          };
        });
      },
    },
  };

  return client as unknown as PrismaClient;
}

describe('RankDAL', () => {
  it('lista rangos ordenados ascendentemente con niveles y soporta CRUD con validación', async () => {
    const dal = new RankDAL(createInMemoryRankPrisma());

    const initial = await dal.listAll();
    expect(initial).toHaveLength(4);
    expect(initial.map((r) => [r.level, r.name, r.minAbsencePercentage])).toEqual(
      [
        [1, 'Asistente Ejemplar', 0],
        [2, 'Escapista Ocasional', 5],
        [3, 'Maestro del Límite', 15],
        [4, 'Fantasma del Aula', 25],
      ],
    );

    const created = await dal.create({
      name: 'Entidad Mitológica',
      minAbsencePercentage: 60.5,
    });
    expect(created).toMatchObject({
      name: 'Entidad Mitológica',
      minAbsencePercentage: 60.5,
    });

    const foundByName = await dal.findByName('Entidad Mitológica');
    expect(foundByName?.id).toBe(created.id);

    const updated = await dal.update(created.id, {
      minAbsencePercentage: 55,
    });
    expect(updated.minAbsencePercentage).toBe(55);

    await dal.delete(created.id);
    expect(await dal.findById(created.id)).toBeNull();
  });

  it('rechaza entradas inválidas y traduce errores P2002 / P2025', async () => {
    const dal = new RankDAL(createInMemoryRankPrisma());

    await expect(
      dal.create({ name: '   ', minAbsencePercentage: 10 }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      dal.create({ name: 'Inválido', minAbsencePercentage: -1 }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      dal.create({ name: 'Inválido', minAbsencePercentage: 101 }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      dal.create({ name: 'Inválido', minAbsencePercentage: 10.123 }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      dal.create({ name: 'Asistente Ejemplar', minAbsencePercentage: 90 }),
    ).rejects.toBeInstanceOf(UniqueConstraintError);

    await expect(
      dal.update('90000000-0000-4000-8000-000000000999', { name: 'Otro' }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('calcula el porcentaje de ausencia global y rango del usuario excluyendo justificadas, convalidadas y otros cursos', async () => {
    const dal = new RankDAL(createInMemoryRankPrisma());

    // Lucía: 120h injustificadas / (1000 - 200)h = 15% exacto -> Maestro del Límite
    const luciaRank = await dal.getUserRank(USER_1);
    expect(luciaRank).toEqual({
      userId: USER_1,
      name: 'Lucía',
      absencePercentage: 15,
      totalMissedHours: 120,
      effectiveCourseTotalHours: 800,
      rank: {
        id: '90000000-0000-4000-8000-000000000003',
        name: 'Maestro del Límite',
        minAbsencePercentage: 15,
        level: 3,
      },
      nextRank: {
        id: '90000000-0000-4000-8000-000000000004',
        name: 'Fantasma del Aula',
        minAbsencePercentage: 25,
        level: 4,
      },
    });

    await expect(dal.getUserRank(UNKNOWN_USER)).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });

  it('devuelve el ranking global ordenado del más faltón al menos faltón con nombre, rango y porcentaje', async () => {
    const dal = new RankDAL(createInMemoryRankPrisma());

    const ranking = await dal.getGlobalRanking(USER_1);
    expect(ranking).toEqual([
      {
        position: 1,
        userId: USER_2,
        name: 'Mateo',
        absencePercentage: 26,
        totalMissedHours: 260,
        effectiveCourseTotalHours: 1000,
        rank: {
          id: '90000000-0000-4000-8000-000000000004',
          name: 'Fantasma del Aula',
          minAbsencePercentage: 25,
          level: 4,
        },
      },
      {
        position: 2,
        userId: USER_1,
        name: 'Lucía',
        absencePercentage: 15,
        totalMissedHours: 120,
        effectiveCourseTotalHours: 800,
        rank: {
          id: '90000000-0000-4000-8000-000000000003',
          name: 'Maestro del Límite',
          minAbsencePercentage: 15,
          level: 3,
        },
      },
      {
        position: 3,
        userId: USER_3,
        name: 'Sofía',
        absencePercentage: 0,
        totalMissedHours: 0,
        effectiveCourseTotalHours: 1000,
        rank: {
          id: '90000000-0000-4000-8000-000000000001',
          name: 'Asistente Ejemplar',
          minAbsencePercentage: 0,
          level: 1,
        },
      },
    ]);

    await expect(dal.getGlobalRanking(UNKNOWN_USER)).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });
});
