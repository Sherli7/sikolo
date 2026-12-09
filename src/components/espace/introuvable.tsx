import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";

/**
 * Fiche introuvable ou hors du périmètre du membre (rien n'en est révélé). Rendue directement par les pages :
 * notFound() dupliquait le gabarit de l'espace (deux « main#contenu », dont un caché), ce qui cassait le lien d'évitement.
 */
export async function Introuvable() {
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
