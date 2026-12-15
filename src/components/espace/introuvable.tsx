import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";

/**
 * Fiche introuvable ou hors du périmètre du membre (rien n'en est révélé). Rendue directement par les pages :
 * notFound() dupliquait le gabarit de l'espace (deux « main#contenu », dont un caché), ce qui cassait le lien d'évitement.
 */
/** `retour` : lien de retour (par défaut le tableau de bord de l'équipe). */
export async function Introuvable({
  retour,
}: { retour?: { href: string; libelle: string } } = {}) {
  const t = await getTranslations({
    locale: LOCALE,
    namespace: "espace.introuvable",
  });
  return (
    <>
      <h1 className="font-titre text-3xl font-semibold">{t("titre")}</h1>
      <p className="mt-3">{t("texte")}</p>
      <p className="mt-6">
        <Link
          href={retour?.href ?? "/espace"}
          className="font-semibold text-bleu-fonce underline"
        >
          {retour?.libelle ?? t("retour")}
        </Link>
      </p>
    </>
  );
}
