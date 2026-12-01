import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './mobile-env.mjs';

function detectAndroidEnv(env) {
  const nextEnv = { ...env };

  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA;
    if (!nextEnv.ANDROID_HOME && localAppData) {
      const candidateSdk = path.join(localAppData, 'Android', 'Sdk');
      if (fs.existsSync(candidateSdk)) {
        nextEnv.ANDROID_HOME = candidateSdk;
      }
    }

    if (!nextEnv.NDK_HOME && nextEnv.ANDROID_HOME) {
      const ndkBase = path.join(nextEnv.ANDROID_HOME, 'ndk');
      if (fs.existsSync(ndkBase)) {
        const versions = fs
          .readdirSync(ndkBase, { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) => entry.name)
          .sort();
        const latestNdk = versions[versions.length - 1];
        if (latestNdk) {
          nextEnv.NDK_HOME = path.join(ndkBase, latestNdk);
        }
      }
    }

    if (!nextEnv.JAVA_HOME) {
      const jdkRoot = 'C:\\Program Files\\Android\\openjdk';
      if (fs.existsSync(jdkRoot)) {
        const jdks = fs
          .readdirSync(jdkRoot, { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) => entry.name)
          .sort();
        const latestJdk = jdks[jdks.length - 1];
        if (latestJdk) {
          nextEnv.JAVA_HOME = path.join(jdkRoot, latestJdk);
        }
      } else {
        const jbr = 'C:\\Program Files\\Android\\Android Studio\\jbr';
        if (fs.existsSync(jbr)) {
          nextEnv.JAVA_HOME = jbr;
        }
      }
    }

    if (nextEnv.ANDROID_HOME) {
      const platformTools = path.join(nextEnv.ANDROID_HOME, 'platform-tools');
      if (fs.existsSync(platformTools)) {
        nextEnv.PATH = `${platformTools}${path.delimiter}${nextEnv.PATH ?? ''}`;
      }
    }
  }

  return nextEnv;
}

const args = process.argv.slice(2);
const env = detectAndroidEnv(process.env);
const tauriBin = path.join(REPO_ROOT, 'node_modules', '@tauri-apps', 'cli', 'tauri.js');

const result = spawnSync(process.execPath, [tauriBin, ...args], {
  cwd: REPO_ROOT,
  env,
  stdio: 'inherit',
});

process.exit(result.status ?? 0);
