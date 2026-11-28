import { describe, expect, it } from "vitest";

import { parseLocalDateTime, toLocalInput } from "./schedule";

describe("São Paulo time in the panel", () => {
  it("reads datetime-local values as UTC−3", () => {
    expect(parseLocalDateTime("2026-12-05T09:00")?.toISOString()).toBe("2026-12-05T12:00:00.000Z");
  });
  it("rejects anything else", () => {
    expect(parseLocalDateTime("05/12/2026 09:00")).toBeNull();
    expect(parseLocalDateTime("")).toBeNull();
  });
  it("round-trips", () => {
    expect(toLocalInput(parseLocalDateTime("2026-01-31T23:45")!)).toBe("2026-01-31T23:45");
  });
});
