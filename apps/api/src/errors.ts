import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException } from '@nestjs/common';
import type { Logger } from '@platform/core';
import type { PlatformRequest } from '@platform/core/nest';
import type { FastifyReply } from 'fastify';

/** Known errors keep their code; anything else is logged and answered without details. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const request = host.switchToHttp().getRequest<PlatformRequest>();
    const reply = host.switchToHttp().getResponse<FastifyReply>();
    if (exception instanceof HttpException) {
      const body = exception.getResponse();
      const payload = typeof body === 'object' && 'error' in body && !('statusCode' in body) ? body : { error: 'request_failed' };
      void reply.status(exception.getStatus()).send({ ...payload, requestId: request.id });
      return;
    }
    this.logger.error({ requestId: request.id, err: exception }, 'request failed');
    void reply.status(500).send({ error: 'internal', requestId: request.id });
  }
}
