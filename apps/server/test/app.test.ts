import { apiErrorSchema, healthSchema, readinessSchema } from '@vortex/contracts';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp, type AppOptions } from '../src/app.js';
import type { Database } from '../src/db/database.js';

/** Estas rotas não usam o cliente do banco. */
const client = {} as Database['client'];
const LIVEKIT = {
  LIVEKIT_URL: 'ws://localhost:7880',
  LIVEKIT_API_KEY: 'teste',
  LIVEKIT_API_SECRET: 'segredo-de-teste-com-mais-de-32-caracteres',
};
const JWT_SECRET = 'segredo-de-teste-com-mais-de-32-caracteres';

let app: FastifyInstance | undefined;

async function start(overrides: Partial<AppOptions> = {}): Promise<FastifyInstance> {
  app = await buildApp({
    env: { LOG_LEVEL: 'silent', CORS_ORIGINS: ['app://vortex'], JWT_SECRET, ...LIVEKIT },
    database: { client, ping: () => Promise.resolve() },
    version: '1.2.3',
    ...overrides,
  });
  return app;
}

afterEach(async () => {
  await app?.close();
  app = undefined;
});

describe('API', () => {
  it('responde /health sem consultar o banco', async () => {
    const server = await start({
      database: { client, ping: () => Promise.reject(new Error('fora')) },
    });
    const response = await server.inject('/health');
    expect(response.statusCode).toBe(200);
    expect(healthSchema.parse(response.json()).version).toBe('1.2.3');
  });

  it('devolve 503 sem vazar detalhes quando o banco falha', async () => {
    const ping = () => Promise.reject(new Error('senha incorreta de vortex'));
    const response = await (await start({ database: { client, ping } })).inject('/health/ready');
    expect(response.statusCode).toBe(503);
    expect(readinessSchema.parse(response.json()).checks.database).toBe('down');
    expect(response.body).not.toContain('senha');
  });

  it('padroniza o 404', async () => {
    const response = await (await start()).inject('/nao-existe');
    expect(response.statusCode).toBe(404);
    expect(apiErrorSchema.parse(response.json()).error.code).toBe('NOT_FOUND');
  });

  it('esconde a mensagem de erros internos', async () => {
    const server = await start();
    server.get('/falha', () => {
      throw new Error('detalhe interno');
    });
    const response = await server.inject('/falha');
    expect(response.statusCode).toBe(500);
    expect(apiErrorSchema.parse(response.json()).error.code).toBe('INTERNAL_ERROR');
    expect(response.body).not.toContain('detalhe interno');
  });

  it('libera CORS só para origens permitidas', async () => {
    const server = await start();
    const get = (origin: string) => server.inject({ url: '/health', headers: { origin } });
    expect((await get('app://vortex')).headers['access-control-allow-origin']).toBe('app://vortex');
    expect((await get('https://mal.example')).headers['access-control-allow-origin']).toBe(
      undefined,
    );
  });

  it('limita requisições no formato padrão de erro', async () => {
    const server = await start({ rateLimitPerMinute: 1 });
    await server.inject('/health');
    const response = await server.inject('/health');
    expect(response.statusCode).toBe(429);
    expect(apiErrorSchema.parse(response.json()).error.code).toBe('RATE_LIMITED');
  });

  it('atrás de um proxy, limita cada pessoa pelo próprio IP', async () => {
    const server = await start({ rateLimitPerMinute: 1, trustedProxies: 'loopback' });
    const from = async (forwarded: string) =>
      (await server.inject({ url: '/health', headers: { 'x-forwarded-for': forwarded } }))
        .statusCode;
    expect(await from('203.0.113.1')).toBe(200);
    expect(await from('203.0.113.2')).toBe(200);
    // O proxy acrescenta o IP real no fim. O começo pode ser inventado e não conta.
    expect(await from('198.51.100.7, 203.0.113.1')).toBe(429);
  });

  it('sem proxy, ignora o IP que a pessoa diz ter', async () => {
    const server = await start({ rateLimitPerMinute: 1 });
    const from = async (forwarded: string) =>
      (await server.inject({ url: '/health', headers: { 'x-forwarded-for': forwarded } }))
        .statusCode;
    expect(await from('203.0.113.1')).toBe(200);
    expect(await from('203.0.113.2')).toBe(429);
  });
});
