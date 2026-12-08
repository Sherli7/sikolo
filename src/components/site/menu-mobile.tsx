"use client";

import { useState } from "react";
import Link from "next/link";
import { MenuIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { LiensNavigation } from "./liens-navigation";

export function MenuMobile() {
  const t = useTranslations("navigation");
  const [ouvert, setOuvert] = useState(false);
  return (
    <Sheet open={ouvert} onOpenChange={setOuvert}>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon-lg" className="md:hidden" aria-label={t("ouvrirMenu")}>
          <MenuIcon aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" closeLabel={t("fermerMenu")} className="bg-creme p-6">
        <SheetTitle className="font-titre text-lg">{t("menu")}</SheetTitle>
        <nav aria-label={t("principale")}>
          <LiensNavigation
            className="flex flex-col gap-2"
            lienClassName="block py-2 text-base"
            onNavigate={() => setOuvert(false)}
          />
        </nav>
        <Button asChild size="lg" className="mt-2">
          <Link href="/contact" onClick={() => setOuvert(false)}>
            {t("demanderDiagnostic")}
          </Link>
        </Button>
      </SheetContent>
    </Sheet>
  );
}
