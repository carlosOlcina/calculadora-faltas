import { isMobileAppTarget, isTauriRuntime } from './app-target';

function normalizeBaseUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '');
}

function getDefaultDevMobileApiUrl(): string {
  if (
    typeof navigator !== 'undefined' &&
    /Android/i.test(navigator.userAgent)
  ) {
    return 'http://10.0.2.2:3000';
  }

  return 'http://localhost:3000';
}

/**
 * Devuelve la URL base de la API web cuando la aplicación se ejecuta en modo móvil (Tauri),
 * o una cadena vacía en la app web para mantener peticiones relativas same-origin.
 */
export function getApiBaseUrl(): string {
  if (!isMobileAppTarget()) {
    return '';
  }

  const configured = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (configured && configured.trim().length > 0) {
    return normalizeBaseUrl(configured);
  }

  if (process.env.NODE_ENV !== 'production') {
    return getDefaultDevMobileApiUrl();
  }

  throw new Error(
    'Falta configurar NEXT_PUBLIC_API_BASE_URL para conectar la app móvil con los endpoints web.',
  );
}

export function buildApiUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }

  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  const baseUrl = getApiBaseUrl();
  return baseUrl ? `${baseUrl}${normalizedPath}` : normalizedPath;
}

function resolveRequestInput(input: RequestInfo | URL): RequestInfo | URL {
  if (typeof input === 'string') {
    return buildApiUrl(input);
  }

  if (input instanceof URL) {
    return input;
  }

  return input;
}

export async function apiFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const resolvedInput = resolveRequestInput(input);

  if (isTauriRuntime()) {
    const { fetch: tauriFetch } = await import('@tauri-apps/plugin-http');
    return tauriFetch(resolvedInput, init);
  }

  return fetch(resolvedInput, init);
}
