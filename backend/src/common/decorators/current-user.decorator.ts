import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../types/authenticated-user';

/**
 * The verified caller, as attached by SupabaseAuthGuard.
 *
 * This is the ONLY sanctioned source of caller identity. Never derive it from a header, a
 * body field or a query parameter — those are client-controlled, and binding a resource to
 * one is an impersonation hole.
 */
export const CurrentUser = createParamDecorator(
  (data: keyof AuthenticatedUser | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<Request>();
    const user = request.user;
    return data ? user?.[data] : user;
  },
);
