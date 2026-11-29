import { describe, expect, it } from "vitest";

import { articlePath, topicNumber, topicPath } from "./paths";
import { canEdit, parseLocalDateTime, toLocalDateTime, topicSchema } from "./rules";

const base = {
  categoryId: "11111111-2222-4333-8444-555555555555",
  kind: "discussion",
  title: "Um título válido",
};

describe("topicSchema", () => {
  it("accepts optional car fields and cleans them", () => {
    const r = topicSchema.parse({
      ...base,
      modelId: " xc60 ",
      year: "2019",
      engine: "",
      km: "92.000",
    });
    expect(r).toMatchObject({ modelId: "xc60", year: 2019, engine: null, km: 92000 });
  });

  it("requires the date of an event and a real title", () => {
    expect(topicSchema.safeParse({ ...base, kind: "event" }).success).toBe(false);
    expect(
      topicSchema.safeParse({ ...base, kind: "event", eventStartsAt: "2026-12-14T09:00" }).success,
    ).toBe(true);
    expect(topicSchema.safeParse({ ...base, title: "Oi" }).success).toBe(false);
    expect(topicSchema.safeParse({ ...base, year: "1800" }).success).toBe(false);
  });
});

describe("dates and permissions", () => {
  it("reads datetime-local as Brasília time and back", () => {
    const d = parseLocalDateTime("2026-12-14T09:00")!;
    expect(d.toISOString()).toBe("2026-12-14T12:00:00.000Z");
    expect(toLocalDateTime(d)).toBe("2026-12-14T09:00");
    expect(parseLocalDateTime("14/12/2026")).toBeNull();
  });

  it("lets the author and the team edit", () => {
    const member = { profileId: "a", handle: "a", role: "user" as const };
    expect(canEdit(member, "a")).toBe(true);
    expect(canEdit(member, "b")).toBe(false);
    expect(canEdit(member, null)).toBe(false);
    expect(canEdit({ ...member, role: "moderator" }, "b")).toBe(true);
  });
});

describe("paths", () => {
  it("builds and reads topic addresses by number", () => {
    expect(topicPath({ slug: "barulho-no-erad", number: 1042 })).toBe(
      "/forum/t/barulho-no-erad-1042",
    );
    expect(topicPath({ slug: "", number: 7 })).toBe("/forum/t/7");
    expect(topicNumber("barulho-no-erad-1042")).toBe(1042);
    expect(topicNumber("1042")).toBe(1042);
    expect(topicNumber("sem-numero")).toBeNull();
    expect(topicNumber("%E0%A4%A")).toBeNull();
    expect(articlePath({ type: "guide", slug: "erad" })).toBe("/guias/erad");
  });
});
