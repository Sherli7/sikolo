import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";

/** Page introuvable de l'espace : aussi affichée pour une fiche hors du périmètre du membre (rien n'en est révélé). */
export default async function IntrouvableEspace() {
  const t = await getTranslations({ locale: LOCALE, namespace: "espace.introuvable" });
  return (
    <>
      <h1 className="font-titre text-3xl font-semibold">{t("titre")}</h1>
      <p className="mt-3">{t("texte")}</p>
      <p className="mt-6">
        <Link href="/espace" className="font-semibold text-bleu-fonce underline">
          {t("retour")}
        </Link>
      </p>
    </>
  );
}
