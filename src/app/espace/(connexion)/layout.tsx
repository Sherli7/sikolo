import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";

/** Gabarit des pages accessibles sans session (connexion, mot de passe). */
export default async function LayoutConnexion({ children }: { children: React.ReactNode }) {
  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  const marque = await getTranslations({ locale: LOCALE, namespace: "marque" });
  return (
    <>
      <a
        href="#contenu"
        className="sr-only z-50 rounded-md bg-bleu-fonce px-4 py-2 font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t("evitement")}
      </a>
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-3">
            <Image src="/logo.png" alt="" width={40} height={40} className="size-10" />
            <span className="font-titre text-lg font-semibold tracking-widest text-bleu-fonce">{marque("nomCourt")}</span>
          </Link>
        </div>
      </header>
      <main id="contenu" tabIndex={-1} className="mx-auto w-full max-w-xl flex-1 px-4 py-10 outline-none">
        {children}
      </main>
    </>
  );
}
