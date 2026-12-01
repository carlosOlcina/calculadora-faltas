import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApiUrl, getApiBaseUrl } from '../api-client';
import { getSubjectDetailHref, isMobileAppTarget } from '../app-target';

describe('app-target y api-client', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('mantiene rutas relativas y rutas dinámicas en modo web por defecto', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_TARGET', '');

    expect(isMobileAppTarget()).toBe(false);
    expect(getApiBaseUrl()).toBe('');
    expect(buildApiUrl('/api/subjects')).toBe('/api/subjects');
    expect(getSubjectDetailHref('sub-123')).toBe('/subjects/sub-123');
  });

  it('usa NEXT_PUBLIC_API_BASE_URL normalizado y ruta estática con query param en modo móvil', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_TARGET', 'mobile');
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://app.ejemplo.com///');

    expect(isMobileAppTarget()).toBe(true);
    expect(getApiBaseUrl()).toBe('https://app.ejemplo.com');
    expect(buildApiUrl('/api/users/log-in')).toBe(
      'https://app.ejemplo.com/api/users/log-in',
    );
    expect(buildApiUrl('api/courses/catalog')).toBe(
      'https://app.ejemplo.com/api/courses/catalog',
    );
    expect(buildApiUrl('https://otra.ejemplo.com/ping')).toBe(
      'https://otra.ejemplo.com/ping',
    );
    expect(getSubjectDetailHref('a/b')).toBe('/subjects?id=a%2Fb');
  });

  it('usa fallback de desarrollo en móvil cuando falta NEXT_PUBLIC_API_BASE_URL y falla en producción', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_TARGET', 'mobile');
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', '');
    vi.stubEnv('NODE_ENV', 'development');

    expect(getApiBaseUrl()).toBe('http://localhost:3000');

    vi.stubEnv('NODE_ENV', 'production');
    expect(() => getApiBaseUrl()).toThrow(/NEXT_PUBLIC_API_BASE_URL/);
  });
});
