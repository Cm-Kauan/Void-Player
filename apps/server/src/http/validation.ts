import { z } from 'zod';
import { AppError } from './app-error.js';

export function parse<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const result = schema.safeParse(value);
  if (!result.success) throw new AppError('BAD_REQUEST');
  return result.data;
}

const uuid = z.uuid();

/** Lê um parâmetro de rota que precisa ser UUID. */
export function uuidParam(params: unknown, name: string): string {
  return parse(uuid, (params as Record<string, unknown>)[name]);
}
