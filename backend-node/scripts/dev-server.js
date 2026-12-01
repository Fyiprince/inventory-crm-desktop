const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const backendDir = path.resolve(__dirname, '..');
const inheritedDatabaseUrl = process.env.DATABASE_URL;
require('dotenv').config({ path: path.join(backendDir, '.env') });

const appName = require('../../package.json').name;
const appDataRoot =
  process.platform === 'win32'
    ? process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
    : process.platform === 'darwin'
      ? path.join(os.homedir(), 'Library', 'Application Support')
      : process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
const userDatabase = path.join(appDataRoot, appName, 'crm.db');

if (!inheritedDatabaseUrl && fs.existsSync(userDatabase)) {
  process.env.DATABASE_URL = `file:${userDatabase}`;
}

if (!process.env.PORT || process.env.PORT === '0') {
  process.env.PORT = '8002';
}

process.env.HOST = process.env.HOST || '127.0.0.1';

const server = spawn(
  process.execPath,
  [path.join(backendDir, 'src', 'server.js')],
  {
    cwd: backendDir,
    env: process.env,
    stdio: 'inherit',
  }
);

server.on('error', (error) => {
  console.error('[inventory-crm] Could not start development backend:', error);
  process.exitCode = 1;
});

server.on('exit', (code) => {
  process.exitCode = code ?? 1;
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.kill(signal));
}
