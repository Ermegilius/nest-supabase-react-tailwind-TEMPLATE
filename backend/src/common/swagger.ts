import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { writeFileSync } from 'node:fs';

/**
 * OpenAPI setup.
 *
 * This works because the project builds with `nest build`: the swagger CLI plugin declared in
 * nest-cli.json is a Nest-CLI compiler transformer, so it infers types, DTO members and
 * `class-validator` constraints without decorating every property by hand. A project that
 * later switches to plain `tsc` loses the plugin and inherits hand-maintained API docs, which
 * drift — adopting it at template stage is what keeps that door open.
 */
export function buildOpenApiDocument(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('API')
    .setDescription('Generated from the running Nest application.')
    .setVersion('1.0')
    // Named to match the guard: routes are authenticated unless marked @Public().
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'supabase-access-token',
    )
    .build();

  return SwaggerModule.createDocument(app, config);
}

/**
 * Mounts `/api/docs` — **non-production only**.
 *
 * An open schema endpoint enumerates every route and payload shape for anyone who asks, so
 * this is gated rather than merely unlinked. Being unlinked is not a control.
 */
export function setupSwagger(app: INestApplication, nodeEnv: string): boolean {
  if (nodeEnv === 'production') return false;

  SwaggerModule.setup('api/docs', app, buildOpenApiDocument(app), {
    swaggerOptions: { persistAuthorization: true },
  });
  return true;
}

/** Writes `openapi.json` for client generators and contract diffing, then exits. */
export function writeOpenApiFile(app: INestApplication, outPath: string): void {
  writeFileSync(outPath, JSON.stringify(buildOpenApiDocument(app), null, 2));
}
