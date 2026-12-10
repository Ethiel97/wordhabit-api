import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { HttpExceptionFilter } from './shared/presentation/http/http-exception.filter';
import { initializeErrorTracking } from './shared/infrastructure/observability/error-tracking';
import { ErrorTrackingLogger } from './shared/infrastructure/observability/error-tracking-logger';

async function bootstrap() {
  initializeErrorTracking('wordhabit-api');

  const app = await NestFactory.create(AppModule, {
    logger: new ErrorTrackingLogger(),
  });

  app.setGlobalPrefix('api', {
    exclude: ['nestlens', 'nestlens/*', '__nestlens__', '__nestlens__/*'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());
  // Fly stops machines with a signal; without this, the pool's
  // connections linger against the role cap until Postgres reaps them.
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 4000);
}

void bootstrap();
