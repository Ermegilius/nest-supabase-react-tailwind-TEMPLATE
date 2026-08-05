import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SupabaseAuthGuard } from './supabase-auth.guard';
import { SupabaseService } from '../../modules/supabase/supabase.service';

/**
 * The guard is the whole authorization surface of this template: every route that is not
 * explicitly `@Public()` depends on it. A regression here is invisible until it is an
 * incident, which is why these are the first specs in the project.
 */
describe('SupabaseAuthGuard', () => {
  let guard: SupabaseAuthGuard;
  let reflector: { getAllAndOverride: jest.Mock };
  let getUser: jest.Mock;
  let request: { headers: Record<string, string>; method: string; url: string };

  const contextFor = () =>
    ({
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => undefined,
      getClass: () => undefined,
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    request = { headers: {}, method: 'GET', url: '/api/test-data' };
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) };
    getUser = jest.fn();

    const supabaseService = {
      getAdminClient: () => ({ auth: { getUser } }),
    } as unknown as SupabaseService;

    guard = new SupabaseAuthGuard(
      reflector as unknown as Reflector,
      supabaseService,
    );
  });

  it('lets a @Public() route through without touching Supabase', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);

    await expect(guard.canActivate(contextFor())).resolves.toBe(true);
    expect(getUser).not.toHaveBeenCalled();
  });

  it('rejects a request with no Authorization header', async () => {
    await expect(guard.canActivate(contextFor())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(getUser).not.toHaveBeenCalled();
  });

  // A non-Bearer scheme must not be forwarded to Supabase as if it were a token.
  it.each([['Basic dXNlcjpwYXNz'], ['Bearer'], ['token-without-scheme']])(
    'rejects a malformed Authorization header: %s',
    async (header) => {
      request.headers.authorization = header;

      await expect(guard.canActivate(contextFor())).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(getUser).not.toHaveBeenCalled();
    },
  );

  it('rejects a token Supabase does not accept', async () => {
    request.headers.authorization = 'Bearer expired-token';
    getUser.mockResolvedValue({
      data: { user: null },
      error: { message: 'JWT expired' },
    });

    await expect(guard.canActivate(contextFor())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('accepts a verified token and attaches the caller', async () => {
    request.headers.authorization = 'Bearer good-token';
    getUser.mockResolvedValue({
      data: {
        user: {
          id: 'user-uuid',
          email: 'a@example.com',
          role: 'authenticated',
        },
      },
      error: null,
    });

    await expect(guard.canActivate(contextFor())).resolves.toBe(true);

    // The access token is carried through so handlers can build an RLS-scoped client.
    expect((request as { user?: unknown }).user).toEqual({
      id: 'user-uuid',
      email: 'a@example.com',
      role: 'authenticated',
      accessToken: 'good-token',
    });
  });

  it('verifies the token rather than trusting its contents', async () => {
    request.headers.authorization = 'Bearer some-token';
    getUser.mockResolvedValue({
      data: { user: { id: 'from-supabase' } },
      error: null,
    });

    await guard.canActivate(contextFor());

    // Identity comes from Supabase's answer, never from decoding the token locally.
    expect(getUser).toHaveBeenCalledWith('some-token');
  });
});
