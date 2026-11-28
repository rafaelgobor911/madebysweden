import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { MediaError, processImage, widthsFor } from "./process";

async function photo(width: number, height: number, withGps = false) {
  const img = sharp({
    create: { width, height, channels: 3, background: { r: 40, g: 90, b: 80 } },
  }).jpeg();
  return withGps
    ? img
        .withExifMerge({
          IFD0: { Copyright: "phone" },
          IFD3: { GPSLatitude: "23/1 33/1 0/1", GPSLatitudeRef: "S" },
        })
        .toBuffer()
    : img.toBuffer();
}

describe("processImage", () => {
  it("picks widths up to the original", () => {
    expect(widthsFor(2400)).toEqual([480, 960, 1600]);
    expect(widthsFor(1000)).toEqual([480, 960]);
    expect(widthsFor(400)).toEqual([400]);
  });

  it("makes AVIF and WebP variants without metadata", async () => {
    const input = await photo(2000, 1300, true);
    expect((await sharp(input).metadata()).exif).toBeDefined();
    const out = await processImage(input);
    expect(out.width).toBe(1600);
    expect(out.variants.map((v) => `${v.format}-${v.w}`)).toEqual([
      "webp-480",
      "avif-480",
      "webp-960",
      "avif-960",
      "webp-1600",
      "avif-1600",
    ]);
    for (const v of out.variants) {
      const meta = await sharp(v.data).metadata();
      expect(meta.exif).toBeUndefined();
      expect(meta.format).toBe(v.format === "webp" ? "webp" : "heif");
    }
  });

  it("refuses tiny images and non-images", async () => {
    await expect(processImage(await photo(200, 100))).rejects.toThrow(MediaError);
    await expect(processImage(Buffer.from("not an image"))).rejects.toThrow(MediaError);
  });
});
