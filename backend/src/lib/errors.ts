import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import type { PostgrestError } from '@supabase/supabase-js';
import { ZodError } from 'zod';

const NAMES: Record<number, string> = {
  400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden',
  404: 'Not Found', 409: 'Conflict', 429: 'Too Many Requests', 500: 'Internal Server Error', 503: 'Service Unavailable',
};

export class HttpError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
  }
}

/** Unwrap a Supabase result or throw a mapped HttpError. */
export function unwrap<T extends Record<string, any> = Record<string, unknown>>(
  res: { data: T | null; error: PostgrestError | null }
): T {
  if (res.error) {
    if (res.error.code === '23505') throw new HttpError(409, 'Conflict: duplicate or already open');
    if (res.error.code === '23514') throw new HttpError(400, 'Invalid values (check constraint failed)');
    if (res.error.code === '23503') throw new HttpError(400, 'Referenced record does not exist');
    throw res.error; // unknown -> handled as 500 and logged, never leaked
  }
  return res.data as T;
}


export function errorHandler(err: FastifyError | Error, req: FastifyRequest, reply: FastifyReply) {
  if (err instanceof ZodError) {
    const message = err.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ');
    return reply.status(400).send({ statusCode: 400, error: NAMES[400], message });
  }
  if (err instanceof HttpError) {
    return reply.status(err.statusCode).send({
      statusCode: err.statusCode, error: NAMES[err.statusCode] ?? 'Error', message: err.message,
    });
  }
  const status = (err as FastifyError).statusCode;
  if (status && status < 500) {
    return reply.status(status).send({ statusCode: status, error: NAMES[status] ?? 'Error', message: err.message });
  }
  req.log.error(err);
  return reply.status(500).send({ statusCode: 500, error: NAMES[500], message: 'Something went wrong' });
}

export const isNetworkError = (e: { name?: string; message?: string }) =>
  e.name === 'AuthRetryableFetchError' || /fetch failed|ENOTFOUND|ETIMEDOUT|ECONNRESET/i.test(e.message ?? '');