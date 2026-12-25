import { afterAll, describe, expect, it } from 'vitest';
import { createDatabase } from '../src/db/database.js';
import { testDatabaseUrl } from './support/test-database.js';

const database = createDatabase(testDatabaseUrl);
afterAll(() => database.close());

describe('PostgreSQL', () => {
  it('responde ao ping', async () => {
    await expect(database.ping()).resolves.toBeUndefined();
  });

  it('tem a migração aplicada e garante e-mail único', async () => {
    const rollback = new Error('rollback');
    const email = `teste-${crypto.randomUUID()}@example.com`;
    const data = { email, displayName: 'Teste', passwordHash: 'x' };
    const run = database.client.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { ...data, username: 'teste_a' } });
      expect(user.id).toMatch(/^[0-9a-f-]{36}$/);
      await expect(
        tx.user.create({ data: { ...data, username: 'teste_b' } }),
      ).rejects.toMatchObject({ code: 'P2002' });
      throw rollback;
    });
    await expect(run).rejects.toBe(rollback);
  });

  it('rejeita o ping quando o banco está fora do ar', async () => {
    const offline = createDatabase('postgresql://x:x@127.0.0.1:1/x');
    await expect(offline.ping()).rejects.toThrow();
    await offline.close();
  });
});
