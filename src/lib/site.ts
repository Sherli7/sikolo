/** URL publique du site, sans barre finale (métadonnées, sitemap, robots). */
export function urlDuSite(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}
