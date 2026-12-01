import type { NextConfig } from 'next';

const isMobileTarget = process.env.NEXT_PUBLIC_APP_TARGET === 'mobile';
const isStaticExport = process.env.TAURI_STATIC_EXPORT === '1';
const isProd = process.env.NODE_ENV === 'production';
const internalHost = process.env.TAURI_DEV_HOST || 'localhost';

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
  ...(isStaticExport
    ? {
        output: 'export' as const,
        trailingSlash: true,
        images: {
          unoptimized: true,
        },
      }
    : isMobileTarget
      ? {
          trailingSlash: true,
          images: {
            unoptimized: true,
          },
          assetPrefix: isProd ? undefined : `http://${internalHost}:3000`,
        }
      : {
          cacheComponents: true,
          partialPrefetching: true,
        }),
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
