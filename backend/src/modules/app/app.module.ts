import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { SupabaseModule } from '../supabase/supabase.module';
import { TestDataModule } from '../test-data/test-data.module';
import { AllExceptionsFilter } from '../../common/filters/all-exceptions.filter';
import { SupabaseAuthGuard } from '../../common/guards/supabase-auth.guard';
import * as Joi from 'joi';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      expandVariables: true, // Enable variable expansion like ${SUPABASE_PROJECT_ID}
      envFilePath: [
        `../.env.${process.env.NODE_ENV || 'development'}`, // Environment-specific file
      ],
      validationSchema: Joi.object({
        // Application
        NODE_ENV: Joi.string()
          .valid('development', 'production', 'test')
          .default('development'),
        PORT: Joi.number().port().default(3000),
        ALLOWED_ORIGINS: Joi.string().default('http://localhost:8000'),

        // Supabase - New API Keys Only
        SUPABASE_PROJECT_ID: Joi.string().required(),
        SUPABASE_DB_PASSWORD: Joi.string().required(),
        SUPABASE_URL: Joi.string().uri().required(),
        SUPABASE_STORAGE_URL: Joi.string().uri().required(),
        SUPABASE_PUBLISHABLE_KEY: Joi.string()
          .pattern(/^sb_publishable_/)
          .required(),
        SUPABASE_SECRET_KEY_DEFAULT: Joi.string()
          .pattern(/^sb_secret_/)
          .required(),
        VITE_SUPABASE_URL: Joi.string().uri().required(),
        VITE_SUPABASE_PUBLISHABLE_KEY: Joi.string()
          .pattern(/^sb_publishable_/)
          .required(),
        VITE_API_URL: Joi.string().uri().default('http://127.0.0.1:3000/api'),
      }),
      validationOptions: {
        allowUnknown: true, // Allow extra env vars not in schema
        abortEarly: false, // Show all validation errors at once
      },
    }),
    // Tiers are NAMED. A per-route override must target a name — `@Throttle({ default: … })`
    // matches nothing here and silently leaves the global limits in place.
    ThrottlerModule.forRoot({
      throttlers: [
        { name: 'short', ttl: 1000, limit: 10 },
        { name: 'medium', ttl: 10_000, limit: 50 },
        { name: 'long', ttl: 60_000, limit: 300 },
      ],
    }),
    SupabaseModule,
    TestDataModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Order matters: the throttler runs first so an unauthenticated flood is rejected
    // before it can cost a token-verification round trip to Supabase.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: SupabaseAuthGuard },
    // Registered here rather than via app.useGlobalFilters() in main.ts so it participates
    // in DI. A global filter suppresses Nest's default exception logging — this one logs
    // 5xx itself; see the filter for why that is not optional.
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
