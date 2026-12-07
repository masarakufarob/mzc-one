import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { initializeSchema } from './src/server/db.ts';
import { coreRouter } from './src/server/routesCore.ts';
import { modulesRouter } from './src/server/routesModules.ts';
import { seedDatabaseIfEmpty } from './src/server/seed.ts';

async function startServer() {
  initializeSchema();
  seedDatabaseIfEmpty();

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', system: 'MZC ONE' });
  });

  app.use('/api', coreRouter);
  app.use('/api', modulesRouter);

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd && fs.existsSync(path.resolve(process.cwd(), 'dist'))) {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`MZC ONE College ERP running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MZC ONE server:', err);
  process.exit(1);
});
