import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";

export const TAILLE_PAGE = 50;

/** Lit le numéro de page d'un paramètre d'URL (1 par défaut). */
export function numeroDePage(valeur: string | string[] | undefined): number {
  const n = Number.parseInt(
    Array.isArray(valeur) ? (valeur[0] ?? "") : (valeur ?? ""),
    10,
  );
  return Number.isFinite(n) && n > 0 ? n : 1;
}

/** Liens précédente / suivante ; conserve les autres paramètres de l'adresse. */
export async function Pagination({
  page,
  total,
  chemin,
  parametres,
}: {
  page: number;
  total: number;
  chemin: string;
  parametres: Record<string, string>;
}) {
  const pages = Math.max(1, Math.ceil(total / TAILLE_PAGE));
  if (pages <= 1) return null;
  const t = await getTranslations({
    locale: LOCALE,
    namespace: "espace.pagination",
  });
  const lien = (p: number) =>
    `${chemin}?${new URLSearchParams({ ...parametres, page: String(p) }).toString()}`;
  return (
    <nav
      aria-label={t("libelle")}
      className="mt-6 flex flex-wrap items-center gap-4"
    >
      {page > 1 && (
        <Link
          href={lien(page - 1)}
          className="font-semibold text-bleu-fonce underline"
        >
          {t("precedente")}
        </Link>
      )}
      <span>{t("position", { page, total: pages })}</span>
      {page < pages && (
        <Link
          href={lien(page + 1)}
          className="font-semibold text-bleu-fonce underline"
        >
          {t("suivante")}
        </Link>
      )}
    </nav>
  );
}
