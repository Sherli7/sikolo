import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  return { title: t("titre"), robots: { index: false, follow: false } };
}

export default function LayoutEspace({ children }: LayoutProps<"/espace">) {
  return children;
}
