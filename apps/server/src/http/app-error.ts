import type { ErrorCode } from '@vortex/contracts';

/** Erro esperado, com código que o app entende. A mensagem vem de `errors.ts`. */
export class AppError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
    this.name = 'AppError';
  }
}
