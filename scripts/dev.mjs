/**
 * اجرای همزمان Vite و Electron برای توسعه.
 * بدون وابستگی اضافی، منتظر آماده شدن سرور Vite می‌ماند.
 */
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const electronPath = require('electron');
const isWindows = process.platform === 'win32';
const npm = isWindows ? 'npm.cmd' : 'npm';
const PORT = 5173;
const URL = `http://127.0.0.1:${PORT}`;

const vite = spawn(npm, ['run', 'dev:web'], { stdio: 'inherit', shell: isWindows });
let electron = null;
let closing = false;

function waitForPort(attemptsLeft = 120) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ port: PORT, host: '127.0.0.1' });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => {
      socket.destroy();
      if (attemptsLeft <= 0) {
        reject(new Error('سرور Vite بالا نیامد.'));
        return;
      }
      setTimeout(() => waitForPort(attemptsLeft - 1).then(resolve, reject), 500);
    });
  });
}

function shutdown(code = 0) {
  if (closing) return;
  closing = true;
  if (electron && !electron.killed) electron.kill();
  if (vite && !vite.killed) vite.kill();
  setTimeout(() => process.exit(code), 300);
}

waitForPort()
  .then(() => {
    electron = spawn(electronPath, ['.'], {
      stdio: 'inherit',
      env: { ...process.env, VITE_DEV_SERVER_URL: URL },
      cwd: path.resolve(import.meta.dirname, '..'),
    });
    electron.once('exit', (code) => shutdown(code ?? 0));
  })
  .catch((error) => {
    console.error(error);
    shutdown(1);
  });

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
