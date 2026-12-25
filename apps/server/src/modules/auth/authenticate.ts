import type { FastifyInstance, FastifyRequest } from 'fastify';
import { AppError } from '../../http/app-error.js';
import type { AuthService } from './auth.service.js';
import type { Identity } from './tokens.js';

declare module 'fastify' {
  interface FastifyRequest {
    identity: Identity | null;
  }
}

/** Protege todas as rotas registradas em `app`, inclusive as que forem criadas depois. */
export function requireAuthentication(app: FastifyInstance, auth: AuthService): void {
  app.addHook('onRequest', async (request) => {
    const [scheme, token] = (request.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new AppError('UNAUTHENTICATED');
    request.identity = await auth.authenticate(token);
  });
}

export function userIdOf(request: FastifyRequest): string {
  if (!request.identity) throw new AppError('UNAUTHENTICATED');
  return request.identity.userId;
}
