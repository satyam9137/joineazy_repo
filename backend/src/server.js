import { config } from './config.js';
import { createApp } from './app.js';
import { migrate } from './db/migrate.js';
import { seed } from './db/seed.js';
import { pool } from './db/pool.js';

async function main() {
  // Retry briefly so `docker compose up` works while Postgres is still booting.
  for (let attempt = 1; ; attempt++) {
    try {
      await migrate();
      break;
    } catch (err) {
      if (attempt >= 10) throw err;
      console.log(`Database not ready (attempt ${attempt}/10): ${err.message}`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  if (config.autoSeed) await seed();

  const server = createApp().listen(config.port, () =>
    console.log(`Joineazy API listening on :${config.port} (${config.nodeEnv})`)
  );
  const shutdown = () => server.close(() => pool.end().then(() => process.exit(0)));
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error('Failed to start:', err);
  process.exit(1);
});
