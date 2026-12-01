import { spawn } from 'node:child_process';
import { getNextBinPath, REPO_ROOT, resolveMobileEnv } from './mobile-env.mjs';

const env = resolveMobileEnv();
const child = spawn(
  process.execPath,
  [getNextBinPath(), 'dev', '-H', '0.0.0.0', '-p', '3000'],
  {
    cwd: REPO_ROOT,
    env,
    stdio: 'inherit',
  },
);

const forwardSignal = (signal) => {
  if (!child.killed) {
    child.kill(signal);
  }
};

process.on('SIGINT', () => forwardSignal('SIGINT'));
process.on('SIGTERM', () => forwardSignal('SIGTERM'));

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
