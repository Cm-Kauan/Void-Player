import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { expect } from '@playwright/test';

const serverDir = path.resolve(import.meta.dirname, '../../server');

/** Sobe a API compilada, com banco e LiveKit reais. */
export async function startServer(): Promise<ChildProcess> {
  const server = spawn(process.execPath, ['dist/index.js'], {
    cwd: serverDir,
    stdio: ['ignore', 'ignore', 'inherit'],
    env: {
      ...process.env,
      LOG_LEVEL: 'warn',
      PORT: '3333',
      // O LiveKit roda em contêiner e precisa alcançar o webhook.
      HOST: '0.0.0.0',
      DATABASE_URL:
        process.env.DATABASE_URL ?? 'postgresql://vortex:vortex_dev@localhost:5432/vortex',
      CORS_ORIGINS: 'app://vortex',
      JWT_SECRET: 'segredo-de-teste-com-mais-de-32-caracteres',
      LIVEKIT_URL: 'ws://localhost:7880',
      LIVEKIT_API_KEY: 'vortex_dev',
      LIVEKIT_API_SECRET: 'segredo-do-livekit-so-para-desenvolvimento',
    },
  });
  await expect(async () => {
    expect(server.exitCode).toBeNull();
    expect((await fetch('http://localhost:3333/health/ready')).status).toBe(200);
  }).toPass({ timeout: 10_000 });
  return server;
}

export async function stopServer(server: ChildProcess): Promise<void> {
  if (server.exitCode !== null || server.signalCode !== null) return;
  const exited = once(server, 'exit');
  server.kill('SIGTERM');
  await exited;
}
