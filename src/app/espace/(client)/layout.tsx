import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { NavigationEspace } from "@/components/espace/navigation";
import { Button } from "@/components/ui/button";
import { LOCALE } from "@/i18n/request";
import { LIENS_CLIENT } from "@/lib/espace/navigation";
import { exigerClient } from "@/lib/espace/session";
import { seDeconnecter } from "../(connexion)/connexion/actions";

/** Gabarit de l'espace client (lecture seule). La lecture de la session se fait derrière Suspense. */
export default async function LayoutClient({ children }: { children: React.ReactNode }) {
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
        <GabaritClient>{children}</GabaritClient>
      </Suspense>
    </>
  );
}

async function GabaritClient({ children }: { children: React.ReactNode }) {
  const client = await exigerClient();
  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  const tc = await getTranslations({ locale: LOCALE, namespace: "client" });
  const marque = await getTranslations({ locale: LOCALE, namespace: "marque" });
  return (
    <>
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/espace/client" className="flex items-center gap-3">
            <Image src="/logo.png" alt="" width={36} height={36} className="size-9" />
            <span className="font-titre text-lg font-semibold tracking-widest text-bleu-fonce">{marque("nomCourt")}</span>
            <span className="text-sm">{tc("titre")}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm">
              <span className="font-semibold">{client.institution}</span>
              <span className="mx-2" aria-hidden="true">
                |
              </span>
              {t("navigation.connecteEnTantQue", { nom: client.nom })}
            </span>
            <form action={seDeconnecter}>
              <Button type="submit" variant="outline" size="sm">
                {t("navigation.deconnexion")}
              </Button>
            </form>
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-2 pb-2">
          <NavigationEspace liens={LIENS_CLIENT} espace="client.navigation" />
        </div>
      </header>
      <main id="contenu" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none">
        {children}
      </main>
    </>
  );
}
