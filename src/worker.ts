import { NestFactory } from '@nestjs/core';
import { WorkerAppModule } from './worker-app.module';
import { initializeErrorTracking } from './shared/infrastructure/observability/error-tracking';
import { ErrorTrackingLogger } from './shared/infrastructure/observability/error-tracking-logger';

async function bootstrap() {
  initializeErrorTracking('wordhabit-worker');

  const app = await NestFactory.createApplicationContext(WorkerAppModule, {
    logger: new ErrorTrackingLogger(),
  });

  // Fly stops machines with a signal; without this, the pool's
  // connections linger against the role cap until Postgres reaps them.
  app.enableShutdownHooks();
}

void bootstrap();
