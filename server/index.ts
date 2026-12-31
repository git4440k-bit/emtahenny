import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createApiApp } from './app.ts';
import { DB_PATH, PORT } from './config.ts';
import { openDatabase } from './db.ts';
import { seedDatabase } from './seed.ts';

async function main() {
  const db = openDatabase(DB_PATH);
  seedDatabase(db);

  const app = createApiApp(db);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd && !process.env.API_ONLY) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (isProd) {
    const distClient = path.resolve(process.cwd(), 'dist', 'client');
    app.use(express.static(distClient));
    app.get('/{*path}', (_req, res) => {
      const indexFile = path.join(distClient, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(500).send('Client build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, () => {
    console.log(`Emtahenny platform running at http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
