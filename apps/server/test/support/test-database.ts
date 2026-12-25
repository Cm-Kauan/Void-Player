import { execFileSync } from 'node:child_process';
import path from 'node:path';

const base = process.env.DATABASE_URL ?? 'postgresql://vortex:vortex_dev@localhost:5432/vortex';

/** Banco separado: os testes nunca tocam nos dados de desenvolvimento. */
export const testDatabaseUrl = (() => {
  const url = new URL(base);
  if (!url.pathname.endsWith('_test')) url.pathname += '_test';
  return url.href;
})();

/** Cria o banco, se faltar, e aplica as migrações reais. */
export default function setup(): void {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: path.resolve(import.meta.dirname, '../..'),
    env: { ...process.env, DATABASE_URL: testDatabaseUrl },
    stdio: ['ignore', 'ignore', 'inherit'],
    shell: process.platform === 'win32',
  });
}
