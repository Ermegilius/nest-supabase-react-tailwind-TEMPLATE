/** The verified caller. Populated by SupabaseAuthGuard from the Supabase access token. */
export interface AuthenticatedUser {
  /** Supabase user id (the JWT `sub` claim). Use this as the ownership key. */
  id: string;
  email?: string;
  role?: string;
  /** The raw access token, so a handler can build an RLS-scoped client for this caller. */
  accessToken: string;
}

// Makes `request.user` typed everywhere instead of `any`, which is what makes an accidental
// `request.body.userId` stand out as obviously wrong.
declare module 'express' {
  interface Request {
    user?: AuthenticatedUser;
  }
}
