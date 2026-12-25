import { apiErrorSchema, type ErrorCode } from '@vortex/contracts';
import { parseApiOrigin } from '../../../shared/api-url';

export const apiOrigin = parseApiOrigin(import.meta.env.VITE_API_URL);

const TIMEOUT_MS = 10_000;

export type RequestFailure = ErrorCode | 'NETWORK' | 'UNEXPECTED';

/** Falha de uma chamada à API, com mensagem pronta para mostrar. */
export class ApiRequestError extends Error {
  constructor(
    readonly code: RequestFailure,
    message: string,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
}

export async function sendRequest(
  path: string,
  { method = 'GET', body }: RequestOptions = {},
  accessToken?: string,
): Promise<unknown> {
  let response: Response;
  let text: string;
  try {
    response = await fetch(apiOrigin + path, {
      method,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    text = await response.text();
  } catch {
    throw new ApiRequestError('NETWORK', 'Não foi possível falar com o servidor.');
  }

  let json: unknown;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    throw new ApiRequestError('UNEXPECTED', 'O servidor enviou uma resposta inesperada.');
  }
  if (response.ok) return json;
  const failure = apiErrorSchema.safeParse(json);
  if (!failure.success) {
    throw new ApiRequestError('UNEXPECTED', 'O servidor enviou uma resposta inesperada.');
  }
  throw new ApiRequestError(failure.data.error.code, failure.data.error.message);
}

export const messageOf = (error: unknown): string =>
  error instanceof ApiRequestError ? error.message : 'Algo deu errado. Tente novamente.';
