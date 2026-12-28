import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";

/** Empreinte d'un visiteur : SHA-256 du sel secret et de l'IP. L'IP n'est jamais enregistrée en clair. */
export function empreinteDe(ip: string, sel: string): string {
  return createHash("sha256").update(`${sel}:${ip}`).digest("hex");
}

/** Adresse IP du visiteur, donnée par l'hébergeur (fiable sur Vercel). */
export async function ipDuVisiteur(): Promise<string> {
  const entetes = await headers();
  return entetes.get("x-forwarded-for")?.split(",")[0]?.trim() || entetes.get("x-real-ip")?.trim() || "inconnue";
}
