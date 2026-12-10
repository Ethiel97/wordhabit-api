import { OnWorkerEvent, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { captureException } from '../observability/error-tracking';

export abstract class ErrorReportingWorkerHost extends WorkerHost {
  @OnWorkerEvent('failed')
  reportFailedJob(job: Job | undefined, error: Error): void {
    const attemptsAllowed = job?.opts.attempts ?? 1;
    const isFinalFailure = !job || job.attemptsMade >= attemptsAllowed;
    if (!isFinalFailure) return; // ne pas alerter à chaque retry

    captureException(error, {
      properties: {
        queue: job?.queueName,
        job_name: job?.name,
        job_id: job?.id,
        attempts_made: job?.attemptsMade,
      },
    });
  }
}
