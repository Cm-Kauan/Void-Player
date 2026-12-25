import { Prisma } from '../generated/prisma/client.js';

/** Uma restrição de unicidade foi violada. */
export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
