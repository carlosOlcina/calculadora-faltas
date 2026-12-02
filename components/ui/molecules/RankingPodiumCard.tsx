import type { GlobalRankingEntry } from '@/lib/interfaces/rank';
import { formatRankPercentage } from '@/lib/utils/rank-presentation';
import { Badge, Heading, Text } from '../atoms';
import { RankTierBadge } from './RankTierBadge';

export interface RankingPodiumCardProps {
  podiumEntries: GlobalRankingEntry[];
  totalTiers: number;
}

export function RankingPodiumCard({
  podiumEntries,
  totalTiers,
}: RankingPodiumCardProps) {
  return (
    <section className="cf-ranking-panel" aria-label="Podio en cabeza">
      <div className="cf-ranking-panel-head">
        <Heading level={2} className="cf-ranking-panel-title">
          Podio en cabeza
        </Heading>
        <Badge mono>
          {podiumEntries.length > 0 ? `Top ${podiumEntries.length}` : 'Sin datos'}
        </Badge>
      </div>

      {podiumEntries.length === 0 ? (
        <Text variant="muted">
          Todavía no hay estudiantes registrados en la clasificación global.
        </Text>
      ) : (
        <ol className="cf-podium-list">
          {podiumEntries.map((entry) => {
            const isFirst = entry.position === 1;
            return (
              <li
                key={entry.userId}
                className="cf-podium-row"
                data-place={String(entry.position)}
              >
                <div className="cf-podium-student">
                  <span className="cf-podium-place">
                    <Badge mono tone={isFirst ? 'accent' : 'neutral'}>
                      #{entry.position}
                    </Badge>
                  </span>
                  <div className="cf-podium-identity">
                    <div className="cf-podium-name-row">
                      <span className="cf-podium-name">{entry.name}</span>
                      {entry.isCurrentUser ? (
                        <Badge tone="accent">Tú</Badge>
                      ) : null}
                    </div>
                    <div className="cf-podium-tier">
                      <RankTierBadge rank={entry.rank} totalTiers={totalTiers} />
                    </div>
                  </div>
                </div>

                <div className="cf-podium-stats">
                  <span className="cf-podium-pct cf-text-mono">
                    {formatRankPercentage(entry.absencePercentage)} %
                  </span>
                  <Text as="span" variant="hint" className="cf-podium-hours cf-text-mono">
                    {entry.totalMissedHours} / {entry.effectiveCourseTotalHours} h
                  </Text>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
