'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { GlobalRankingView } from '@/components/ui/organisms';
import { logoutSession } from '@/lib/utils/auth-fetch';
import { useRankSystemConnection } from './useRankConnection';

export interface RankingContainerProps {
  userName: string;
}

export function RankingContainer({ userName }: RankingContainerProps) {
  const router = useRouter();
  const { ranks, myRank, ranking, currentUser, loading, error, reload } =
    useRankSystemConnection();
  const [pendingLogout, setPendingLogout] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const handleReload = () => {
    if (loading || pendingLogout) {
      return;
    }
    setLogoutError(null);
    reload();
  };

  const handleLogout = async () => {
    if (pendingLogout) {
      return;
    }

    setPendingLogout(true);
    setLogoutError(null);

    try {
      const response = await logoutSession();

      if (!response.ok) {
        setLogoutError('No se pudo cerrar la sesión. Inténtalo de nuevo.');
        setPendingLogout(false);
        return;
      }

      router.replace('/login');
      router.refresh();
    } catch {
      setLogoutError('No se pudo conectar con el servidor al cerrar sesión.');
      setPendingLogout(false);
    }
  };

  return (
    <GlobalRankingView
      userName={userName}
      ranks={ranks}
      myRank={myRank}
      ranking={ranking}
      currentUser={currentUser}
      loading={loading}
      errorMessage={logoutError ?? error}
      pendingLogout={pendingLogout}
      onReload={handleReload}
      onLogout={handleLogout}
    />
  );
}
