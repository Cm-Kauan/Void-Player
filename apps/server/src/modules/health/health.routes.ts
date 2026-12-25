import type { Health, Readiness } from '@vortex/contracts';
import type { FastifyInstance } from 'fastify';
import type { Database } from '../../db/database.js';

interface HealthOptions {
  version: string;
  database: Pick<Database, 'ping'>;
}

export function registerHealthRoutes(
  app: FastifyInstance,
  { version, database }: HealthOptions,
): void {
  app.get('/health', (): Health => ({ status: 'ok', version }));

  app.get('/health/ready', async (request, reply): Promise<Readiness> => {
    try {
      await database.ping();
      return { status: 'ready', version, checks: { database: 'up' } };
    } catch (error) {
      request.log.warn({ err: error }, 'banco de dados indisponível');
      reply.status(503);
      return { status: 'degraded', version, checks: { database: 'down' } };
    }
  });
}
