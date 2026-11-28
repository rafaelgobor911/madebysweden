import { describe, expect, it } from "vitest";

import { formatDate, formatDateTime, formatDayMonth } from "./format";

describe("pt-BR dates in São Paulo time", () => {
  // 02:30 UTC on the 27th is still the 26th in São Paulo (UTC−3).
  const d = new Date("2026-11-27T02:30:00Z");
  it("formats dd/mm/aaaa", () => expect(formatDate(d)).toBe("26/11/2026"));
  it("formats dd/mm", () => expect(formatDayMonth(d)).toBe("26/11"));
  it("formats date and time", () => expect(formatDateTime(d)).toBe("26/11/2026, 23:30"));
});
