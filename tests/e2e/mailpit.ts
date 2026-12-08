// Lecture des e-mails interceptés par Supabase en local (Mailpit). Jamais utilisé en ligne.
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

type ResumeMessage = { ID: string; Created: string };

function decoder(html: string): string {
  return html.replace(/&amp;/g, "&").replace(/&#x3D;/g, "=").replace(/&#61;/g, "=");
}

/** Attend le dernier e-mail adressé à `destinataire` et renvoie le lien qui mène à /espace/auth/confirmer. */
export async function dernierLien(destinataire: string, delaiMs = 20_000): Promise<string> {
  const fin = Date.now() + delaiMs;
  while (Date.now() < fin) {
    const r = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${destinataire}"`)}`);
    if (r.ok) {
      const { messages } = (await r.json()) as { messages: ResumeMessage[] };
      const dernier = [...messages].sort((a, b) => b.Created.localeCompare(a.Created))[0];
      if (dernier) {
        const m = (await (await fetch(`${MAILPIT}/api/v1/message/${dernier.ID}`)).json()) as { HTML: string };
        const lien = decoder(m.HTML).match(/href="([^"]*\/espace\/auth\/confirmer[^"]*)"/)?.[1];
        if (lien) return lien;
      }
    }
    await new Promise((ok) => setTimeout(ok, 500));
  }
  throw new Error(`Aucun e-mail avec un lien de confirmation pour ${destinataire}`);
}

/** Supprime les e-mails d'un destinataire (pour ne lire ensuite que le nouveau). */
export async function viderBoite(destinataire: string): Promise<void> {
  await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${destinataire}"`)}`, { method: "DELETE" });
}
