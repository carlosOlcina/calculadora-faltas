import type { RankTier } from '@/lib/interfaces/rank';
import { getRankTierBand } from '@/lib/utils/rank-presentation';
import { Badge } from '../atoms';

export interface RankTierBadgeProps {
  rank: RankTier | null;
  totalTiers?: number;
  showName?: boolean;
}

export function RankTierBadge({
  rank,
  totalTiers = 8,
  showName = true,
}: RankTierBadgeProps) {
  if (!rank) {
    return <Badge>Sin rango</Badge>;
  }

  const band = getRankTierBand(rank, totalTiers);
  const tone = band === 'peak' ? 'accent' : 'neutral';
  const label = showName
    ? `N${rank.level} · ${rank.name}`
    : `Nivel ${rank.level} de ${totalTiers}`;

  return (
    <span className="cf-rank-badge" data-band={band}>
      <Badge mono tone={tone}>
        {label}
      </Badge>
    </span>
  );
}
