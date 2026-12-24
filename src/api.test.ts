import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, setToken, setStoredEmail, TOKEN_KEY, EMAIL_KEY } from "./api";

function mockFetch(status: number, body: unknown) {
  return vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

const originalFetch = globalThis.fetch;

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  globalThis.fetch = originalFetch;
  localStorage.clear();
});

describe("api client", () => {
  it("attaches the bearer token to authenticated requests", async () => {
    setToken("token-123");
    setStoredEmail("alice@example.com");
    const fetchMock = mockFetch(200, []);
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await api.listDocuments();

    const [url, init] = (fetchMock as unknown as Mock).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/documents");
    expect((init.headers as Record<string, string>)["Authorization"]).toBe(
      "Bearer token-123",
    );
    expect(localStorage.getItem(TOKEN_KEY)).toBe("token-123");
    expect(localStorage.getItem(EMAIL_KEY)).toBe("alice@example.com");
  });

  it("sends JSON bodies for POST requests", async () => {
    const fetchMock = mockFetch(200, { access_token: "t" });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await api.login("alice@example.com", "demo1234");

    const [url, init] = (fetchMock as unknown as Mock).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/auth/login");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe(
      "application/json",
    );
    expect(JSON.parse(init.body as string)).toEqual({
      email: "alice@example.com",
      password: "demo1234",
    });
  });

  it("clears the token and redirects to login on 401", async () => {
    setToken("expired-token");
    const fetchMock = mockFetch(401, { detail: "Invalid or expired token" });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(api.listDocuments()).rejects.toThrow("Session expired");

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(window.location.assign).toHaveBeenCalledWith("/login");
  });

  it("does not redirect for failed login attempts", async () => {
    const fetchMock = mockFetch(401, { detail: "Invalid email or password" });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(
      api.login("alice@example.com", "wrong"),
    ).rejects.toThrow("Invalid email or password");
    expect(window.location.assign).not.toHaveBeenCalled();
  });
});

type Mock = { mock: { calls: unknown[][] } };
