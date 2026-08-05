import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

/** Shape returned to the client for every unhandled error. */
export interface ErrorResponseBody {
  statusCode: number;
  /**
   * Stable, machine-readable identifier. Clients branch on THIS, never on `message` —
   * message text is human-facing and changes with rewording or translation.
   */
  errorCode: string;
  message: string;
  path: string;
  timestamp: string;
}

/**
 * Global exception filter.
 *
 * Registering a global filter SUPPRESSES Nest's own exception logging. Without the explicit
 * logging below, a production 500 would produce a tidy client response and no stack trace
 * anywhere — the failure mode this filter exists to prevent, not to cause.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const isHttp = exception instanceof HttpException;
    // Typed as HttpStatus rather than number so the comparisons below stay enum-to-enum;
    // getStatus() is declared as `number`.
    const status: HttpStatus = isHttp
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    const { errorCode, message } = this.describe(exception, isHttp, status);

    // 5xx only. 4xx are client mistakes and logging them is noise that hides real faults.
    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.url} -> ${status} [${errorCode}]`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body: ErrorResponseBody = {
      statusCode: status,
      errorCode,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
    };

    response.status(status).json(body);
  }

  private describe(
    exception: unknown,
    isHttp: boolean,
    status: HttpStatus,
  ): { errorCode: string; message: string } {
    // Never surface an internal error's message: it can carry connection strings, SQL, or
    // file paths. Client-facing text for 5xx is deliberately generic.
    if (!isHttp || status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      return {
        errorCode: 'INTERNAL_ERROR',
        message: 'Internal server error',
      };
    }

    const httpException = exception as HttpException;
    const payload = httpException.getResponse();

    if (typeof payload === 'string') {
      return { errorCode: this.defaultCode(status), message: payload };
    }

    const record = payload as Record<string, unknown>;
    const rawMessage = record.message;

    return {
      // A handler may attach its own errorCode; otherwise derive one from the status so the
      // channel is always present and clients can rely on it existing.
      errorCode:
        typeof record.errorCode === 'string'
          ? record.errorCode
          : this.defaultCode(status),
      message: Array.isArray(rawMessage)
        ? rawMessage.join(', ')
        : typeof rawMessage === 'string'
          ? rawMessage
          : httpException.message,
    };
  }

  private defaultCode(status: number): string {
    return (
      {
        [HttpStatus.BAD_REQUEST]: 'BAD_REQUEST',
        [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
        [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
        [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
        [HttpStatus.CONFLICT]: 'CONFLICT',
        [HttpStatus.TOO_MANY_REQUESTS]: 'RATE_LIMITED',
      }[status] ?? 'HTTP_ERROR'
    );
  }
}
