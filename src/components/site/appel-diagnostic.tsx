import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { LOCALE } from "@/i18n/request";
import type { SlugPole } from "@/lib/types-publics";

type Props = { pole?: SlugPole; libelle?: string; variante?: "default" | "outline" | "inverse" };

export async function AppelDiagnostic({ pole, libelle, variante = "default" }: Props) {
  const t = await getTranslations({ locale: LOCALE, namespace: "navigation" });
  const href = pole ? `/contact?pole=${pole}` : "/contact";
  return (
    <Button
      asChild
      size="lg"
      variant={variante === "inverse" ? "default" : variante}
      className={
        variante === "inverse"
          ? "h-11 bg-white px-5 text-base text-bleu-fonce hover:bg-creme"
          : "h-11 px-5 text-base"
      }
    >
      <Link href={href}>{libelle ?? t("demanderDiagnostic")}</Link>
    </Button>
  );
}
