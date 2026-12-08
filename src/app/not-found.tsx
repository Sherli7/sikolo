import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";

export default async function PageIntrouvable() {
  const t = await getTranslations({ locale: LOCALE, namespace: "erreur404" });
  const marque = await getTranslations({ locale: LOCALE, namespace: "marque" });
  return (
    <main id="contenu" className="mx-auto flex max-w-3xl flex-1 flex-col justify-center px-4 py-24">
      <p className="font-titre text-lg text-beige-fonce">{marque("nom")}</p>
      <h1 className="mt-4 text-4xl font-semibold text-bleu">{t("titre")}</h1>
      <p className="mt-4 text-lg">{t("texte")}</p>
      <p className="mt-8">
        <Link href="/" className="font-semibold text-bleu-fonce underline">
          {t("retour")}
        </Link>
      </p>
    </main>
  );
}
