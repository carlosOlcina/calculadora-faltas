import 'server-only';
import { Prisma } from '@/generated/prisma/client';
import { BaseDAL } from './base.dal';
import { UnauthorizedError } from '../errors';
import {
  buildGlobalRanking,
  buildRankTiers,
  resolveUserRank,
  type GlobalRankingItem,
  type RankDefinition,
  type RankTier,
  type ResolvedUserRank,
  type UserAttendanceMetricsInput,
} from '../rank-calculator';
import { rankSchemas } from '../schemas';

export interface RankDTO {
  id: string;
  name: string;
  minAbsencePercentage: number;
}

export type RankTierDTO = RankTier;
export type UserRankStatusDTO = ResolvedUserRank;
export type GlobalRankingEntryDTO = GlobalRankingItem;

export interface CreateRankInput {
  name: string;
  minAbsencePercentage: number;
}

export interface UpdateRankInput {
  name?: string;
  minAbsencePercentage?: number;
}

const RANK_SELECT = {
  id: true,
  name: true,
  minAbsencePercentage: true,
} as const;

function mapRankRecord(record: {
  id: string;
  name: string;
  minAbsencePercentage: Prisma.Decimal | number | string;
}): RankDTO {
  return {
    id: record.id,
    name: record.name,
    minAbsencePercentage: Number(record.minAbsencePercentage),
  };
}

function formatPercentageDecimal(value: number): string {
  return value.toFixed(2);
}

/**
 * Capa de acceso a datos para la tabla `rangos` y el ranking global de faltas.
 */
export class RankDAL extends BaseDAL {
  async create(input: CreateRankInput): Promise<RankDTO> {
    const data = this.validate(rankSchemas.create, input);

    return this.execute(async () => {
      const created = await this.db.rank.create({
        data: {
          name: data.name,
          minAbsencePercentage: formatPercentageDecimal(
            data.minAbsencePercentage,
          ),
        },
        select: RANK_SELECT,
      });

      return mapRankRecord(created);
    });
  }

  async findById(id: string): Promise<RankDTO | null> {
    const rankId = this.validate(rankSchemas.id, id);

    return this.execute(async () => {
      const record = await this.db.rank.findUnique({
        where: { id: rankId },
        select: RANK_SELECT,
      });

      return record ? mapRankRecord(record) : null;
    });
  }

  async findByName(name: string): Promise<RankDTO | null> {
    const normalizedName = this.validate(rankSchemas.name, name);

    return this.execute(async () => {
      const record = await this.db.rank.findUnique({
        where: { name: normalizedName },
        select: RANK_SELECT,
      });

      return record ? mapRankRecord(record) : null;
    });
  }

  async listAll(): Promise<RankTierDTO[]> {
    return this.execute(async () => {
      const records = await this.db.rank.findMany({
        select: RANK_SELECT,
        orderBy: { minAbsencePercentage: 'asc' },
      });

      return buildRankTiers(records.map(mapRankRecord));
    });
  }

  async update(id: string, input: UpdateRankInput): Promise<RankDTO> {
    const rankId = this.validate(rankSchemas.id, id);
    const parsed = this.validate(rankSchemas.update, input);

    const data: { name?: string; minAbsencePercentage?: string } = {};
    if (parsed.name !== undefined) {
      data.name = parsed.name;
    }
    if (parsed.minAbsencePercentage !== undefined) {
      data.minAbsencePercentage = formatPercentageDecimal(
        parsed.minAbsencePercentage,
      );
    }

    return this.execute(async () => {
      const updated = await this.db.rank.update({
        where: { id: rankId },
        data,
        select: RANK_SELECT,
      });

      return mapRankRecord(updated);
    });
  }

  async delete(id: string): Promise<void> {
    const rankId = this.validate(rankSchemas.id, id);

    await this.execute(() =>
      this.db.rank.delete({
        where: { id: rankId },
      }),
    );
  }

  /**
   * Calcula el porcentaje total de ausencia y el rango actual (y siguiente) del usuario.
   */
  async getUserRank(userId: string): Promise<UserRankStatusDTO> {
    const validUserId = this.validate(rankSchemas.userId, userId);

    return this.execute(async () => {
      const [user, unjustifiedAbsences, rankRecords] = await Promise.all([
        this.db.user.findUnique({
          where: { id: validUserId },
          select: {
            id: true,
            name: true,
            courseId: true,
            course: {
              select: { totalHours: true },
            },
            convalidatedSubjects: {
              select: {
                subjectId: true,
                subject: {
                  select: { hours: true, courseId: true },
                },
              },
            },
          },
        }),
        this.db.absence.findMany({
          where: { userId: validUserId, justified: false },
          select: {
            subjectId: true,
            hoursMissed: true,
            subject: {
              select: { courseId: true },
            },
          },
        }),
        this.db.rank.findMany({
          select: RANK_SELECT,
          orderBy: { minAbsencePercentage: 'asc' },
        }),
      ]);

      if (!user) {
        throw new UnauthorizedError('El usuario autenticado no existe.');
      }

      const convalidatedSubjectIds = new Set<string>();
      let convalidatedHours = 0;

      for (const entry of user.convalidatedSubjects) {
        if (entry.subject.courseId === user.courseId) {
          convalidatedSubjectIds.add(entry.subjectId);
          convalidatedHours += entry.subject.hours;
        }
      }

      let totalMissedHours = 0;
      for (const absence of unjustifiedAbsences) {
        if (
          absence.subject.courseId === user.courseId &&
          !convalidatedSubjectIds.has(absence.subjectId)
        ) {
          totalMissedHours += absence.hoursMissed;
        }
      }

      const tiers = buildRankTiers(rankRecords.map(mapRankRecord));
      return resolveUserRank(
        {
          userId: user.id,
          name: user.name,
          courseTotalHours: user.course.totalHours,
          convalidatedHours,
          totalMissedHours,
        },
        tiers,
      );
    });
  }

  /**
   * Devuelve el ranking global de todos los usuarios ordenados del más faltón al menos faltón.
   */
  async getGlobalRanking(
    requesterUserId?: string,
  ): Promise<GlobalRankingEntryDTO[]> {
    const validRequesterId =
      requesterUserId !== undefined
        ? this.validate(rankSchemas.userId, requesterUserId)
        : undefined;

    return this.execute(async () => {
      const [rankRecords, users, absenceGroups, subjects] = await Promise.all([
        this.db.rank.findMany({
          select: RANK_SELECT,
          orderBy: { minAbsencePercentage: 'asc' },
        }),
        this.db.user.findMany({
          select: {
            id: true,
            name: true,
            courseId: true,
            course: {
              select: { totalHours: true },
            },
            convalidatedSubjects: {
              select: {
                subjectId: true,
                subject: {
                  select: { hours: true, courseId: true },
                },
              },
            },
          },
        }),
        this.db.absence.groupBy({
          by: ['userId', 'subjectId'],
          where: { justified: false },
          _sum: { hoursMissed: true },
        }),
        this.db.subject.findMany({
          select: { id: true, courseId: true },
        }),
      ]);

      if (
        validRequesterId !== undefined &&
        !users.some((user) => user.id === validRequesterId)
      ) {
        throw new UnauthorizedError('El usuario autenticado no existe.');
      }

      const subjectCourseById = new Map<string, string>(
        subjects.map((subject) => [subject.id, subject.courseId]),
      );

      const userCourseById = new Map<string, string>();
      const convalidatedByUser = new Map<string, Set<string>>();
      const convalidatedHoursByUser = new Map<string, number>();

      for (const user of users) {
        userCourseById.set(user.id, user.courseId);
        const convalidatedSet = new Set<string>();
        let convalidatedHours = 0;

        for (const entry of user.convalidatedSubjects) {
          if (entry.subject.courseId === user.courseId) {
            convalidatedSet.add(entry.subjectId);
            convalidatedHours += entry.subject.hours;
          }
        }

        convalidatedByUser.set(user.id, convalidatedSet);
        convalidatedHoursByUser.set(user.id, convalidatedHours);
      }

      const missedHoursByUser = new Map<string, number>();
      for (const group of absenceGroups) {
        const userCourseId = userCourseById.get(group.userId);
        const subjectCourseId = subjectCourseById.get(group.subjectId);
        if (!userCourseId || subjectCourseId !== userCourseId) {
          continue;
        }

        if (convalidatedByUser.get(group.userId)?.has(group.subjectId)) {
          continue;
        }

        const sumHours = group._sum?.hoursMissed ?? 0;
        if (sumHours > 0) {
          missedHoursByUser.set(
            group.userId,
            (missedHoursByUser.get(group.userId) ?? 0) + sumHours,
          );
        }
      }

      const metricsInputs: UserAttendanceMetricsInput[] = users.map((user) => ({
        userId: user.id,
        name: user.name,
        courseTotalHours: user.course.totalHours,
        convalidatedHours: convalidatedHoursByUser.get(user.id) ?? 0,
        totalMissedHours: missedHoursByUser.get(user.id) ?? 0,
      }));

      const rankDefs: RankDefinition[] = rankRecords.map(mapRankRecord);
      return buildGlobalRanking(metricsInputs, rankDefs);
    });
  }
}

export const rankDal = new RankDAL();
