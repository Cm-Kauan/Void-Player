import { randomUUID } from 'node:crypto';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';
import type { Env } from './config/env.js';
import type { Database } from './db/database.js';
import { registerErrorHandling } from './http/errors.js';
import { registerHealthRoutes } from './modules/health/health.routes.js';

export interface AppOptions {
  env: Pick<Env, 'LOG_LEVEL' | 'CORS_ORIGINS'>;
  database: Pick<Database, 'ping'>;
  version: string;
  rateLimitPerMinute?: number;
}

export async function buildApp(options: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({
    bodyLimit: 64 * 1024,
    genReqId: () => randomUUID(),
    logger: {
      level: options.env.LOG_LEVEL,
      redact: ['req.headers.authorization', 'req.headers.cookie'],
    },
  });

  registerErrorHandling(app);
  await app.register(helmet);
  await app.register(cors, { origin: options.env.CORS_ORIGINS });
  await app.register(rateLimit, {
    max: options.rateLimitPerMinute ?? 300,
    timeWindow: '1 minute',
  });

  registerHealthRoutes(app, { version: options.version, database: options.database });
  return app;
}
