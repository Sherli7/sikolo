import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { NavigationEspace } from "@/components/espace/navigation";
import { Button } from "@/components/ui/button";
import { LOCALE } from "@/i18n/request";
import { liensPour } from "@/lib/espace/navigation";
import { exigerMembre } from "@/lib/espace/session";
import { seDeconnecter } from "../(connexion)/connexion/actions";

/** Gabarit des pages réservées à l'équipe. La lecture de la session se fait derrière Suspense. */
export default async function LayoutMembre({ children }: { children: React.ReactNode }) {
  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  return (
    <>
      <a
        href="#contenu"
        className="sr-only z-50 rounded-md bg-bleu-fonce px-4 py-2 font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t("evitement")}
      </a>
      <Suspense fallback={<p className="p-6">{t("chargement")}</p>}>
        <GabaritMembre>{children}</GabaritMembre>
      </Suspense>
    </>
  );
}

async function GabaritMembre({ children }: { children: React.ReactNode }) {
  const membre = await exigerMembre();
  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  const marque = await getTranslations({ locale: LOCALE, namespace: "marque" });
  return (
    <>
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/espace" className="flex items-center gap-3">
            <Image src="/logo.png" alt="" width={36} height={36} className="size-9" />
            <span className="font-titre text-lg font-semibold tracking-widest text-bleu-fonce">{marque("nomCourt")}</span>
            <span className="text-sm">{t("titre")}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm">{t("navigation.connecteEnTantQue", { nom: membre.nom })}</span>
            <form action={seDeconnecter}>
              <Button type="submit" variant="outline" size="sm">
                {t("navigation.deconnexion")}
              </Button>
            </form>
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-2 pb-2">
          <NavigationEspace liens={liensPour(membre.role)} />
        </div>
      </header>
      <main id="contenu" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none">
        {children}
      </main>
    </>
  );
}
