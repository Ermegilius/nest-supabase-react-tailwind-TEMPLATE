import { NestFactory } from '@nestjs/core';
import { AppModule } from './modules/app/app.module';
import { ConfigService } from '@nestjs/config';
import { Logger, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { setupSwagger } from './common/swagger';

const bootstrapLogger = new Logger('Bootstrap');

// The try/catch in bootstrap() only covers startup. These cover the rest of the process
// lifetime, which is where fire-and-forget rejections actually happen.
//
// Logged, not fatal: an unhandled rejection terminates the process by default on Node >= 15,
// so one failed background dispatch would take the whole server down.
process.on('unhandledRejection', (reason) => {
  bootstrapLogger.error(
    'Unhandled promise rejection',
    reason instanceof Error ? reason.stack : String(reason),
  );
});

// Fatal on purpose: an uncaught synchronous exception can leave the process in an undefined
// state, so exit and let the process manager start a clean one. This preserves Node's
// fail-fast default while making sure the reason is recorded first.
process.on('uncaughtException', (err) => {
  bootstrapLogger.error(
    'Uncaught exception',
    err instanceof Error ? err.stack : String(err),
  );
  process.exit(1);
});

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  try {
    const app = await NestFactory.create(AppModule);

    // Get ConfigService from the app instance
    const configService = app.get(ConfigService);

    // Get config values with proper defaults
    const port = configService.getOrThrow<number>('PORT');
    const nodeEnv = configService.getOrThrow<string>('NODE_ENV');
    const allowedOriginsStr =
      configService.getOrThrow<string>('ALLOWED_ORIGINS');

    // Security headers. CSP and Cross-Origin-Resource-Policy are off: this is a JSON API
    // consumed cross-origin by the SPA, where neither adds protection and both can break
    // that consumption. The valuable ones stay on — notably X-Content-Type-Options: nosniff.
    app.use(
      helmet({
        contentSecurityPolicy: false,
        crossOriginResourcePolicy: false,
      }),
    );

    // Parse origins - handle both comma-separated and single origin.
    // The trailing-slash strip is load-bearing: a browser's `Origin` header never has one,
    // so `https://app.example.com/` in env would silently match nothing and every CORS
    // request would fail with no clue as to why.
    const origins = allowedOriginsStr
      .split(',')
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter((origin) => origin.length > 0);

    // Enable CORS for frontend
    app.enableCors({
      origin: origins.length > 0 ? origins : true,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    });

    // Enable global validation pipe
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

    // Set global API prefix
    app.setGlobalPrefix('api');

    // After setGlobalPrefix, so documented paths match the ones actually served.
    const docsMounted = setupSwagger(app, nodeEnv);

    // Start server
    await app.listen(port);

    logger.log(`🚀 Application is running on: http://localhost:${port}/api`);
    logger.log(`📦 Environment: ${nodeEnv}`);
    logger.log(`🌐 CORS enabled for: ${origins.join(', ')}`);
    if (docsMounted) {
      logger.log(`📖 API docs: http://localhost:${port}/api/docs`);
    }
  } catch (error) {
    logger.error(`❌ Failed to start application:`, error);
    process.exit(1);
  }
}

bootstrap().catch((err) => {
  const logger = new Logger('Bootstrap');
  logger.error('💥 Unhandled bootstrap error:', err);
  process.exit(1);
});
