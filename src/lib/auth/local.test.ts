import { describe, expect, it } from "vitest";

import { checkPassword, createLocalSession, hashPassword, readLocalSession } from "./local";

describe("local auth stand-in", () => {
  it("hashes passwords with a salt and checks them", async () => {
    const a = await hashPassword("senha-boa-123");
    const b = await hashPassword("senha-boa-123");
    expect(a).not.toBe(b);
    expect(await checkPassword("senha-boa-123", a)).toBe(true);
    expect(await checkPassword("outra", a)).toBe(false);
    expect(await checkPassword("x", "malformed")).toBe(false);
  });

  it("signs the session cookie and rejects tampering and expiry", () => {
    const key = "k".repeat(40);
    const now = Date.UTC(2026, 10, 29);
    const cookie = createLocalSession(key, "user-1", now);
    expect(readLocalSession(key, cookie, now)).toBe("user-1");
    expect(readLocalSession("other-key-".repeat(4), cookie, now)).toBeNull();
    expect(readLocalSession(key, `${cookie}x`, now)).toBeNull();
    expect(readLocalSession(key, cookie, now + 31 * 86_400_000)).toBeNull();
  });
});
