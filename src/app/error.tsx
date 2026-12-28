"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/** Panne inattendue d'une page : message en français, sans détail technique. */
export default function PageErreur({ retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("erreurPage");
  const marque = useTranslations("marque");
  const titre = useRef<HTMLHeadingElement>(null);
  useEffect(() => titre.current?.focus(), []);
  return (
    <main id="contenu" className="mx-auto flex max-w-3xl flex-1 flex-col justify-center px-4 py-24">
      <p className="font-titre text-lg text-beige-fonce">{marque("nom")}</p>
      <h1 ref={titre} tabIndex={-1} className="mt-4 text-4xl font-semibold text-bleu outline-none">
        {t("titre")}
      </h1>
      <p className="mt-4 text-lg">{t("texte")}</p>
      <div className="mt-8 flex flex-wrap items-center gap-6">
        <Button type="button" size="lg" onClick={() => retry()} className="h-auto min-h-11 px-5 py-2 text-base">
          {t("reessayer")}
        </Button>
        <Link href="/" className="font-semibold text-bleu-fonce underline">
          {t("retour")}
        </Link>
      </div>
    </main>
  );
}
