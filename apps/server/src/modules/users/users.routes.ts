import { updateMeInputSchema, type Me } from '@vortex/contracts';
import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { parse } from '../../http/validation.js';
import { userIdOf } from '../auth/authenticate.js';
import { meSelect } from './user-view.js';

export function registerUserRoutes(
  app: FastifyInstance,
  db: PrismaClient,
  onProfileChanged: (userId: string) => Promise<void>,
): void {
  app.get('/me', (request): Promise<Me> =>
    db.user.findUniqueOrThrow({ where: { id: userIdOf(request) }, select: meSelect }),
  );

  app.patch('/me', async (request): Promise<Me> => {
    const data = parse(updateMeInputSchema, request.body);
    const id = userIdOf(request);
    const me = await db.user.update({ where: { id }, data, select: meSelect });
    await onProfileChanged(id);
    return me;
  });
}
