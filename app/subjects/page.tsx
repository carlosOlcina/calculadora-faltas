import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { MobileSubjectDetailGate } from '@/components/containers';
import { AuthCardSkeleton } from '@/components/ui/molecules';
import { AuthPageTemplate } from '@/components/ui/templates';

const IS_MOBILE_TARGET = process.env.NEXT_PUBLIC_APP_TARGET === 'mobile';

export const metadata: Metadata = {
  title: 'Detalle de asignatura',
  description:
    'Estadísticas de asistencia y registro de faltas por asignatura en Calculadora de Faltas.',
};

interface SubjectsQueryPageProps {
  searchParams: Promise<{ id?: string | string[] }>;
}

async function WebSubjectQueryRedirect({
  searchParams,
}: SubjectsQueryPageProps): Promise<never> {
  const resolved = await searchParams;
  const rawId = Array.isArray(resolved.id) ? resolved.id[0] : resolved.id;
  const trimmedId = rawId?.trim();

  if (trimmedId) {
    redirect(`/subjects/${encodeURIComponent(trimmedId)}`);
  }

  redirect('/');
}

export default function SubjectsQueryPage({
  searchParams,
}: SubjectsQueryPageProps) {
  return (
    <AuthPageTemplate cardLabel="Detalle de asignatura" size="full">
      <Suspense fallback={<AuthCardSkeleton variant="workspace" />}>
        {IS_MOBILE_TARGET ? (
          <MobileSubjectDetailGate />
        ) : (
          <WebSubjectQueryRedirect searchParams={searchParams} />
        )}
      </Suspense>
    </AuthPageTemplate>
  );
}
