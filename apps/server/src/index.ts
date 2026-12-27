import { readFileSync } from 'node:fs';
import { buildApp } from './app.js';
import { loadEnv } from './config/env.js';
import { createDatabase } from './db/database.js';

const { version } = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
) as { version: string };

async function main(): Promise<void> {
  const env = loadEnv(process.env);
  const database = createDatabase(env.DATABASE_URL);
  const app = await buildApp({
    env,
    database,
    version,
    trustedProxies: env.TRUSTED_PROXIES,
  });
  app.addHook('onClose', () => database.close());

  let closing = false;
  const shutdown = (signal: NodeJS.Signals): void => {
    if (closing) return;
    closing = true;
    app.log.info({ signal }, 'encerrando');
    // Se alguma conexão travar o encerramento, não fica pendurado para sempre.
    setTimeout(() => process.exit(1), 10_000).unref();
    app.close().then(
      () => process.exit(0),
      () => process.exit(1),
    );
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await app.listen({ host: env.HOST, port: env.PORT });
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
