import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@common/supabase.types';

@Injectable()
export class SupabaseService implements OnModuleInit {
  private readonly logger = new Logger(SupabaseService.name);
  // Definite-assignment assertions: these are created in onModuleInit, which Nest guarantees
  // runs before any consumer can reach the getters. The compiler cannot see that lifecycle,
  // so under `strict` it would otherwise demand a constructor initializer and force the
  // config reads out of the lifecycle hook.
  private supabaseClient!: SupabaseClient<Database>;
  private supabaseAdmin!: SupabaseClient<Database>;
  // Retained so getClientForUser() can build a per-request client without re-reading config.
  private supabaseUrl!: string;
  private publishableKey!: string;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const publishableKey = this.configService.getOrThrow<string>(
      'SUPABASE_PUBLISHABLE_KEY',
    );
    const secretKey = this.configService.getOrThrow<string>(
      'SUPABASE_SECRET_KEY_DEFAULT',
    );

    this.supabaseUrl = supabaseUrl;
    this.publishableKey = publishableKey;

    // Anonymous client — RLS evaluates it as the anon role, not as any caller.
    this.supabaseClient = createClient<Database>(supabaseUrl, publishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    // Admin client for privileged operations (bypasses RLS)
    this.supabaseAdmin = createClient<Database>(supabaseUrl, secretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    this.logger.log('✅ Supabase clients initialized successfully');
    this.logger.debug(`📍 Supabase URL: ${supabaseUrl}`);
  }

  /**
   * The anonymous client: publishable key, no user credential.
   *
   * RLS evaluates this as the **anon** role — NOT as the calling user. Use it only for
   * genuinely public data. For anything user-scoped use {@link getClientForUser}; this
   * method used to be called `getClient()` and documented as "respects RLS / use for
   * user-scoped operations", which silently returned anon-visible rows instead of the
   * caller's.
   */
  getAnonClient(): SupabaseClient<Database> {
    return this.supabaseClient;
  }

  /**
   * A client that acts **as the calling user**, so RLS policies evaluate against their id.
   *
   * Pass the token from `@CurrentUser()`; a new lightweight client is created per request
   * because the Authorization header is baked in at construction time. This is the only way
   * `auth.uid()` in a policy resolves to the caller.
   */
  getClientForUser(accessToken: string): SupabaseClient<Database> {
    return createClient<Database>(this.supabaseUrl, this.publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
  }

  /**
   * Get the admin Supabase client (bypasses RLS policies)
   * Use this for administrative operations only
   *
   * ⚠️ SECURITY WARNING: This client bypasses Row Level Security.
   * Only use in secure backend contexts. Never expose to frontend.
   */
  getAdminClient(): SupabaseClient<Database> {
    return this.supabaseAdmin;
  }

  /**
   * Health check to verify Supabase connection
   */
  async healthCheck(): Promise<{
    status: 'healthy' | 'unhealthy';
    details?: string;
  }> {
    try {
      const { error } = await this.supabaseClient
        .from('test_table')
        .select('id')
        .limit(1);

      if (error) {
        this.logger.error(`Health check failed: ${error.message}`);
        return {
          status: 'unhealthy',
          details: error.message,
        };
      }

      this.logger.debug('✅ Supabase health check passed');
      return {
        status: 'healthy',
      };
    } catch (error) {
      this.logger.error('Health check error:', error);
      return {
        status: 'unhealthy',
        details: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }
}
