import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { cisionImageUrl, extractRelease, type InboundEmail, matchSource, readEmail } from "./parse";

const FIXTURE = "fixtures/releases/2026-11-26-volvo-cars-hexagon-humanoids.eml";

const email = (over: Partial<InboundEmail> = {}): InboundEmail => ({
  messageId: "<1@test>",
  fromAddress: "mail@distribution.cision.com",
  fromName: "Volvo Cars Global",
  replyTo: null,
  subject: "Subject",
  date: new Date("2026-11-26T08:00:00Z"),
  html: null,
  text: null,
  ...over,
});

describe("readEmail + extractRelease (Cision e-mail)", async () => {
  const inbound = await readEmail(readFileSync(FIXTURE));
  const release = extractRelease(inbound)!;

  it("reads the headers", () => {
    expect(inbound.messageId).toBe("<SIlP0qtiRRetR224rmM_fw@geopod-ismtpd-3>");
    expect(inbound.fromAddress).toBe("mail@distribution.cision.com");
    expect(inbound.fromName).toBe("Volvo Cars Global");
    expect(inbound.date?.toISOString()).toBe("2026-11-26T08:01:12.000Z");
  });

  it("takes the title without invisible characters", () => {
    expect(release.title).toBe("Volvo Cars trains Hexagon Robotics’ humanoids for manufacturing");
  });

  it("splits the text into paragraphs and subheadings, without the boilerplate", () => {
    expect(release.blocks).toHaveLength(11);
    expect(release.blocks.filter((b) => b.kind === "heading").map((b) => b.text)).toEqual([
      "Why the human shape?",
      "Towards production in mid-2027",
    ]);
    expect(release.blocks[0]!.text).toMatch(/^Volvo Cars has brought AEON humanoid robots/);
    const all = release.blocks.map((b) => b.text).join(" ");
    expect(all).not.toMatch(/About Volvo Car Group|Media Relations|Read more on/);
  });

  it("keeps the public page and rebuilds the original image on mb.cision.com", () => {
    expect(release.originalUrl).toBe(
      "https://news.cision.com/volvo-cars-global/r/volvo-cars-trains-hexagon-robotics--humanoids-for-manufacturing,c4429415",
    );
    expect(release.images).toEqual([
      {
        url: "https://mb.cision.com/Public/23602/4429415/bcd42356b5e839e4_org.jpg",
        caption: "AEON training",
      },
    ]);
  });

  it("never keeps a tracking link", () => {
    expect(JSON.stringify(release)).not.toContain("publish.ne.cision.com");
  });
});

describe("cisionImageUrl", () => {
  it("maps every size of an image to its original file", () => {
    for (const size of ["800x800ar", "100x100ar", "org"]) {
      expect(
        cisionImageUrl(
          `https://publish.ne.cision.com/l/TOKEN/mb.cision.com/Public/1/2/abc_${size}.jpg`,
        ),
      ).toEqual({ key: "abc", url: "https://mb.cision.com/Public/1/2/abc_org.jpg" });
    }
  });

  it("ignores the logo and other hosts", () => {
    expect(cisionImageUrl("https://mb.cision.com/Public/23602/logo/x_org.png")).toBeNull();
    expect(cisionImageUrl("https://example.com/a.jpg")).toBeNull();
  });
});

describe("matchSource", () => {
  const sources = [
    { id: "a", fromPattern: "mail@distribution.cision.com", subjectContains: null, active: true },
    { id: "b", fromPattern: "@volvocars.com", subjectContains: "Press", active: true },
    { id: "c", fromPattern: "@off.example", subjectContains: null, active: false },
  ];

  it("matches the exact sender, a domain, or the reply-to of a forwarded e-mail", () => {
    expect(matchSource(email(), sources)?.id).toBe("a");
    expect(
      matchSource(email({ fromAddress: "x@volvocars.com", subject: "PRESS release" }), sources)?.id,
    ).toBe("b");
    expect(
      matchSource(
        email({ fromAddress: "rafa@example.com", replyTo: "mail@distribution.cision.com" }),
        sources,
      )?.id,
    ).toBe("a");
  });

  it("ignores unknown senders, a wrong subject and inactive sources", () => {
    expect(matchSource(email({ fromAddress: "spam@example.com" }), sources)).toBeNull();
    expect(
      matchSource(email({ fromAddress: "x@volvocars.com", subject: "Newsletter" }), sources),
    ).toBeNull();
    expect(matchSource(email({ fromAddress: "a@off.example" }), sources)).toBeNull();
    // A domain pattern never matches a look-alike domain.
    expect(
      matchSource(email({ fromAddress: "x@evilvolvocars.com", subject: "Press" }), sources),
    ).toBeNull();
  });
});

describe("extractRelease (plain text fallback)", () => {
  it("uses the subject without forward prefixes and the paragraphs", () => {
    const release = extractRelease(
      email({
        subject: "Fwd: Volvo EX30 news",
        text: "Volvo EX30 news\n\nFirst paragraph.\n\nSecond\nparagraph.\n\nContact:\nPress office",
      }),
    )!;
    expect(release.title).toBe("Volvo EX30 news");
    expect(release.blocks).toEqual([
      { kind: "paragraph", text: "First paragraph." },
      { kind: "paragraph", text: "Second paragraph." },
    ]);
    expect(release.originalUrl).toBeNull();
  });

  it("returns null when there is nothing to translate", () => {
    expect(extractRelease(email({ subject: "Hi", text: "" }))).toBeNull();
  });
});
