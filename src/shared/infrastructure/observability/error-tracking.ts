import { PostHog } from 'posthog-node';

let client: PostHog | undefined;

export type ExceptionContext = {
  distinctId?: string;
  properties?: Record<string, unknown>;
};

export function initializeErrorTracking(serviceName: string): void {
  const token = process.env.POSTHOG_PROJECT_TOKEN?.trim();

  if (!token) {
    return;
  }

  client = new PostHog(token, {
    host: process.env.POSTHOG_HOST?.trim() || undefined,
    enableExceptionAutocapture: true,
    // Exceptions are rare: sent one by one, none waits in memory when Fly
    // stops an idle machine.
    flushAt: 1,
    flushInterval: 0,
  });
  void client.register({ service: serviceName });
}

export function captureException(
  error: unknown,
  context: ExceptionContext = {},
): void {
  client?.captureException(error, context);
}
