import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { LOCALE } from "@/i18n/request";
import { LiensNavigation } from "./liens-navigation";
import { MenuMobile } from "./menu-mobile";

export async function EnTete() {
  const t = await getTranslations({ locale: LOCALE, namespace: "navigation" });
  const marque = await getTranslations({ locale: LOCALE, namespace: "marque" });
  return (
    <header className="border-b border-border bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-3" aria-label={`${marque("nom")} — ${t("accueil")}`}>
          <Image src="/logo.png" alt="" width={48} height={48} priority className="size-12" />
          <span className="flex flex-col leading-tight">
            <span className="font-titre text-xl font-semibold tracking-widest text-bleu-fonce">
              {marque("nomCourt")}
            </span>
            <span className="text-xs tracking-[0.2em] text-texte uppercase">{marque("descripteur")}</span>
          </span>
        </Link>
        <nav aria-label={t("principale")} className="hidden lg:block">
          <LiensNavigation className="flex items-center gap-1 lg:gap-3" />
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild size="lg" className="hidden xl:inline-flex">
            <Link href="/contact">{t("demanderDiagnostic")}</Link>
          </Button>
          <MenuMobile />
        </div>
      </div>
    </header>
  );
}
