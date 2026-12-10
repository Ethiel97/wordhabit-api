type ApiErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'UNPROCESSABLE_ENTITY'
  | 'HTTP_ERROR'
  | 'INTERNAL_SERVER_ERROR';

import type { ArgumentsHost } from '@nestjs/common';
import {
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { captureException } from '../../infrastructure/observability/error-tracking';
import { ApiErrorResponse } from './api-error-response';
import { AppError } from '../../application/errors/app-error';
import type { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    if (exception instanceof AppError) {
      response.status(exception.statusCode).json(
        ApiErrorResponse.of({
          code: exception.code,
          status: exception.statusCode,
          message: exception.message,
          details: {
            path: request.url,
            ...(exception.details ?? {}),
          },
        }),
      );

      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      let message = 'An unexpected error occurred.';
      let cause: unknown;

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (
        typeof exceptionResponse === 'object' &&
        exceptionResponse !== null
      ) {
        const responseObject = exceptionResponse as Record<string, unknown>;

        if (typeof responseObject.message === 'string') {
          message = responseObject.message;
        } else if (Array.isArray(responseObject.message)) {
          message = 'Validation failed.';
          cause = responseObject.message; // only validation errors, not full payload
        }
      }

      response.status(status).json(
        ApiErrorResponse.of({
          code: this.mapHttpStatusToCode(status),
          status: status,
          message,
          details: {
            path: request.url,
            ...(cause !== undefined ? { cause } : {}),
          },
        }),
      );

      if (status >= 500) {
        this.report(exception, request, status);
      }

      return;
    }

    // Nothing recognised it, so nothing is known about it — the one
    // case that is always worth reporting.
    this.report(exception, request, HttpStatus.INTERNAL_SERVER_ERROR);

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(
      ApiErrorResponse.of({
        code: 'INTERNAL_SERVER_ERROR',
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'An unexpected internal server error occurred.',
        details: {
          path: request.url,
        },
      }),
    );
  }

  private report(exception: unknown, request: Request, status: number): void {
    const { user } = request as Request & { user?: { id?: string } };
    const route = request.route as { path?: string } | undefined;

    captureException(exception, {
      distinctId: user?.id,
      properties: {
        method: request.method,
        route: route?.path ?? request.path,
        status,
      },
    });
  }

  private mapHttpStatusToCode(status: HttpStatus): ApiErrorCode {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'BAD_REQUEST';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'CONFLICT';
      case HttpStatus.UNPROCESSABLE_ENTITY:
        return 'UNPROCESSABLE_ENTITY';
      default:
        return 'HTTP_ERROR';
    }
  }
}
