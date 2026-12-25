import { loginInputSchema, refreshInputSchema, registerInputSchema } from '@vortex/contracts';
import type { FastifyInstance } from 'fastify';
import { parse } from '../../http/validation.js';
import type { AuthService } from './auth.service.js';

export function registerAuthRoutes(
  app: FastifyInstance,
  auth: AuthService,
  attemptsPerMinute: number,
): void {
  // Limite próprio e baixo: dificulta adivinhar senhas e protege o custo do Argon2.
  const config = { rateLimit: { max: attemptsPerMinute, timeWindow: '1 minute' } };

  app.post('/auth/register', { config }, async (request, reply) => {
    reply.status(201);
    return auth.register(parse(registerInputSchema, request.body));
  });
  app.post('/auth/login', { config }, (request) =>
    auth.login(parse(loginInputSchema, request.body)),
  );
  app.post('/auth/refresh', (request) =>
    auth.refresh(parse(refreshInputSchema, request.body).refreshToken),
  );
  app.post('/auth/logout', async (request, reply) => {
    await auth.logout(parse(refreshInputSchema, request.body).refreshToken);
    return reply.status(204).send();
  });
}
