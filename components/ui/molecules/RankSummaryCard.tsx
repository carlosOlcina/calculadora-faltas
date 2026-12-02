import Link from 'next/link';
import type { UserRankSummary } from '@/lib/interfaces/rank';
import {
  computeNextRankProgress,
  formatRankPercentage,
} from '@/lib/utils/rank-presentation';
import {
  Badge,
  Button,
  Heading,
  Icon,
  ProgressBar,
  StatusBanner,
  Text,
} from '../atoms';
import { RankTierBadge } from './RankTierBadge';

export interface RankSummaryCardProps {
  myRank: UserRankSummary | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function RankSummaryCard({
  myRank,
  loading,
  error,
  onRetry,
}: RankSummaryCardProps) {
  if (loading && !myRank) {
    return (
      <section
        className="cf-rank-spotlight"
        role="status"
        aria-busy="true"
        aria-label="Cargando tu rango actual"
      >
        <div className="cf-rank-spotlight-main">
          <div className="cf-skeleton-line" />
          <div className="cf-skeleton-line" />
        </div>
        <div className="cf-skeleton-pill" />
      </section>
    );
  }

  if (error && !myRank) {
    return (
      <section className="cf-rank-spotlight" aria-label="Resumen de rango">
        <div className="cf-rank-spotlight-main">
          <StatusBanner tone="error">{error}</StatusBanner>
        </div>
        <div className="cf-rank-spotlight-actions">
          <Button
            type="button"
            variant="secondary"
            size="compact"
            onClick={onRetry}
          >
            <Icon name="rotate-ccw" />
            Reintentar
          </Button>
          <Link
            href="/ranking"
            className="cf-button cf-rank-spotlight-link"
            data-variant="secondary"
            data-size="compact"
          >
            <span>Ver ranking global</span>
            <Icon name="arrow-right" />
          </Link>
        </div>
      </section>
    );
  }

  if (!myRank) {
    return null;
  }

  const progress = computeNextRankProgress(myRank);
  const formattedPct = formatRankPercentage(myRank.absencePercentage);

  return (
    <section className="cf-rank-spotlight" aria-label="Tu rango actual">
      <div className="cf-rank-spotlight-main">
        <div className="cf-rank-spotlight-header">
          <div className="cf-rank-spotlight-identity">
            <Heading level={2} className="cf-subjects-section-title">
              {myRank.rank ? myRank.rank.name : 'Sin rango asignado'}
            </Heading>
            <RankTierBadge rank={myRank.rank} showName={false} />
          </div>
          <Badge mono>
            {formattedPct} % · {myRank.totalMissedHours} /{' '}
            {myRank.effectiveCourseTotalHours} h
          </Badge>
        </div>

        <div className="cf-rank-spotlight-progress">
          <ProgressBar
            value={progress.progressValue}
            max={progress.progressMax}
            label={
              myRank.nextRank
                ? `Progreso hacia ${myRank.nextRank.name}`
                : 'Progreso máximo de rango completado'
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
                    h injustificadas)
                  </>
                ) : null}{' '}
                para {myRank.nextRank.name} (
                <span className="cf-text-mono">
                  {formatRankPercentage(myRank.nextRank.minAbsencePercentage)}
                </span>{' '}
                %).
              </>
            ) : (
              'Has alcanzado el escalón más alto del catálogo de rangos.'
            )}
          </Text>
        </div>
      </div>

      <div className="cf-rank-spotlight-actions">
        <Link
          href="/ranking"
          className="cf-button cf-rank-spotlight-link"
          data-variant="secondary"
          data-size="compact"
        >
          <span>Ver ranking global</span>
          <Icon name="arrow-right" />
        </Link>
      </div>
    </section>
  );
}
