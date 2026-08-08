import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AxiosRequestConfig, AxiosResponse } from "axios";

// Hoisted above the import of ./axios on purpose: the real module reads VITE_SUPABASE_* at
// import time and throws when they are unset, so a spec that imported it for real would fail
// before reaching a single assertion.
vi.mock("../supabase/supabase", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(),
      refreshSession: vi.fn(),
    },
  },
}));

import { api, clearCachedAuthToken, getAuthToken } from "./axios";
import { supabase } from "../supabase/supabase";

const getSession = vi.mocked(supabase.auth.getSession);
const refreshSession = vi.mocked(supabase.auth.refreshSession);

/** A structurally valid JWT whose payload carries the given `exp`. Never signed — nothing
 *  under test verifies the signature; that is the backend's job. */
function tokenWithExp(exp: number): string {
  return `header.${btoa(JSON.stringify({ exp }))}.signature`;
}

function sessionFor(token: string) {
  return { data: { session: { access_token: token } }, error: null };
}

const inAnHour = () => Math.floor(Date.now() / 1000) + 3600;

/** Minimal axios response — the response interceptor only reads `data`. */
function respond(config: AxiosRequestConfig, data: unknown): AxiosResponse {
  return {
    data,
    status: 200,
    statusText: "OK",
    headers: {},
    config,
  } as AxiosResponse;
}

/** An axios-shaped rejection: what the adapter throws for a failed request. */
function failWith(
  config: AxiosRequestConfig,
  status: number,
  data: unknown = {},
) {
  const error = new Error(`Request failed with status code ${status}`);
  return Object.assign(error, { config, response: { status, data } });
}

beforeEach(() => {
  clearCachedAuthToken();
  vi.mocked(getSession).mockReset();
  vi.mocked(refreshSession).mockReset();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getSession.mockResolvedValue(sessionFor(tokenWithExp(inAnHour())) as any);
});

describe("getAuthToken", () => {
  it("reads the session when nothing is cached", async () => {
    const token = tokenWithExp(inAnHour());
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    getSession.mockResolvedValue(sessionFor(token) as any);

    expect(await getAuthToken()).toBe(token);
    expect(refreshSession).not.toHaveBeenCalled();
  });

  it("serves a still-valid cached token without touching the network again", async () => {
    const token = tokenWithExp(inAnHour());
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    getSession.mockResolvedValue(sessionFor(token) as any);

    await getAuthToken();
    expect(await getAuthToken()).toBe(token);

    expect(getSession).toHaveBeenCalledTimes(1);
    expect(refreshSession).not.toHaveBeenCalled();
  });

  it("refreshes a token that expires inside the 60-second window", async () => {
    const nearlyExpired = tokenWithExp(Math.floor(Date.now() / 1000) + 30);
    const fresh = tokenWithExp(inAnHour());
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    getSession.mockResolvedValue(sessionFor(nearlyExpired) as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    refreshSession.mockResolvedValue(sessionFor(fresh) as any);

    await getAuthToken();
    expect(await getAuthToken()).toBe(fresh);
    expect(refreshSession).toHaveBeenCalledTimes(1);
  });

  it("treats a malformed cached token as expired instead of throwing", async () => {
    // The regression this guards: an unguarded JSON.parse(atob(...)) here made *every* API
    // call throw once a truncated token reached the cache, far from the cause.
    const fresh = tokenWithExp(inAnHour());
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    getSession.mockResolvedValue(sessionFor("not-a-jwt") as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    refreshSession.mockResolvedValue(sessionFor(fresh) as any);

    await expect(getAuthToken()).resolves.toBe("not-a-jwt");
    await expect(getAuthToken()).resolves.toBe(fresh);
    expect(refreshSession).toHaveBeenCalledTimes(1);
  });

  it("returns null when the refresh fails", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    getSession.mockResolvedValue(sessionFor("not-a-jwt") as any);
    refreshSession.mockResolvedValue({
      data: { session: null, user: null },
      error: new Error("refresh failed"),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);
    vi.spyOn(console, "error").mockImplementation(() => {});

    await getAuthToken();
    await expect(getAuthToken()).resolves.toBeNull();
  });
});

describe("api interceptors", () => {
  it("sends the token as a bearer header and never an x-user-id", async () => {
    const token = tokenWithExp(inAnHour());
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    getSession.mockResolvedValue(sessionFor(token) as any);

    const adapter = vi.fn((config: AxiosRequestConfig) =>
      Promise.resolve(respond(config, { ok: true })),
    );
    api.defaults.adapter = adapter;

    await api.get("/whatever");

    const sent = adapter.mock.calls[0][0].headers as Record<string, unknown>;
    expect(sent.Authorization).toBe(`Bearer ${token}`);
    expect(sent["x-user-id"]).toBeUndefined();
  });

  it("unwraps response.data so callers get the payload directly", async () => {
    api.defaults.adapter = (config) =>
      Promise.resolve(respond(config, { id: 1, name: "row" }));

    await expect(api.get("/whatever")).resolves.toEqual({ id: 1, name: "row" });
  });

  it("retries a 401 exactly once after a successful session refresh", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    refreshSession.mockResolvedValue(sessionFor(tokenWithExp(inAnHour())) as any);
    vi.spyOn(console, "error").mockImplementation(() => {});

    let calls = 0;
    api.defaults.adapter = (config) => {
      calls += 1;
      return calls === 1
        ? Promise.reject(failWith(config, 401))
        : Promise.resolve(respond(config, { retried: true }));
    };

    await expect(api.get("/whatever")).resolves.toEqual({ retried: true });
    expect(calls).toBe(2);
    expect(refreshSession).toHaveBeenCalledTimes(1);
  });

  it("does not retry a second time when the replay also 401s", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    refreshSession.mockResolvedValue(sessionFor(tokenWithExp(inAnHour())) as any);
    vi.spyOn(console, "error").mockImplementation(() => {});

    let calls = 0;
    api.defaults.adapter = (config) => {
      calls += 1;
      return Promise.reject(failWith(config, 401));
    };

    await expect(api.get("/whatever")).rejects.toThrow();
    expect(calls).toBe(2);
  });

  it("sends a dead session to the login page with a reason, not a silent logout", async () => {
    refreshSession.mockResolvedValue({
      data: { session: null, user: null },
      error: new Error("session expired"),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);
    vi.spyOn(console, "error").mockImplementation(() => {});

    const realLocation = window.location;
    const stub = { href: "" };
    Object.defineProperty(window, "location", {
      configurable: true,
      value: stub,
    });

    try {
      api.defaults.adapter = (config) =>
        Promise.reject(failWith(config, 401));

      await expect(api.get("/whatever")).rejects.toThrow();
      expect(stub.href).toBe("/login?reason=session-expired");
    } finally {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: realLocation,
      });
    }
  });

  it("logs the errorCode channel, not the message text, for a non-401 failure", async () => {
    // The contract the frontend branches on. Keying off `message` breaks on any rewording
    // or translation; `errorCode` is stable — see AllExceptionsFilter on the backend.
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});

    api.defaults.adapter = (config) =>
      Promise.reject(
        failWith(config, 403, {
          errorCode: "FORBIDDEN_RESOURCE",
          message: "Zugriff verweigert",
        }),
      );

    await expect(api.get("/whatever")).rejects.toThrow();

    const payload = logged.mock.calls.at(-1)?.[1] as Record<string, unknown>;
    expect(payload).toMatchObject({
      status: 403,
      errorCode: "FORBIDDEN_RESOURCE",
    });
    expect(refreshSession).not.toHaveBeenCalled();
  });
});
