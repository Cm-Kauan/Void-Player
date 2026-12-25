import type { FastifyInstance } from 'fastify';
import { AppError } from '../../http/app-error.js';
import { uuidParam } from '../../http/validation.js';
import { userIdOf } from '../auth/authenticate.js';
import type { RoomsService } from '../rooms/rooms.service.js';
import type { MediaService } from './media.service.js';

export function registerMediaRoutes(
  app: FastifyInstance,
  media: MediaService,
  rooms: RoomsService,
): void {
  const config = { rateLimit: { max: 60, timeWindow: '1 minute' } };
  app.post('/rooms/:roomId/media-token', { config }, async (request) => {
    const userId = userIdOf(request);
    const roomId = uuidParam(request.params, 'roomId');
    if (!(await rooms.isMember(userId, roomId))) throw new AppError('NOT_IN_ROOM');
    return { token: await media.createToken(userId, roomId) };
  });
}

/**
 * Avisos do LiveKit. Um token emitido antes da saída ainda abriria a sala por alguns instantes,
 * então cada entrada é conferida de novo com o banco.
 */
export async function registerMediaWebhook(
  app: FastifyInstance,
  media: MediaService,
  rooms: RoomsService,
): Promise<void> {
  await app.register(async (scope) => {
    // A assinatura cobre os bytes exatos do corpo.
    scope.addContentTypeParser(
      'application/webhook+json',
      { parseAs: 'string' },
      (_request, body, done) => done(null, body),
    );
    scope.post('/livekit/webhook', { config: { rateLimit: false } }, async (request, reply) => {
      const body = typeof request.body === 'string' ? request.body : '';
      const event = await media.readWebhook(body, request.headers.authorization).catch(() => {
        throw new AppError('UNAUTHENTICATED');
      });
      const userId = event.participant?.identity;
      const roomId = event.room?.name;
      if (event.event === 'participant_joined' && userId && roomId) {
        if (!(await rooms.isMember(userId, roomId))) media.removeParticipant(userId, roomId);
      }
      return reply.status(204).send();
    });
  });
}
