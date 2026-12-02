'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button, InlineLink, StatusBanner } from '@/components/ui/atoms';
import {
  AuthCardSkeleton,
  AuthFormFooter,
  type CourseOption,
} from '@/components/ui/molecules';
import { apiFetch } from '@/lib/utils/api-client';
import { fetchWithAuth, logoutSession } from '@/lib/utils/auth-fetch';
import {
  clearStoredAuthSession,
  getStoredAuthSession,
  updateStoredSessionUser,
  type StoredSessionUser,
} from '@/lib/utils/auth-storage';
import { LoginContainer } from './LoginContainer';
import { SessionOverviewContainer } from './LogoutContainer';
import { RankingContainer } from './RankingContainer';
import { RegisterContainer } from './RegisterContainer';
import { SubjectDetailContainer } from './SubjectDetailContainer';

function isCourseOption(value: unknown): value is CourseOption {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    typeof record.name === 'string' &&
    typeof record.totalHours === 'number'
  );
}

function isStoredUserPayload(value: unknown): value is StoredSessionUser {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;
  const course = record.course as Record<string, unknown> | undefined;
  return (
    typeof record.id === 'string' &&
    typeof record.name === 'string' &&
    typeof record.courseId === 'string' &&
    typeof course === 'object' &&
    course !== null &&
    typeof course.id === 'string' &&
    typeof course.name === 'string' &&
    typeof course.totalHours === 'number'
  );
}

function useMobileSessionUser(retryNonce: number) {
  const router = useRouter();
  const [user, setUser] = useState<StoredSessionUser | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadSessionUser() {
      setError(null);
      const session = await getStoredAuthSession();
      if (!active) {
        return;
      }

      if (!session) {
        router.replace('/login');
        return;
      }

      if (session.user) {
        setUser(session.user);
      }

      try {
        const { response, unauthorized } = await fetchWithAuth('/api/users/me', {
          signal: controller.signal,
        });

        if (!active) {
          return;
        }

        if (unauthorized) {
          await clearStoredAuthSession();
          router.replace('/login');
          return;
        }

        if (!response.ok) {
          if (!session.user) {
            setError('No pudimos verificar tu sesión con el servidor.');
          }
          return;
        }

        const payload: unknown = await response.json();
        const freshUser =
          typeof payload === 'object' &&
          payload !== null &&
          'user' in payload &&
          isStoredUserPayload((payload as { user?: unknown }).user)
            ? (payload as { user: StoredSessionUser }).user
            : null;

        if (!active) {
          return;
        }

        if (!freshUser) {
          if (!session.user) {
            setError('La respuesta del servidor no incluyó los datos del usuario.');
          }
          return;
        }

        setUser(freshUser);
        await updateStoredSessionUser(freshUser);
      } catch (err) {
        if (
          !active ||
          (err instanceof DOMException && err.name === 'AbortError')
        ) {
          return;
        }

        if (!session.user) {
          setError(
            'No se pudo conectar con el servidor web. Comprueba tu conexión e inténtalo de nuevo.',
          );
        }
      }
    }

    void loadSessionUser();

    return () => {
      active = false;
      controller.abort();
    };
  }, [router, retryNonce]);

  return { user, error };
}

function MobileWorkspaceErrorState({
  message,
  onRetry,
  onLogout,
  backHref,
}: {
  message: string;
  onRetry: () => void;
  onLogout: () => void;
  backHref?: string;
}) {
  return (
    <div className="cf-workspace-body">
      {backHref ? (
        <nav className="cf-detail-backbar" aria-label="Navegación de retorno">
          <InlineLink href={backHref}>Volver a asignaturas</InlineLink>
        </nav>
      ) : null}
      <StatusBanner tone="error">{message}</StatusBanner>
      <div className="cf-topbar-meta">
        <Button type="button" variant="primary" size="compact" onClick={onRetry}>
          Reintentar
        </Button>
        <Button type="button" variant="secondary" size="compact" onClick={onLogout}>
          Cerrar sesión
        </Button>
      </div>
    </div>
  );
}

export function MobileSessionGate() {
  const router = useRouter();
  const [retryNonce, setRetryNonce] = useState(0);
  const { user, error } = useMobileSessionUser(retryNonce);

  const handleResetSession = async () => {
    try {
      await logoutSession();
    } catch {
      await clearStoredAuthSession();
    }
    router.replace('/login');
  };

  if (!user && error) {
    return (
      <MobileWorkspaceErrorState
        message={error}
        onRetry={() => setRetryNonce((prev) => prev + 1)}
        onLogout={() => void handleResetSession()}
      />
    );
  }

  if (!user) {
    return <AuthCardSkeleton variant="workspace" />;
  }

  return (
    <SessionOverviewContainer
      userName={user.name}
      courseName={user.course.name}
      courseTotalHours={user.course.totalHours}
    />
  );
}

export function MobileLoginGate() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function checkExistingSession() {
      const session = await getStoredAuthSession();
      if (!active) {
        return;
      }

      if (!session) {
        setCheckingSession(false);
        return;
      }

      try {
        const { response, unauthorized } = await fetchWithAuth('/api/users/me', {
          signal: controller.signal,
        });

        if (!active) {
          return;
        }

        if (response.ok && !unauthorized) {
          router.replace('/');
          return;
        }

        if (unauthorized) {
          await clearStoredAuthSession();
        }
      } catch {
        // Permite mostrar el formulario si no hay conectividad en este momento
      }

      if (active) {
        setCheckingSession(false);
      }
    }

    void checkExistingSession();

    return () => {
      active = false;
      controller.abort();
    };
  }, [router]);

  if (checkingSession) {
    return <AuthCardSkeleton fieldCount={2} />;
  }

  return <LoginContainer />;
}

export function MobileRegisterGate() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadRegistrationContext() {
      setLoading(true);
      setError(null);

      try {
        const session = await getStoredAuthSession();
        if (!active) {
          return;
        }

        if (session) {
          const { response, unauthorized } = await fetchWithAuth('/api/users/me', {
            signal: controller.signal,
          });
          if (!active) {
            return;
          }
          if (response.ok && !unauthorized) {
            router.replace('/');
            return;
          }
          if (unauthorized) {
            await clearStoredAuthSession();
          }
        }

        const catalogResponse = await apiFetch('/api/courses/catalog', {
          signal: controller.signal,
        });

        if (!active) {
          return;
        }

        if (!catalogResponse.ok) {
          setError('No pudimos cargar el catálogo de cursos desde el servidor.');
          setLoading(false);
          return;
        }

        const payload: unknown = await catalogResponse.json();
        const rawCourses =
          typeof payload === 'object' &&
          payload !== null &&
          Array.isArray((payload as { courses?: unknown }).courses)
            ? (payload as { courses: unknown[] }).courses.filter(isCourseOption)
            : [];

        if (!active) {
          return;
        }

        setCourses(rawCourses);
        setLoading(false);
      } catch (err) {
        if (
          !active ||
          (err instanceof DOMException && err.name === 'AbortError')
        ) {
          return;
        }

        setError(
          'No se pudo conectar con el servidor web para obtener los cursos.',
        );
        setLoading(false);
      }
    }

    void loadRegistrationContext();

    return () => {
      active = false;
      controller.abort();
    };
  }, [router, retryNonce]);

  if (loading) {
    return <AuthCardSkeleton fieldCount={3} />;
  }

  if (error) {
    return (
      <>
        <StatusBanner tone="error">{error}</StatusBanner>
        <Button
          type="button"
          variant="secondary"
          onClick={() => setRetryNonce((prev) => prev + 1)}
        >
          Reintentar
        </Button>
        <AuthFormFooter
          prompt="¿Ya tienes cuenta?"
          linkLabel="Iniciar sesión"
          href="/login"
        />
      </>
    );
  }

  return <RegisterContainer courses={courses} />;
}

export function MobileSubjectDetailGate() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const subjectId = searchParams.get('id')?.trim() ?? '';
  const [retryNonce, setRetryNonce] = useState(0);
  const { user, error } = useMobileSessionUser(retryNonce);

  useEffect(() => {
    if (!subjectId) {
      router.replace('/');
    }
  }, [router, subjectId]);

  const handleResetSession = async () => {
    try {
      await logoutSession();
    } catch {
      await clearStoredAuthSession();
    }
    router.replace('/login');
  };

  if (!subjectId) {
    return <AuthCardSkeleton variant="workspace" />;
  }

  if (!user && error) {
    return (
      <MobileWorkspaceErrorState
        message={error}
        backHref="/"
        onRetry={() => setRetryNonce((prev) => prev + 1)}
        onLogout={() => void handleResetSession()}
      />
    );
  }

  if (!user) {
    return <AuthCardSkeleton variant="workspace" />;
  }

  return (
    <SubjectDetailContainer
      subjectId={subjectId}
      userName={user.name}
      courseName={user.course.name}
    />
  );
}

export function MobileRankingGate() {
  const router = useRouter();
  const [retryNonce, setRetryNonce] = useState(0);
  const { user, error } = useMobileSessionUser(retryNonce);

  const handleResetSession = async () => {
    try {
      await logoutSession();
    } catch {
      await clearStoredAuthSession();
    }
    router.replace('/login');
  };

  if (!user && error) {
    return (
      <MobileWorkspaceErrorState
        message={error}
        backHref="/"
        onRetry={() => setRetryNonce((prev) => prev + 1)}
        onLogout={() => void handleResetSession()}
      />
    );
  }

  if (!user) {
    return <AuthCardSkeleton variant="ranking" />;
  }

  return <RankingContainer userName={user.name} />;
}
