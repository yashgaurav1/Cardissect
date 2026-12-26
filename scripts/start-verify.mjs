import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');

const child = spawn(process.execPath, [nextBin, 'start', '-p', process.env.PORT || '3100'], {
  cwd: root,
  env: { ...process.env, NEXT_DIST_DIR: '.next-verify' },
  stdio: 'inherit',
});

child.on('exit', (code) => process.exit(code ?? 0));
