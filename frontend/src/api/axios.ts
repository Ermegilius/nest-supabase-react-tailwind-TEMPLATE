import axios from "axios";
import { supabase } from "../supabase/supabase";

// Cache token to avoid unnecessary async calls
let cachedToken: string | null = null;

/**
 * Get auth token with caching and auto-refresh
 */
/**
 * Reads the `exp` claim without throwing.
 *
 * This decode is a local optimisation only — it decides whether to refresh early, and never
 * grants anything; the backend verifies the signature. Returning null on a malformed token
 * makes the caller treat it as expired, which is the safe direction. Previously this was an
 * unguarded `JSON.parse(atob(...))` inside the request interceptor, so one truncated cached
 * token made *every* API call throw, far from the cause.
 */
function readExpiry(token: string): number | null {
  try {
    const [, payloadBase64] = token.split(".");
    if (!payloadBase64) return null;
    const payload: unknown = JSON.parse(atob(payloadBase64));
    const exp = (payload as { exp?: unknown })?.exp;
    return typeof exp === "number" ? exp : null;
  } catch {
    return null;
  }
}

export async function getAuthToken(): Promise<string | null> {
  if (cachedToken) {
    const exp = readExpiry(cachedToken);
    const now = Math.floor(Date.now() / 1000);

    // Refresh if the token expires within 60 seconds — or if it could not be read at all.
    if (exp === null || exp <= now + 60) {
      const { data, error } = await supabase.auth.refreshSession();
      if (error) {
        console.error("Failed to refresh session:", error);
        cachedToken = null;
        return null;
      }
      cachedToken = data.session?.access_token || null;
    }
  }

  if (!cachedToken) {
    const { data } = await supabase.auth.getSession();
    cachedToken = data.session?.access_token || null;
  }

  return cachedToken;
}

export function clearCachedAuthToken(): void {
  cachedToken = null;
}

// Create axios instance
const apiUrl = import.meta.env.VITE_API_URL as string;
const baseURL = apiUrl || "http://localhost:3000/api";

export const api = axios.create({
  baseURL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 10000, // 10 second timeout
});

// Request interceptor - add auth token
api.interceptors.request.use(
  async (config) => {
    // The token is the ONLY identity the backend accepts. Do not add an `x-user-id` header
    // (or any other client-supplied identifier) back: whatever reads it would be trusting a
    // value any HTTP client can set, which is an impersonation hole the moment a handler
    // uses it for ownership. The backend derives the caller from the verified token.
    const token = await getAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => {
    console.error("Request error:", error);
    return Promise.reject(
      error instanceof Error ? error : new Error(String(error)),
    );
  },
);

// Response interceptor - handle errors and return data
api.interceptors.response.use(
  (response) => {
    // Return response.data directly for cleaner API calls
    return response.data;
  },
  async (error) => {
    const originalRequest = error.config;

    // Branch on the backend's stable `errorCode`, never on `message`. Message text is
    // human-facing and changes with any rewording or translation; errorCode is a contract.
    // See AllExceptionsFilter on the backend for the codes it emits.
    const errorCode: string | undefined = error.response?.data?.errorCode;

    // Handle 401 Unauthorized - refresh token and retry once
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const { error: refreshError } = await supabase.auth.refreshSession();
        if (!refreshError) {
          // Clear cached token and retry
          clearCachedAuthToken();
          return api(originalRequest);
        }
        // Refresh returned cleanly but did not renew the session: it is genuinely over.
        // Send a reason so the login page can say so — a silent logout reads as a bug.
        clearCachedAuthToken();
        window.location.href = "/login?reason=session-expired";
      } catch (refreshError) {
        console.error("Session refresh failed:", refreshError);
        clearCachedAuthToken();
        window.location.href = "/login?reason=session-expired";
      }
    }

    // Log error details. Never log the token itself.
    console.error("API Error:", {
      status: error.response?.status,
      errorCode,
      message: error.response?.data?.message || error.message,
      url: error.config?.url,
    });

    return Promise.reject(
      error instanceof Error ? error : new Error(String(error)),
    );
  },
);
