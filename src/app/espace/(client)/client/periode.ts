import { formaterDate } from "@/lib/espace/format";

type Traduire = (cle: "periode" | "depuis", valeurs: Record<string, string>) => string;

/** « Du … au … », « Depuis le … », ou rien sans date de début. */
export function periode(t: Traduire, debut: string | null, fin: string | null): string | null {
  if (!debut) return null;
  return fin ? t("periode", { debut: formaterDate(debut), fin: formaterDate(fin) }) : t("depuis", { debut: formaterDate(debut) });
}
