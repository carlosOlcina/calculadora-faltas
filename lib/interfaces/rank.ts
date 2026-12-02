export interface RankTier {
  id: string;
  name: string;
  minAbsencePercentage: number;
  level: number;
}

export interface UserRankSummary {
  userId: string;
  name: string;
  absencePercentage: number;
  totalMissedHours: number;
  effectiveCourseTotalHours: number;
  rank: RankTier | null;
  nextRank: RankTier | null;
}

export interface GlobalRankingEntry {
  position: number;
  userId: string;
  name: string;
  rank: RankTier | null;
  absencePercentage: number;
  totalMissedHours: number;
  effectiveCourseTotalHours: number;
  isCurrentUser: boolean;
}

export interface GlobalRankingData {
  ranking: GlobalRankingEntry[];
  currentUser: GlobalRankingEntry | null;
}
