import type { ApiError, ErrorCode } from '@vortex/contracts';
import type { FastifyError, FastifyInstance } from 'fastify';
import { AppError } from './app-error.js';

const errors: Record<ErrorCode, { status: number; message: string }> = {
  BAD_REQUEST: { status: 400, message: 'Requisição inválida.' },
  NOT_FOUND: { status: 404, message: 'Recurso não encontrado.' },
  RATE_LIMITED: {
    status: 429,
    message: 'Muitas requisições. Aguarde um momento e tente novamente.',
  },
  PAYLOAD_TOO_LARGE: { status: 413, message: 'Conteúdo grande demais.' },
  INTERNAL_ERROR: { status: 500, message: 'Erro interno. Tente novamente.' },
  UNAUTHENTICATED: { status: 401, message: 'Entre na sua conta para continuar.' },
  INVALID_CREDENTIALS: { status: 401, message: 'E-mail ou senha incorretos.' },
  SESSION_EXPIRED: { status: 401, message: 'Sua sessão expirou. Entre novamente.' },
  EMAIL_TAKEN: { status: 409, message: 'Este e-mail já tem uma conta.' },
  USERNAME_TAKEN: { status: 409, message: 'Este nome de usuário já está em uso.' },
  USER_NOT_FOUND: { status: 404, message: 'Usuário não encontrado.' },
  CANNOT_ADD_SELF: { status: 400, message: 'Você não pode adicionar a si mesmo.' },
  ALREADY_FRIENDS: { status: 409, message: 'Vocês já são amigos.' },
  REQUEST_ALREADY_SENT: { status: 409, message: 'Você já enviou um pedido para esta pessoa.' },
  NOT_FRIENDS: { status: 403, message: 'Só é possível convidar amigos.' },
  ROOM_NOT_FOUND: { status: 404, message: 'Sala não encontrada ou já encerrada.' },
  ROOM_FULL: { status: 409, message: 'A sala está cheia.' },
  ALREADY_IN_ROOM: { status: 409, message: 'Saia da sala atual antes de entrar em outra.' },
  NOT_IN_ROOM: { status: 403, message: 'Você não está nesta sala.' },
  NOT_ROOM_OWNER: { status: 403, message: 'Só o administrador pode encerrar a sala.' },
};

const codeByStatus: Partial<Record<number, ErrorCode>> = {
  404: 'NOT_FOUND',
  413: 'PAYLOAD_TOO_LARGE',
  429: 'RATE_LIMITED',
};

function toCode(error: FastifyError | AppError): ErrorCode {
  if (error instanceof AppError) return error.code;
  const status = error.statusCode ?? 500;
  if (status < 400 || status >= 500) return 'INTERNAL_ERROR';
  return codeByStatus[status] ?? 'BAD_REQUEST';
}

/** Padroniza os erros. Detalhes internos vão só para o log. */
export function registerErrorHandling(app: FastifyInstance): void {
  const respond = (code: ErrorCode, requestId: string): ApiError => ({
    error: { code, message: errors[code].message, requestId },
  });

  app.setNotFoundHandler((request, reply) =>
    reply.status(404).send(respond('NOT_FOUND', request.id)),
  );

  app.setErrorHandler<FastifyError | AppError>((error, request, reply) => {
    const code = toCode(error);
    if (code === 'INTERNAL_ERROR') request.log.error({ err: error }, 'falha não tratada');
    return reply.status(errors[code].status).send(respond(code, request.id));
  });
}
