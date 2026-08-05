import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { resolve } from 'node:path';
import { AppModule } from './modules/app/app.module';
import { writeOpenApiFile } from './common/swagger';

/**
 * Dumps `openapi.json` without serving anything.
 *
 * Uses `NestFactory.create` with the HTTP adapter left unlistened rather than
 * `createApplicationContext`, because route metadata only exists once controllers are
 * registered against an HTTP server.
 *
 * Note this still boots AppModule, so the env file must validate — the same Joi schema the
 * app uses. That is deliberate: a schema that cannot be satisfied is a broken config, and
 * finding out here is cheaper than finding out on deploy.
 */
async function generate(): Promise<void> {
  const logger = new Logger('OpenAPI');
  const app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix('api');
  await app.init();

  const outPath = resolve(process.cwd(), 'openapi.json');
  writeOpenApiFile(app, outPath);
  await app.close();

  logger.log(`Wrote ${outPath}`);
}

generate().catch((err) => {
  new Logger('OpenAPI').error(
    'Failed to generate openapi.json',
    err instanceof Error ? err.stack : String(err),
  );
  process.exit(1);
});
