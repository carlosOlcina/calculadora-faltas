import fs from 'node:fs';
import path from 'node:path';

export const REPO_ROOT = path.resolve(import.meta.dirname, '..');

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return {};
  }

  const parsed = {};
  const content = fs.readFileSync(filePath, 'utf8');

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    parsed[key] = value;
  }

  return parsed;
}

export function resolveMobileEnv(extraEnv = {}) {
  const mobileEnvPath = path.join(REPO_ROOT, '.env.mobile');
  const fileEnv = parseEnvFile(mobileEnvPath);

  const merged = { ...process.env };
  for (const [key, value] of Object.entries(fileEnv)) {
    if (merged[key] === undefined) {
      merged[key] = value;
    }
  }

  return {
    ...merged,
    NEXT_PUBLIC_APP_TARGET: 'mobile',
    ...extraEnv,
  };
}

export function getNextBinPath() {
  return path.join(REPO_ROOT, 'node_modules', 'next', 'dist', 'bin', 'next');
}
