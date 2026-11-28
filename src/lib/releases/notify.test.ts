import { describe, expect, it } from "vitest";

import { draftsEmail } from "./notify";

describe("draftsEmail", () => {
  const draft = { releaseId: "r1", title: "Título em português", originalTitle: "English title" };

  it("names the release and links to its review page", () => {
    const { subject, text } = draftsEmail([draft], "https://staging.example");
    expect(subject).toBe("Press release para revisar: Título em português");
    expect(text).toContain("https://staging.example/admin/releases/r1");
    expect(text).toContain("não foi publicado");
  });

  it("counts several drafts in the subject", () => {
    expect(draftsEmail([draft, { ...draft, releaseId: "r2" }], "https://x").subject).toBe(
      "2 press releases para revisar",
    );
  });
});
