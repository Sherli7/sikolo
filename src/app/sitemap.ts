import type { MetadataRoute } from "next";
import { PAGES_HORS_MENU, PAGES_PUBLIQUES } from "@/lib/navigation";
import { urlDuSite } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = urlDuSite();
  return [...PAGES_PUBLIQUES, ...PAGES_HORS_MENU].map(({ href }) => ({
    url: href === "/" ? base : `${base}${href}`,
    changeFrequency: "monthly",
    priority: href === "/" ? 1 : 0.8,
  }));
}
