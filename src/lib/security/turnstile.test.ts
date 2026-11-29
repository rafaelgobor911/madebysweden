import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function load(keys: boolean) {
  vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", keys ? "site-key" : "");
  vi.stubEnv("TURNSTILE_SECRET_KEY", keys ? "secret-key" : "");
  return import("./turnstile");
}

describe("verifyTurnstile", () => {
  it("is off (passes) without keys", async () => {
    const { verifyTurnstile, turnstileEnabled } = await load(false);
    expect(turnstileEnabled()).toBe(false);
    expect(await verifyTurnstile(undefined, null, vi.fn())).toBe(true);
  });

  it("asks Cloudflare and refuses a missing, failed or unreachable check", async () => {
    const { verifyTurnstile } = await load(true);
    const ok = vi.fn(async () => Response.json({ success: true }));
    expect(await verifyTurnstile("token", "203.0.113.5", ok as unknown as typeof fetch)).toBe(true);
    const sent = (ok.mock.calls[0] as unknown as [string, { body: URLSearchParams }])[1].body;
    expect(sent.get("secret")).toBe("secret-key");
    expect(sent.get("remoteip")).toBe("203.0.113.5");

    expect(await verifyTurnstile("", null, ok as unknown as typeof fetch)).toBe(false);
    const fail = vi.fn(async () => Response.json({ success: false }));
    expect(await verifyTurnstile("token", null, fail as unknown as typeof fetch)).toBe(false);
    const down = vi.fn(async () => {
      throw new Error("offline");
    });
    expect(await verifyTurnstile("token", null, down as unknown as typeof fetch)).toBe(false);
  });
});
