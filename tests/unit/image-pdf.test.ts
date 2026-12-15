import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { preparerImagePdf } from "@/lib/audit/pdf/image-pdf";

describe("preparerImagePdf", () => {
  it("réduit et recompresse une grande capture (bruit, 3000 × 2000) sous 1,5 Mo, 1200 px de large au plus, en JPEG", async () => {
    const largeur = 3000;
    const hauteur = 2000;
    const bruit = randomBytes(largeur * hauteur * 3);
    const png = await sharp(bruit, { raw: { width: largeur, height: hauteur, channels: 3 } }).png().toBuffer();
    expect(png.length).toBeGreaterThan(10_000_000);
    const image = await preparerImagePdf(png);
    expect(image.format).toBe("jpg");
    expect(image.data.length).toBeLessThan(1_500_000);
    const meta = await sharp(image.data).metadata();
    expect(meta.width).toBeLessThanOrEqual(1200);
    expect(meta.height).toBeLessThanOrEqual(1600);
  });

  it("n'agrandit pas une petite image", async () => {
    const png = await sharp({ create: { width: 40, height: 30, channels: 3, background: "#5b7db8" } }).png().toBuffer();
    expect((await sharp((await preparerImagePdf(png)).data).metadata()).width).toBe(40);
  });
});
