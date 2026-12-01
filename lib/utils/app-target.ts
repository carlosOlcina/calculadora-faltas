export function isTauriRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    '__TAURI_INTERNALS__' in (window as unknown as Record<string, unknown>)
  );
}

export function isMobileAppTarget(): boolean {
  return process.env.NEXT_PUBLIC_APP_TARGET === 'mobile' || isTauriRuntime();
}

export function getSubjectDetailHref(subjectId: string): string {
  const encodedId = encodeURIComponent(subjectId);
  return isMobileAppTarget()
    ? `/subjects?id=${encodedId}`
    : `/subjects/${encodedId}`;
}
