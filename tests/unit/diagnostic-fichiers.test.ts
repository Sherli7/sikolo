import { describe, expect, it } from "vitest";
import { enDataUrl, typeImage, typePolice } from "@/lib/diagnostic/fichiers";

describe("types de fichiers", () => {
  it("reconnaît les images sur les octets, pas sur l'extension", () => {
    expect(typeImage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("image/png");
    expect(typeImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(typeImage(Buffer.from("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
    expect(typeImage(Buffer.from('\uFEFF<?xml version="1.0"?>\n<!-- logo --><svg xmlns="http://www.w3.org/2000/svg"/>'))).toBe("image/svg+xml");
    expect(typeImage(Buffer.from("<!doctype html><h1>Introuvable</h1>"))).toBeNull();
    expect(typeImage(Buffer.from([0x89, 0x50]))).toBeNull();
  });

  it("reconnaît les polices sur les octets", () => {
    expect(typePolice(Buffer.from("wOF2xxxx"))).toBe("font/woff2");
    expect(typePolice(Buffer.from("wOFFxxxx"))).toBe("font/woff");
    expect(typePolice(Buffer.from([0, 1, 0, 0, 9]))).toBe("font/ttf");
    expect(typePolice(Buffer.from("OTTOxxxx"))).toBe("font/otf");
    expect(typePolice(Buffer.from("<html>"))).toBeNull();
  });

  it("écrit une adresse data: en base64", () => {
    expect(enDataUrl(Buffer.from("ab"), "font/woff2")).toBe("data:font/woff2;base64,YWI=");
  });
});
