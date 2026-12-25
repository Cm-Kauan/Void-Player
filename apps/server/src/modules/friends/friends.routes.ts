import { friendRequestInputSchema } from '@vortex/contracts';
import type { FastifyInstance } from 'fastify';
import { parse, uuidParam } from '../../http/validation.js';
import { userIdOf } from '../auth/authenticate.js';
import type { FriendsService } from './friends.service.js';

export function registerFriendRoutes(app: FastifyInstance, friends: FriendsService): void {
  app.get('/friends', (request) => friends.list(userIdOf(request)));

  app.post(
    '/friends/requests',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { username } = parse(friendRequestInputSchema, request.body);
      await friends.request(userIdOf(request), username);
      return reply.status(204).send();
    },
  );
  app.post('/friends/:userId/accept', async (request, reply) => {
    await friends.accept(userIdOf(request), uuidParam(request.params, 'userId'));
    return reply.status(204).send();
  });
  app.delete('/friends/:userId', async (request, reply) => {
    await friends.remove(userIdOf(request), uuidParam(request.params, 'userId'));
    return reply.status(204).send();
  });
}
