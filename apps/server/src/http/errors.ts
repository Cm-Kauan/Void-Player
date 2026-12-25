import type { ApiError, ErrorCode } from '@vortex/contracts';
import type { FastifyError, FastifyInstance } from 'fastify';

const codeByStatus: Partial<Record<number, ErrorCode>> = {
  404: 'NOT_FOUND',
  413: 'PAYLOAD_TOO_LARGE',
  429: 'RATE_LIMITED',
};

const messages: Record<ErrorCode, string> = {
  BAD_REQUEST: 'Requisição inválida.',
  NOT_FOUND: 'Recurso não encontrado.',
  RATE_LIMITED: 'Muitas requisições. Aguarde um momento e tente novamente.',
  PAYLOAD_TOO_LARGE: 'Conteúdo grande demais.',
  INTERNAL_ERROR: 'Erro interno. Tente novamente.',
};

function body(code: ErrorCode, requestId: string): ApiError {
  return { error: { code, message: messages[code], requestId } };
}

/** Padroniza os erros. Detalhes internos vão só para o log. */
export function registerErrorHandling(app: FastifyInstance): void {
  app.setNotFoundHandler((request, reply) => reply.status(404).send(body('NOT_FOUND', request.id)));

  app.setErrorHandler<FastifyError>((error, request, reply) => {
    const status = error.statusCode ?? 500;
    if (status < 400 || status >= 500) {
      request.log.error({ err: error }, 'falha não tratada');
      return reply.status(500).send(body('INTERNAL_ERROR', request.id));
    }
    return reply.status(status).send(body(codeByStatus[status] ?? 'BAD_REQUEST', request.id));
  });
}
