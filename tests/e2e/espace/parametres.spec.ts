import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { avecPostgresLocal } from "../../db/client";
import { creerMembre, seConnecter } from "../comptes";

// Ce fichier change des réglages partagés du site public : il tourne seul, après les autres (projet « parametres »).
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const PRIX = /250\s000\sFCFA/;

async function verifierAccessibilite(page: Page) {
  // Les boutons réactivés après un envoi finissent leur transition (opacité) avant la mesure des contrastes.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.setViewportSize({ width: 1280, height: 800 });
}

test.afterAll(async () => {
  await avecPostgresLocal(async (pg) => {
    await pg.query("update public.parametres_site set email_contact = '', afficher_tarifs = false where id = 1");
    await pg.query("delete from public.reseaux_sociaux where plateforme like 'Test réseau%'");
    await pg.query("delete from public.tarifs where prestation like 'Test prestation%'");
  });
});

test("un consultant n'a pas accès aux paramètres", async ({ page }) => {
  const consultant = await creerMembre({ role: "consultant" });
  await seConnecter(page, consultant);
  await page.goto("/espace/parametres");
  await expect(page).toHaveURL(/\/espace$/);
});

test("les réglages de l'administration s'appliquent tout de suite au site public", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const admin = await creerMembre({ role: "admin", nom: "Admin Paramètres" });
  const email = `contact-${randomUUID().slice(0, 6)}@exemple.org`;
  const visiteur = await (await browser.newContext()).newPage();

  await seConnecter(page, admin);
  await page.getByRole("link", { name: "Paramètres", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Paramètres");
  await verifierAccessibilite(page);

  // Coordonnées : visibles aussitôt dans le pied de page.
  await page.getByLabel("Adresse e-mail de contact").fill(email);
  await page.getByRole("button", { name: "Enregistrer les coordonnées" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Coordonnées enregistrées" })).toBeVisible();
  await visiteur.goto("/");
  await expect(visiteur.getByRole("contentinfo")).toContainText(email);

  // Réseau social : une adresse en http est refusée, avec un message relié au champ.
  const ajoutReseau = page.getByRole("form", { name: "Ajouter un réseau" });
  await ajoutReseau.getByLabel("Plateforme").fill("Test réseau");
  await ajoutReseau.getByLabel("Adresse de la page").fill("http://exemple.org/agence");
  await ajoutReseau.getByRole("button", { name: "Ajouter le réseau" }).click();
  await expect(ajoutReseau.getByText("L’adresse doit commencer par https://").first()).toBeVisible();
  await expect(ajoutReseau.getByLabel("Adresse de la page")).toHaveAttribute("aria-describedby", /erreur-url/);

  // Tarifs : affichés puis retirés, sans attendre.
  await page.getByLabel("Afficher les tarifs sur le site").check();
  await page.getByRole("button", { name: "Enregistrer l’affichage" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Les tarifs sont affichés" })).toBeVisible();
  await visiteur.goto("/formules");
  await expect(visiteur.locator("main")).toContainText(PRIX);

  await page.getByLabel("Afficher les tarifs sur le site").uncheck();
  await page.getByRole("button", { name: "Enregistrer l’affichage" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Les tarifs sont masqués" })).toBeVisible();
  await visiteur.goto("/formules");
  await expect(visiteur.locator("main")).not.toContainText("FCFA");
  await verifierAccessibilite(page);

  // Prestations : l'ordre d'affichage et la note se modifient.
  const ajout = page.getByRole("form", { name: "Ajouter une prestation" });
  await ajout.getByLabel("Prestation").fill("Test prestation e2e");
  await ajout.getByLabel("Montant minimum").fill("100 000");
  await ajout.getByRole("button", { name: "Ajouter la prestation" }).click();
  const fiche = page.getByRole("group", { name: "Test prestation e2e" });
  await fiche.getByLabel("Ordre d’affichage").fill("42");
  await fiche.getByLabel("Note").fill("Tarif dégressif au-delà de trois sessions");
  await page.getByRole("button", { name: "Enregistrer : Test prestation e2e" }).click();
  await page.reload();
  await expect(page.getByRole("group", { name: "Test prestation e2e" }).getByLabel("Ordre d’affichage")).toHaveValue("42");
  await expect(page.getByRole("group", { name: "Test prestation e2e" }).getByLabel("Note")).toHaveValue("Tarif dégressif au-delà de trois sessions");
});
