import type { FastifyReply } from 'fastify';
import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function handleRouteError(err: unknown, reply: FastifyReply) {
  if (err instanceof AppError) {
    return reply.status(err.statusCode).send({
      error: err.message,
      code: err.code ?? 'APP_ERROR',
    });
  }
  if (err instanceof ZodError) {
    return reply.status(400).send({
      error: 'Geçersiz istek verisi',
      code: 'VALIDATION_ERROR',
      details: err.flatten(),
    });
  }
  const message = err instanceof Error ? err.message : 'Beklenmeyen sunucu hatası';
  return reply.status(500).send({ error: message, code: 'INTERNAL_ERROR' });
}
