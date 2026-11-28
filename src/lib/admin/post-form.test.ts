import { describe, expect, it } from "vitest";

import { nextStatus, postFormSchema } from "./post-form";

const base = {
  action: "save",
  type: "feature",
  title: "XC60 T8 usado: o que observar",
  slug: "",
  dek: "",
  body: JSON.stringify({
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text: "Oi" }] }],
  }),
  categoryId: "",
  tagIds: [],
  modelIds: ["xc60"],
  featuredMediaId: "",
  socialMediaId: "",
  seoTitle: "",
  seoDescription: "",
  credit: "",
  sourceName: "",
  sourceUrl: "",
  isPressRelease: false,
  featured: false,
  appliesModels: "",
  appliesYears: "",
  appliesEngines: "",
  reviewedAt: "",
  scheduledFor: "",
};

describe("post form", () => {
  it("derives the slug from the title and parses the body", () => {
    const r = postFormSchema.parse(base);
    expect(r.slug).toBe("xc60-t8-usado-o-que-observar");
    expect(r.body.content).toHaveLength(1);
    expect(r.dek).toBeNull();
  });

  it("requires a future date to schedule", () => {
    expect(
      postFormSchema.safeParse({ ...base, action: "schedule", scheduledFor: "" }).success,
    ).toBe(false);
    expect(
      postFormSchema.safeParse({ ...base, action: "schedule", scheduledFor: "2020-01-01T09:00" })
        .success,
    ).toBe(false);
    const ok = postFormSchema.parse({
      ...base,
      action: "schedule",
      scheduledFor: "2099-01-01T09:00",
    });
    expect(ok.scheduledFor?.toISOString()).toBe("2099-01-01T12:00:00.000Z");
  });

  it("rejects broken editor JSON and non-http sources", () => {
    expect(postFormSchema.safeParse({ ...base, body: "{nope" }).success).toBe(false);
    expect(postFormSchema.safeParse({ ...base, sourceUrl: "javascript:alert(1)" }).success).toBe(
      false,
    );
  });

  it("keeps guide fields only on guides", () => {
    const guide = postFormSchema.parse({
      ...base,
      type: "guide",
      appliesModels: "XC60 T8",
      reviewedAt: "2026-11-27",
    });
    expect(guide.appliesTo).toEqual({ models: "XC60 T8", years: "", engines: "" });
    const feature = postFormSchema.parse({
      ...base,
      appliesModels: "XC60 T8",
      reviewedAt: "2026-11-27",
    });
    expect(feature.appliesTo).toBeNull();
    expect(feature.reviewedAt).toBeNull();
  });

  it("maps buttons to statuses", () => {
    expect(nextStatus("save", "scheduled")).toBe("scheduled");
    expect(nextStatus("publish", "draft")).toBe("published");
    expect(nextStatus("unpublish", "published")).toBe("draft");
  });
});
