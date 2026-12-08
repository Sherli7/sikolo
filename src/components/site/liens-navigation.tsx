"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { PAGES_PUBLIQUES } from "@/lib/navigation";

type Props = {
  className?: string;
  lienClassName?: string;
  onNavigate?: () => void;
};

export function LiensNavigation({ className, lienClassName, onNavigate }: Props) {
  const t = useTranslations("navigation");
  const chemin = usePathname();
  return (
    <ul className={className}>
      {PAGES_PUBLIQUES.map(({ href, cle }) => {
        const actif = href === "/" ? chemin === "/" : chemin.startsWith(href);
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={actif ? "page" : undefined}
              onClick={onNavigate}
              className={cn(
                "rounded-md px-2 py-1 text-sm font-medium whitespace-nowrap text-texte hover:text-bleu-fonce hover:underline",
                actif && "text-bleu-fonce underline decoration-2",
                lienClassName,
              )}
            >
              {t(cle)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
