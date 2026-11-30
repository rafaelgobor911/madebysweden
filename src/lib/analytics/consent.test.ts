import { describe, expect, it } from "vitest";

import { CONSENT_VERSION, consentSignals, parseConsent, serializeConsent } from "./consent";
import { isUntrackedPath } from "./gtag";

describe("cookie consent", () => {
  it("round-trips a choice and ignores other versions or broken values", () => {
    expect(parseConsent(serializeConsent({ analytics: true }))).toEqual({ analytics: true });
    expect(parseConsent(serializeConsent({ analytics: false }))).toEqual({ analytics: false });
    expect(parseConsent(JSON.stringify({ v: "0:old", analytics: true }))).toBeNull();
    expect(parseConsent(JSON.stringify({ v: CONSENT_VERSION, analytics: "yes" }))).toBeNull();
    expect(parseConsent("{broken")).toBeNull();
    expect(parseConsent(null)).toBeNull();
  });

  it("denies everything before a choice and never grants advertising", () => {
    expect(consentSignals(null)).toEqual({
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    expect(consentSignals({ analytics: true })).toMatchObject({
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
    });
  });

  it("never loads the tag on the panel or on the confirmation link", () => {
    expect(isUntrackedPath("/admin/posts")).toBe(true);
    expect(isUntrackedPath("/conta/confirmar")).toBe(true);
    expect(isUntrackedPath("/forum")).toBe(false);
    expect(isUntrackedPath(null)).toBe(false);
  });
});
