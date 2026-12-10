import { ConsoleLogger } from '@nestjs/common';
import { captureException } from './error-tracking';

export class ErrorTrackingLogger extends ConsoleLogger {
  error(message: unknown, ...optionalParams: unknown[]): void {
    super.error(message, ...optionalParams);

    if (
      this.context === 'ExceptionsHandler' ||
      optionalParams.includes('ExceptionsHandler')
    ) {
      // Avoid double reporting of exceptions handled by Nest's ExceptionsHandler
      return;
    }

    if (message instanceof Error) {
      captureException(message);
      return;
    }

    // Nest convention: logger.error(message, stack?, context?)
    const [stack] = optionalParams;
    const error = new Error(String(message));
    if (typeof stack === 'string') {
      error.stack = stack;
    }
    captureException(error);
  }
}
