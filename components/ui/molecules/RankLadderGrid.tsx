import type { RankTier } from '@/lib/interfaces/rank';
import {
  formatRankPercentage,
  getRankTierBand,
} from '@/lib/utils/rank-presentation';
import { Badge, Heading, Text } from '../atoms';

export interface RankLadderGridProps {
  ranks: RankTier[];
  currentRankId: string | null;
  selectedRankId: string;
  countsByRankId: Map<string, number>;
  onSelectRank: (rankId: string) => void;
}

export function RankLadderGrid({
  ranks,
  currentRankId,
  selectedRankId,
  countsByRankId,
  onSelectRank,
}: RankLadderGridProps) {
  if (ranks.length === 0) {
    return null;
  }

  return (
    <section
      className="cf-subjects-section"
      aria-label="Catálogo de rangos oficiales"
    >
      <div className="cf-subjects-section-header">
        <div className="cf-section-title-group">
          <Heading level={2} className="cf-subjects-section-title">
            Catálogo de rangos
          </Heading>
          <Badge mono>{ranks.length} niveles</Badge>
        </div>
        <Text as="span" variant="hint">
          Pulsa un nivel para filtrar la clasificación
        </Text>
      </div>

      <div className="cf-rank-ladder">
        {ranks.map((tier) => {
          const isCurrent = tier.id === currentRankId;
          const isSelected = selectedRankId === tier.id;
          const count = countsByRankId.get(tier.id) ?? 0;
          const band = getRankTierBand(tier, ranks.length);

          return (
            <button
              key={tier.id}
              type="button"
              className="cf-rank-step"
              aria-pressed={isSelected}
              data-current={isCurrent ? 'true' : 'false'}
              data-band={band}
              onClick={() => onSelectRank(isSelected ? 'all' : tier.id)}
            >
              <span className="cf-rank-step-top cf-text-mono cf-text-hint">
                N{tier.level} · ≥ {formatRankPercentage(tier.minAbsencePercentage)} %
              </span>

              <span className="cf-rank-step-name">{tier.name}</span>

              <div className="cf-rank-step-footer">
                <span className="cf-rank-step-count cf-text-mono">
                  {count} {count === 1 ? 'estudiante' : 'estudiantes'}
                </span>
                {isCurrent ? <Badge tone="accent">Tu rango</Badge> : null}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
