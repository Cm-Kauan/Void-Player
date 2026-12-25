import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: './test/support/test-database.ts',
    include: ['test/**/*.test.ts'],
    // Ao iniciar, o servidor tira das salas quem está offline. Dois ao mesmo tempo no
    // mesmo banco interfeririam um no outro; em produção há só uma instância.
    fileParallelism: false,
  },
});
