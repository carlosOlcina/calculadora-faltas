# Calculadora de Faltas

Aplicación de control de faltas de asistencia por asignatura construida con **Next.js 16**, **React 19**, **Prisma 7 / PostgreSQL** y empaquetado móvil multiplataforma con **Tauri v2**.

El repositorio mantiene **ambos modos en un único código base**:
- **App Web**: SSR con Cache Components, autenticación con cookies `HttpOnly` y API Route Handlers (`/api/*`) en Next.js.
- **App Móvil (Tauri v2)**: Exportación estática (`out/`) ejecutada en Android/iOS con `@tauri-apps/plugin-http` y `@tauri-apps/plugin-store`, consumiendo los endpoints `/api/*` del servidor web mediante tokens Bearer y CORS habilitado.

## Requisitos previos

- Node.js 20+ y `pnpm`
- PostgreSQL (o `pnpm db:up` con Docker) para el servidor web
- Para compilar la app móvil con Tauri:
  - Rust (`rustc`, `cargo`, `rustup`) con targets Android (`aarch64-linux-android`, `armv7-linux-androideabi`, `i686-linux-android`, `x86_64-linux-android`)
  - Android Studio (SDK, NDK y JDK 21) para Android / Xcode para iOS (macOS)

## Modo Web (Next.js + API + Prisma)

1. Configura `.env` tomando como base [`.env.example`](.env.example).
2. Inicia la base de datos y ejecuta migraciones:

```bash
pnpm db:up
pnpm db:migrate
pnpm db:seed
```

3. Arranca el servidor web de desarrollo o compila para producción:

```bash
pnpm dev
# o para producción
pnpm build
pnpm start
```

> Si la app móvil en producción apunta a un dominio web concreto y usa navegador/WebView estándar, puedes añadir orígenes adicionales en `CORS_ALLOWED_ORIGINS` dentro de `.env`.

## Modo Móvil (Tauri v2)

1. Copia [`.env.mobile.example`](.env.mobile.example) a `.env.mobile` y define la URL del backend web en `NEXT_PUBLIC_API_BASE_URL`:
   - Contra `pnpm dev` local desde emulador Android: `http://10.0.2.2:3000`
   - Contra tu despliegue web en producción: `https://tu-dominio.com`

2. Comandos principales:

```bash
# Vista previa de escritorio usando el flujo móvil (apuntando al backend web)
pnpm mobile:dev

# Desarrollo en emulador o dispositivo Android conectado
pnpm mobile:android:dev

# Generar export estático en out/ para Tauri
pnpm mobile:build-frontend

# Generar APK / AAB de Android
pnpm mobile:android:build

# Inicializar / desarrollar / compilar iOS (en macOS con Xcode)
pnpm mobile:ios:init
pnpm mobile:ios:dev
pnpm mobile:ios:build
```

Los scripts `mobile:android:*` detectan automáticamente `ANDROID_HOME`, `NDK_HOME` y `JAVA_HOME` en rutas estándar de Android Studio en Windows si no están exportados en la sesión.

## Tests y Lint

```bash
pnpm test
pnpm lint
```
