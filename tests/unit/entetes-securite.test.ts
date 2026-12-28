import { describe, expect, it } from "vitest";
import { entetesSecurite } from "@/lib/entetes-securite";

const lire = (options: Parameters<typeof entetesSecurite>[0]) => Object.fromEntries(entetesSecurite(options).map((e) => [e.key, e.value]));

describe("entetesSecurite", () => {
  it("interdit l'affichage dans un cadre et les sources étrangères", () => {
    const e = lire({ urlSupabase: "https://abc.supabase.co", developpement: false });
    expect(e["X-Frame-Options"]).toBe("DENY");
    expect(e["X-Content-Type-Options"]).toBe("nosniff");
    expect(e["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(e["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    expect(e["Content-Security-Policy"]).toContain("default-src 'self'");
    expect(e["Content-Security-Policy"]).not.toContain("unsafe-eval");
  });

  it("n'ouvre les images qu'au stockage du projet", () => {
    expect(lire({ urlSupabase: "https://abc.supabase.co/", developpement: false })["Content-Security-Policy"]).toContain("img-src 'self' data: blob: https://abc.supabase.co;");
    expect(lire({ urlSupabase: undefined, developpement: false })["Content-Security-Policy"]).toContain("img-src 'self' data: blob:;");
  });

  it("accepte la police de l'aperçu, servie en data:", () => {
    expect(lire({ urlSupabase: undefined, developpement: false })["Content-Security-Policy"]).toContain("font-src 'self' data:;");
  });

  it("en développement seulement, autorise ce dont l'outil a besoin", () => {
    const e = lire({ urlSupabase: undefined, developpement: true });
    expect(e["Content-Security-Policy"]).toContain("'unsafe-eval'");
    expect(e["Strict-Transport-Security"]).toBeUndefined();
  });
});
