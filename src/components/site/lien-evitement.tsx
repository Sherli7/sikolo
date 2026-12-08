import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";

export async function LienEvitement() {
  const t = await getTranslations({ locale: LOCALE, namespace: "navigation" });
  return (
    <a
      href="#contenu"
      className="sr-only z-50 rounded-md bg-bleu-fonce px-4 py-2 font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
    >
      {t("evitement")}
    </a>
  );
}
