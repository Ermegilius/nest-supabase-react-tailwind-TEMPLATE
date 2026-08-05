import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../supabase/supabase";
import { AuthContext } from "./AuthContext";

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Get current session (persisted by supabase client)
    supabase.auth
      .getSession()
      .then(({ data: { session }, error }) => {
        if (error) {
          console.error("Session retrieval error:", error.message);
          setError(error.message);
        }
        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Unexpected session error:", err);
        setError("Failed to retrieve session");
        setLoading(false);
      });

    // Subscribe to auth state changes (login/logout/refresh)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      setError(null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<void> => {
    try {
      setError(null);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/test-data`, // Redirect after sign-in
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
        },
      });
      if (error) {
        console.error("Sign in error:", error.message);
        setError(error.message);
        throw error;
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Sign in failed";
      setError(errorMessage);
      throw err;
    }
  }, []);

  const signOut = useCallback(async (): Promise<void> => {
    try {
      setError(null);
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error("Sign out error:", error.message);
        setError(error.message);
        throw error;
      }
      setSession(null);
      setUser(null);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Sign out failed";
      setError(errorMessage);
      throw err;
    }
  }, []);

  // Memoised so consumers re-render on real auth changes, not on every provider render.
  // Both callbacks are useCallback'd for the same reason — an unstable function reference
  // in here would defeat the useMemo below on every single render.
  const value = useMemo(
    () => ({ session, user, loading, error, signInWithGoogle, signOut }),
    [session, user, loading, error, signInWithGoogle, signOut],
  );

  // NOTE: never gate this on `loading` with an early `return <Spinner/>` before the Provider.
  // Unmounting the Provider while children are still mounted is what produces the
  // intermittent "useAuth must be used within AuthProvider" crash. Render loading states
  // inside the tree, not instead of it.
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
