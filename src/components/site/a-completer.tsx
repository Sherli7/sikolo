import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";

/** Passage des pages légales qui attend une information de l'agence. */
export async function ACompleter({ children }: { children: React.ReactNode }) {
  const t = await getTranslations({ locale: LOCALE, namespace: "legal" });
  return (
    <span className="rounded bg-secondary px-1.5 py-0.5">
      <strong>[{t("aCompleter")} : </strong>
      {children}
      <strong>]</strong>
    </span>
  );
}
