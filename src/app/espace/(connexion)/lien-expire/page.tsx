import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";

export default async function PageLienExpire() {
  const t = await getTranslations({ locale: LOCALE, namespace: "espace.lienExpire" });
  return (
    <>
      <h1 className="font-titre text-3xl font-semibold">{t("titre")}</h1>
      <p className="mt-4 max-w-[60ch] leading-relaxed">{t("texte")}</p>
      <ul className="mt-8 flex flex-wrap gap-6">
        <li>
          <Link href="/espace/mot-de-passe-oublie" className="text-bleu-fonce underline underline-offset-4">
            {t("oubli")}
          </Link>
        </li>
        <li>
          <Link href="/espace/connexion" className="text-bleu-fonce underline underline-offset-4">
            {t("connexion")}
          </Link>
        </li>
      </ul>
    </>
  );
}
