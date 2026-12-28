import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import PageErreur from "@/app/error";
import messages from "../../messages/fr.json";

it("la page d'erreur est en français et ne montre jamais le détail technique", () => {
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale="fr" messages={messages}>
      <PageErreur error={new Error("secret interne")} retry={() => {}} />
    </NextIntlClientProvider>,
  );
  expect(html).toContain("Cette page n’a pas pu s’afficher");
  expect(html).toContain("Réessayer");
  expect(html).not.toContain("secret interne");
});
