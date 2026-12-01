import { apiFetch } from './api-client';
import { isMobileAppTarget } from './app-target';
import {
  clearStoredAuthSession,
  getStoredAuthSession,
  updateStoredAccessToken,
} from './auth-storage';

let inflightRefresh: Promise<boolean> | null = null;

/**
 * Intenta renovar el `access_token` a partir del `refresh_token`
 * (cookie HttpOnly en web o refreshToken persistido en móvil).
 * Deduplica llamadas simultáneas compartiendo la promesa en curso.
 */
async function refreshAccessToken(): Promise<boolean> {
  if (inflightRefresh) {
    return inflightRefresh;
  }

  inflightRefresh = (async () => {
    try {
      if (isMobileAppTarget()) {
        const session = await getStoredAuthSession();
        if (!session?.refreshToken) {
          return false;
        }

        const response = await apiFetch('/api/users/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: session.refreshToken }),
        });

        if (!response.ok) {
          if (response.status === 401) {
            await clearStoredAuthSession();
          }
          return false;
        }

        const payload: unknown = await response.json();
        const nextAccessToken =
          typeof payload === 'object' &&
          payload !== null &&
          typeof (payload as { accessToken?: unknown }).accessToken === 'string'
            ? (payload as { accessToken: string }).accessToken
            : null;

        if (!nextAccessToken) {
          return false;
        }

        await updateStoredAccessToken(nextAccessToken);
        return true;
      }

      const response = await apiFetch('/api/users/refresh', {
        method: 'POST',
        credentials: 'same-origin',
      });

      return response.ok;
    } catch {
      return false;
    } finally {
      inflightRefresh = null;
    }
  })();

  return inflightRefresh;
}

export interface AuthFetchResult {
  response: Response;
  unauthorized: boolean;
}

async function buildProtectedRequestInit(
  init?: RequestInit,
): Promise<RequestInit> {
  const headers = new Headers(init?.headers);

  if (isMobileAppTarget()) {
    const session = await getStoredAuthSession();
    if (session?.accessToken && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${session.accessToken}`);
    }

    return {
      ...init,
      headers,
    };
  }

  return {
    credentials: 'same-origin',
    ...init,
    headers,
  };
}

/**
 * Ejecuta una petición protegida contra la API y, ante un `401`, intenta
 * refrescar el `access_token` una vez antes de marcar la sesión como no autorizada.
 */
export async function fetchWithAuth(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<AuthFetchResult> {
  const mobile = isMobileAppTarget();

  if (mobile) {
    const session = await getStoredAuthSession();
    if (!session) {
      return {
        response: new Response(
          JSON.stringify({ error: 'Sesión no iniciada', code: 'UNAUTHORIZED' }),
          {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
        unauthorized: true,
      };
    }
  }

  const requestInit = await buildProtectedRequestInit(init);
  const response = await apiFetch(input, requestInit);

  if (response.status !== 401) {
    return { response, unauthorized: false };
  }

  const refreshed = await refreshAccessToken();
  if (!refreshed) {
    if (mobile) {
      await clearStoredAuthSession();
    }
    return { response, unauthorized: true };
  }

  const retryInit = await buildProtectedRequestInit(init);
  const retryResponse = await apiFetch(input, retryInit);

  if (retryResponse.status === 401 && mobile) {
    await clearStoredAuthSession();
  }

  return {
    response: retryResponse,
    unauthorized: retryResponse.status === 401,
  };
}

/**
 * Cierra la sesión en el servidor (web y móvil) y limpia los tokens locales en móvil.
 */
export async function logoutSession(): Promise<Response> {
  if (isMobileAppTarget()) {
    const session = await getStoredAuthSession();
    const response = await apiFetch('/api/users/log-out', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        session?.refreshToken ? { refreshToken: session.refreshToken } : {},
      ),
    });

    if (response.ok || response.status === 401) {
      await clearStoredAuthSession();
    }

    return response;
  }

  return apiFetch('/api/users/log-out', {
    method: 'POST',
    credentials: 'same-origin',
  });
}
