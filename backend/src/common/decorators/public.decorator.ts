import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Opt a route out of the global SupabaseAuthGuard.
 *
 * Authentication is on by default and opting out is explicit and greppable — the inverse
 * (open by default, protected when someone remembers) reliably ships unprotected routes.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
