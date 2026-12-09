import 'reflect-metadata';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app/app.module';

export function configure(app: INestApplication) {
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  const origins = (process.env.CORS_ORIGINS || 'http://localhost:3620').split(',').map((s) => s.trim());
  app.enableCors({ origin: origins, allowedHeaders: ['Authorization', 'Content-Type'] });
  return app;
}

async function bootstrap() {
  const app = configure(await NestFactory.create(AppModule, { logger: ['error', 'warn', 'log'] }));
  app.enableShutdownHooks();
  const port = Number(process.env.PORT || 8620);
  await app.listen(port, '0.0.0.0');
  console.log(`mcp-generator listening on :${port}`);
}
if (require.main === module) bootstrap();
