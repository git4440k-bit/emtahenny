import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { createApiApp } from '../server/app.ts';
import { openDatabase } from '../server/db.ts';
import { seedDatabase } from '../server/seed.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);

const dbPath = process.env.DB_PATH ?? path.join(root, 'data', 'emtahenny-dev.sqlite');
const db = openDatabase(dbPath);
seedDatabase(db);

const api = createApiApp(db);
const apiServer = api.listen(3000, '127.0.0.1', () => {
  console.log('Emtahenny API running at http://127.0.0.1:3000');
});

const vite = await createViteServer({
  configFile: path.join(root, 'vite.config.mjs'),
  root,
  appType: 'spa',
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:3000',
    },
  },
});
await vite.listen();
vite.printUrls();

let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  await vite.close();
  await new Promise<void>((resolve) => apiServer.close(() => resolve()));
  db.close();
}

process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());
