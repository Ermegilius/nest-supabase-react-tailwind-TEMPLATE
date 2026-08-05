import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { SupabaseService } from '../../modules/supabase/supabase.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import type { AuthenticatedUser } from '../types/authenticated-user';

/**
 * Verifies the Supabase access token on every request and attaches the caller to
 * `request.user`.
 *
 * Registered globally in AppModule, so routes are authenticated by default; `@Public()`
 * opts a route out.
 */
@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  private readonly logger = new Logger(SupabaseAuthGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly supabaseService: SupabaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractBearerToken(request.headers.authorization);

    if (!token) {
      throw new UnauthorizedException({
        errorCode: 'AUTH_TOKEN_MISSING',
        message: 'Authentication required',
      });
    }

    // Verified against Supabase — never decoded locally. A locally decoded JWT proves only
    // that someone could produce base64, not that the signature is valid.
    const { data, error } = await this.supabaseService
      .getAdminClient()
      .auth.getUser(token);

    if (error || !data.user) {
      // Log the reason, return a generic message: "which part failed" is an oracle.
      this.logger.warn(
        `Token rejected for ${request.method} ${request.url}: ${error?.message ?? 'no user'}`,
      );
      throw new UnauthorizedException({
        errorCode: 'AUTH_TOKEN_INVALID',
        message: 'Invalid or expired session',
      });
    }

    const user: AuthenticatedUser = {
      id: data.user.id,
      email: data.user.email,
      role: data.user.role,
      accessToken: token,
    };
    request.user = user;

    return true;
  }

  private extractBearerToken(header: string | undefined): string | null {
    if (!header) return null;
    const [scheme, value] = header.split(' ');
    return scheme?.toLowerCase() === 'bearer' && value ? value : null;
  }
}
