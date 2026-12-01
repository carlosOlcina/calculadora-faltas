import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getNextBinPath, REPO_ROOT, resolveMobileEnv } from './mobile-env.mjs';

const STASH_DIR = path.join(REPO_ROOT, '.tauri-export-stash');
const OUT_DIR = path.join(REPO_ROOT, 'out');
const NEXT_DIR = path.join(REPO_ROOT, '.next');

const STASH_ENTRIES = [
  {
    source: path.join(REPO_ROOT, 'app', 'api'),
    backup: path.join(STASH_DIR, 'app-api'),
  },
  {
    source: path.join(REPO_ROOT, 'app', 'subjects', '[id]'),
    backup: path.join(STASH_DIR, 'app-subjects-id'),
  },
  {
    source: path.join(REPO_ROOT, 'proxy.ts'),
    backup: path.join(STASH_DIR, 'proxy.ts'),
  },
  {
    source: NEXT_DIR,
    backup: path.join(STASH_DIR, 'dot-next'),
    replaceOnRestore: true,
  },
];

function movePath(fromPath, toPath) {
  fs.mkdirSync(path.dirname(toPath), { recursive: true });
  try {
    fs.renameSync(fromPath, toPath);
  } catch (error) {
    if (error && typeof error === 'object' && error.code === 'EXDEV') {
      fs.cpSync(fromPath, toPath, { recursive: true });
      fs.rmSync(fromPath, { recursive: true, force: true });
      return;
    }
    throw error;
  }
}

function restoreStash() {
  if (!fs.existsSync(STASH_DIR)) {
    return;
  }

  for (const entry of STASH_ENTRIES) {
    if (!fs.existsSync(entry.backup)) {
      continue;
    }

    if (fs.existsSync(entry.source)) {
      if (entry.replaceOnRestore) {
        fs.rmSync(entry.source, { recursive: true, force: true });
      } else {
        continue;
      }
    }

    movePath(entry.backup, entry.source);
  }

  fs.rmSync(STASH_DIR, { recursive: true, force: true });
}

function createStash() {
  restoreStash();
  fs.mkdirSync(STASH_DIR, { recursive: true });

  for (const entry of STASH_ENTRIES) {
    if (fs.existsSync(entry.source)) {
      movePath(entry.source, entry.backup);
    }
  }
}

const env = resolveMobileEnv({
  TAURI_STATIC_EXPORT: '1',
});

if (!env.NEXT_PUBLIC_API_BASE_URL || env.NEXT_PUBLIC_API_BASE_URL.trim() === '') {
  console.warn(
    '[mobile-build] Aviso: NEXT_PUBLIC_API_BASE_URL no está definido. Define la URL de tu backend web en .env.mobile o en el entorno antes de generar el build de producción.',
  );
}

let restored = false;
const safeRestore = () => {
  if (!restored) {
    restored = true;
    restoreStash();
  }
};

process.on('SIGINT', () => {
  safeRestore();
  process.exit(130);
});

process.on('SIGTERM', () => {
  safeRestore();
  process.exit(143);
});

let exitCode = 0;

try {
  createStash();
  fs.rmSync(OUT_DIR, { recursive: true, force: true });

  const result = spawnSync(process.execPath, [getNextBinPath(), 'build'], {
    cwd: REPO_ROOT,
    env,
    stdio: 'inherit',
  });

  exitCode = result.status ?? (result.error ? 1 : 0);
} finally {
  safeRestore();
}

process.exit(exitCode);
