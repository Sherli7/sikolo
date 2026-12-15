"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { lienActif, type LienNavigation } from "@/lib/espace/navigation";
import { cn } from "@/lib/utils";

/** Liens de l'espace ; la page courante est signalée (aria-current). */
export function NavigationEspace({
  liens,
  espace = "espace.navigation",
}: {
  liens: LienNavigation[];
  espace?: "espace.navigation" | "client.navigation";
}) {
  const t = useTranslations(espace);
  const chemin = usePathname();
  return (
    <nav aria-label={t("libelle")}>
      <ul className="flex flex-wrap gap-x-1 gap-y-1">
        {liens.map((lien) => {
          const { href, cle } = lien;
          const actif = lienActif(lien, chemin);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={actif ? "page" : undefined}
                className={cn(
                  "inline-block rounded-md px-2 py-1 text-sm font-medium text-texte hover:text-bleu-fonce hover:underline",
                  actif && "text-bleu-fonce underline decoration-2",
                )}
              >
                {t(cle)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
