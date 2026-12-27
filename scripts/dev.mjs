import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const server = spawn(process.execPath, ['server/index.mjs'], {
  stdio: 'inherit',
  env: process.env,
});

const client = spawn(npmCmd, ['run', 'dev:client'], {
  stdio: 'inherit',
  shell: isWin,
  env: process.env,
});

function shutdown() {
  if (!server.killed) server.kill('SIGTERM');
  if (!client.killed) client.kill('SIGTERM');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`[Flamed] Server exited with code ${code}`);
  }
});

client.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`[Flamed] Client exited with code ${code}`);
  }
  shutdown();
});
