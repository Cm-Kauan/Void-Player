import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { launchApp } from './launch';

const serverDir = path.resolve(import.meta.dirname, '../../server');

async function startServer(): Promise<ChildProcess> {
  const server = spawn(process.execPath, ['dist/index.js'], {
    cwd: serverDir,
    stdio: ['ignore', 'ignore', 'inherit'],
    env: {
      ...process.env,
      LOG_LEVEL: 'warn',
      PORT: '3333',
      DATABASE_URL:
        process.env.DATABASE_URL ?? 'postgresql://vortex:vortex_dev@localhost:5432/vortex',
      CORS_ORIGINS: 'app://vortex',
    },
  });
  await expect(async () => {
    expect(server.exitCode).toBeNull();
    expect((await fetch('http://localhost:3333/health/ready')).status).toBe(200);
  }).toPass({ timeout: 10_000 });
  return server;
}

async function stopServer(server: ChildProcess): Promise<void> {
  if (server.exitCode !== null || server.signalCode !== null) return;
  const exited = once(server, 'exit');
  server.kill('SIGTERM');
  await exited;
}

test('conecta à API real, percebe a queda e reconecta sozinho', async () => {
  let server = await startServer();
  const vortex = await launchApp();
  const status = vortex.page.getByRole('status');
  try {
    await expect(status).toContainText('Conectado');
    await vortex.page.getByRole('button', { name: 'Configurações' }).click();
    await expect(vortex.page.getByText('Respondendo', { exact: true })).toBeVisible();

    await stopServer(server);
    // A verificação periódica com o servidor saudável ocorre a cada 20 s.
    await expect(status).toContainText('Sem conexão', { timeout: 25_000 });

    server = await startServer();
    await expect(status).toContainText('Conectado', { timeout: 10_000 });
  } finally {
    await vortex.close();
    await stopServer(server);
  }
});
