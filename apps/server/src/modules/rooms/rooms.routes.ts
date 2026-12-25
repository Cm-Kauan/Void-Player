import {
  createRoomInputSchema,
  inviteInputSchema,
  joinRoomInputSchema,
  sendMessageInputSchema,
} from '@vortex/contracts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { parse, uuidParam } from '../../http/validation.js';
import { userIdOf } from '../auth/authenticate.js';
import type { RoomsService } from './rooms.service.js';

const roomIdOf = (request: FastifyRequest) => uuidParam(request.params, 'roomId');
const limit = (max: number) => ({ config: { rateLimit: { max, timeWindow: '1 minute' } } });

export function registerRoomRoutes(app: FastifyInstance, rooms: RoomsService): void {
  app.post('/rooms', limit(10), async (request, reply) => {
    const { name } = parse(createRoomInputSchema, request.body);
    const room = await rooms.create(userIdOf(request), name);
    return reply.status(201).send(room);
  });
  // Limite baixo: impede procurar salas testando códigos.
  app.post('/rooms/join', limit(20), (request) =>
    rooms.join(userIdOf(request), parse(joinRoomInputSchema, request.body).code),
  );
  app.get('/rooms/current', async (request) => ({ room: await rooms.current(userIdOf(request)) }));
  app.get('/rooms/recent', async (request) => ({ rooms: await rooms.recent(userIdOf(request)) }));

  app.post('/rooms/:roomId/leave', async (request, reply) => {
    await rooms.leave(userIdOf(request), roomIdOf(request));
    return reply.status(204).send();
  });
  app.post('/rooms/:roomId/close', async (request, reply) => {
    await rooms.close(userIdOf(request), roomIdOf(request));
    return reply.status(204).send();
  });
  app.post('/rooms/:roomId/invites', limit(30), async (request, reply) => {
    const { userId } = parse(inviteInputSchema, request.body);
    await rooms.invite(userIdOf(request), roomIdOf(request), userId);
    return reply.status(204).send();
  });

  app.get('/rooms/:roomId/messages', async (request) => ({
    messages: await rooms.messages(userIdOf(request), roomIdOf(request)),
  }));
  app.post('/rooms/:roomId/messages', limit(60), async (request, reply) => {
    const { body } = parse(sendMessageInputSchema, request.body);
    const message = await rooms.sendMessage(userIdOf(request), roomIdOf(request), body);
    return reply.status(201).send(message);
  });

  app.get('/invites', async (request) => ({ invites: await rooms.invites(userIdOf(request)) }));
  app.delete('/invites/:roomId', async (request, reply) => {
    await rooms.declineInvite(userIdOf(request), roomIdOf(request));
    return reply.status(204).send();
  });
}
