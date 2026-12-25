import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

export interface Database {
  readonly client: PrismaClient;
  /** Rejeita se o banco não responder. */
  ping(): Promise<void>;
  close(): Promise<void>;
}

export function createDatabase(url: string): Database {
  const adapter = new PrismaPg({
    connectionString: url,
    connectionTimeoutMillis: 3_000,
    query_timeout: 10_000,
  });
  const client = new PrismaClient({ adapter });
  return {
    client,
    ping: async () => {
      await client.$queryRaw`SELECT 1`;
    },
    close: () => client.$disconnect(),
  };
}
