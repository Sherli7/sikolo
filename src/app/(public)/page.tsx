import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";

// Provisoire : remplacée par la page d'accueil complète (tâche 5).
export default async function Accueil() {
  const t = await getTranslations({ locale: LOCALE, namespace: "marque" });
  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <h1 className="text-4xl font-semibold text-bleu">{t("slogan")}</h1>
      <p className="mt-4 font-titre text-xl italic">{t("signature")}</p>
    </section>
  );
}
