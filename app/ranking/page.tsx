import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import {
  MobileRankingGate,
  RankingContainer,
} from '@/components/containers';
import { AuthCardSkeleton } from '@/components/ui/molecules';
import { AuthPageTemplate } from '@/components/ui/templates';
import { getSessionUser } from '@/lib/server/session';

const IS_MOBILE_TARGET = process.env.NEXT_PUBLIC_APP_TARGET === 'mobile';

export const metadata: Metadata = {
  title: 'Ranking global',
  description:
    'Clasificación global de rangos y porcentaje de faltas injustificadas en Calculadora de Faltas.',
};

async function RankingGate() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  return <RankingContainer userName={user.name} />;
}

export default function RankingPage() {
  return (
    <AuthPageTemplate cardLabel="Ranking global" size="full">
      <Suspense fallback={<AuthCardSkeleton variant="ranking" />}>
        {IS_MOBILE_TARGET ? <MobileRankingGate /> : <RankingGate />}
      </Suspense>
    </AuthPageTemplate>
  );
}
