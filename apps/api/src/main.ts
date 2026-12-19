import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { type Env, listenPort } from './config/env.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  app.setGlobalPrefix('api');
  app.enableCors({ origin: config.get('CORS_ORIGIN', { infer: true }) });
  app.enableShutdownHooks();

  const port = listenPort({
    PORT: config.get('PORT', { infer: true }),
    API_PORT: config.get('API_PORT', { infer: true }),
  });
  await app.listen(port);
  Logger.log(`API is listening on port ${port}, prefix /api`, 'Bootstrap');
}
await bootstrap();
