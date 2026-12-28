/**
 * En-têtes de sécurité envoyés avec toutes les pages. Les pages publiques sont générées à l'avance : pas de jeton
 * par requête possible, d'où 'unsafe-inline' pour les scripts que Next.js écrit dans la page.
 */
export function entetesSecurite({ urlSupabase, developpement }: { urlSupabase: string | undefined; developpement: boolean }) {
  // Captures d'audit : liens signés du stockage Supabase.
  const stockage = urlSupabase && URL.canParse(urlSupabase) ? ` ${new URL(urlSupabase).origin}` : "";
  const politique = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${developpement ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${stockage}`,
    "font-src 'self' data:",
    `connect-src 'self'${developpement ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  return [
    { key: "Content-Security-Policy", value: `${politique.join("; ")};` },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
    ...(developpement ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]),
  ];
}
