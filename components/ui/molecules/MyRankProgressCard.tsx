import type { GlobalRankingEntry, UserRankSummary } from '@/lib/interfaces/rank';
import {
  computeGapToLeader,
  computeNextRankProgress,
  formatRankPercentage,
} from '@/lib/utils/rank-presentation';
import { Badge, Button, Heading, ProgressBar, Text } from '../atoms';
import { RankTierBadge } from './RankTierBadge';

export interface MyRankProgressCardProps {
  myRank: UserRankSummary | null;
  currentUserEntry: GlobalRankingEntry | null;
  leaderEntry: GlobalRankingEntry | null;
  totalParticipants: number;
  totalTiers: number;
  onJumpToCurrentUser: () => void;
}

export function MyRankProgressCard({
  myRank,
  currentUserEntry,
  leaderEntry,
  totalParticipants,
  totalTiers,
  onJumpToCurrentUser,
}: MyRankProgressCardProps) {
  if (!myRank) {
    return (
      <section className="cf-ranking-panel" aria-label="Tu posición y progreso">
        <div className="cf-ranking-panel-head">
          <Heading level={2} className="cf-ranking-panel-title">
            Tu posición y progreso
          </Heading>
        </div>
        <Text variant="muted">
          No hay métricas disponibles para calcular tu rango en este momento.
        </Text>
      </section>
    );
  }

  const progress = computeNextRankProgress(myRank);
  const gapToLeader = computeGapToLeader(leaderEntry, currentUserEntry);

  return (
    <section className="cf-ranking-panel" aria-label="Tu posición y progreso">
      <div className="cf-ranking-panel-head">
        <Heading level={2} className="cf-ranking-panel-title">
          Tu posición y progreso
        </Heading>
        {currentUserEntry ? (
          <Badge mono tone="accent">
            Puesto #{currentUserEntry.position} de {totalParticipants}
          </Badge>
        ) : null}
      </div>

      <div className="cf-my-rank-body">
        <div className="cf-my-rank-summary">
          <div className="cf-my-rank-tier">
            <span className="cf-my-rank-name">
              {myRank.rank ? myRank.rank.name : 'Sin rango asignado'}
            </span>
            <RankTierBadge
              rank={myRank.rank}
              totalTiers={totalTiers}
              showName={false}
            />
          </div>

          <div className="cf-my-rank-metrics">
            <span className="cf-my-rank-pct cf-text-mono">
              {formatRankPercentage(myRank.absencePercentage)} %
            </span>
            <Text as="span" variant="hint" className="cf-text-mono">
              {myRank.totalMissedHours} / {myRank.effectiveCourseTotalHours} h
            </Text>
          </div>
        </div>

        <div className="cf-my-rank-meter">
          <ProgressBar
            value={progress.progressValue}
            max={progress.progressMax}
            label={
              myRank.nextRank
                ? `Progreso hacia ${myRank.nextRank.name}`
                : 'Rango máximo alcanzado'
            }
          />
          <Text as="p" variant="hint">
            {myRank.nextRank ? (
              <>
                Faltan{' '}
                <span className="cf-text-mono">
                  {formatRankPercentage(progress.remainingPercentage)}
                </span>{' '}
                %
                {progress.hasEffectiveHours ? (
                  <>
                    {' '}
                    (aprox.{' '}
                    <span className="cf-text-mono">
                      {progress.remainingHours}
                    </span>{' '}
                    h)
                  </>
                ) : null}{' '}
                para {myRank.nextRank.name} (
                <span className="cf-text-mono">
                  {formatRankPercentage(myRank.nextRank.minAbsencePercentage)}
                </span>{' '}
                %).
              </>
            ) : (
              'Has alcanzado el rango máximo del catálogo.'
            )}
          </Text>
        </div>
      </div>

      <div className="cf-my-rank-footer">
        <Text as="span" variant="hint">
          {gapToLeader ? (
            gapToLeader.isLeader ? (
              'Encabezas la clasificación global.'
            ) : (
              <>
                A{' '}
                <span className="cf-text-mono">
                  {formatRankPercentage(gapToLeader.percentageGap)}
                </span>{' '}
                % del puesto #1 ({gapToLeader.leaderName}).
              </>
            )
          ) : (
            'Calculado sobre faltas injustificadas de asignaturas activas.'
          )}
        </Text>

        {currentUserEntry ? (
          <Button
            type="button"
            variant="primary"
            size="compact"
            onClick={onJumpToCurrentUser}
          >
            Ir a mi fila (#{currentUserEntry.position})
          </Button>
        ) : null}
      </div>
    </section>
  );
}
