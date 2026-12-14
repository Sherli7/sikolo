import { describe, expect, it } from "vitest";
import { normaliserAdresse } from "@/lib/diagnostic/adresse";
import { estIpInterdite } from "@/lib/diagnostic/ip";

describe("normaliserAdresse", () => {
  it("ajoute https, retire les espaces et met le nom en minuscules", () => {
    const r = normaliserAdresse("  Exemple.CM ");
    expect(r.ok && r.url.href).toBe("https://exemple.cm/");
  });

  it("accepte un nom accentué", () => {
    const r = normaliserAdresse("université.cm");
    expect(r.ok && r.url.hostname).toBe("xn--universit-j4a.cm");
  });

  it("garde http quand il est saisi", () => {
    const r = normaliserAdresse("http://exemple.cm");
    expect(r.ok && r.url.protocol).toBe("http:");
  });

  it.each([
    ["", "vide"],
    ["   ", "vide"],
    ["ftp://x.cm", "protocole"],
    ["https://x.cm:8080", "port"],
    ["https://a:b@x.cm", "identifiants"],
    ["pas une adresse", "invalide"],
    ["https://localhost", "invalide"],
  ])("refuse %j (%s)", (saisie, erreur) => {
    expect(normaliserAdresse(saisie)).toEqual({ ok: false, erreur });
  });

  it("n'accepte un port inhabituel que pour un hôte de test", () => {
    expect(normaliserAdresse("http://127.0.0.1:3201")).toEqual({ ok: false, erreur: "port" });
    const r = normaliserAdresse("http://127.0.0.1:3201", ["127.0.0.1:3201"]);
    expect(r.ok && r.url.host).toBe("127.0.0.1:3201");
  });
});

describe("estIpInterdite", () => {
  it.each([
    "127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0",
    "224.0.0.1", "::1", "fc00::1", "fe80::1", "::ffff:127.0.0.1", "ff02::1", "::",
  ])("refuse %s", (ip) => {
    expect(estIpInterdite(ip)).toBe(true);
  });

  it.each(["41.202.219.1", "2001:4860:4860::8888", "8.8.8.8"])("accepte %s", (ip) => {
    expect(estIpInterdite(ip)).toBe(false);
  });

  it("refuse ce qui n'est pas une IP", () => {
    expect(estIpInterdite("exemple.cm")).toBe(true);
  });
});
