import type { Metadata } from "next";
import { Montserrat, Playfair_Display } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import { urlDuSite } from "@/lib/site";
import "./globals.css";

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  display: "swap",
});

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: LOCALE, namespace: "accueil.meta" });
  const marque = await getTranslations({ locale: LOCALE, namespace: "marque" });
  return {
    metadataBase: new URL(urlDuSite()),
    title: { default: t("titre"), template: `%s — ${marque("nom")}` },
    description: t("description"),
    openGraph: { siteName: marque("nom"), locale: "fr_FR", type: "website" },
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={LOCALE} className={`${playfair.variable} ${montserrat.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-creme font-texte text-texte">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
