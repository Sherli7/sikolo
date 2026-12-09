import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { creerMembre, seConnecter } from "../comptes";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function verifierAccessibilite(page: Page) {
  // Les boutons réactivés après un envoi finissent leur transition (opacité) avant la mesure des contrastes.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.setViewportSize({ width: 1280, height: 800 });
}

test("l'administration crée une institution et ses contacts ; un consultant ne la voit qu'avec une mission", async ({ browser }) => {
  test.setTimeout(120_000);
  const admin = await creerMembre({ role: "admin", nom: "Admin Institutions" });
  const a = await creerMembre({ role: "consultant", nom: "Consultante A" });
  const nom = `Test Institut ${randomUUID().slice(0, 6)}`;

  const page = await (await browser.newContext()).newPage();
  await seConnecter(page, admin);
  await page.getByRole("link", { name: "Institutions", exact: true }).click();
  await page.getByRole("link", { name: "Nouvelle institution" }).click();
  await page.getByLabel("Nom de l’institution").fill(nom);
  await page.getByLabel("Sigle").fill("TI");
  await page.getByLabel("Type").selectOption({ label: "Université" });
  await page.getByLabel("Ville").fill("Douala");
  await page.getByLabel("Site web").fill("http://exemple.org");
  await page.getByRole("button", { name: "Créer l’institution" }).click();
  const erreur = page.getByText("L’adresse du site doit commencer par https://");
  await expect(erreur.first()).toBeVisible();
  await expect(page.getByLabel("Site web")).toHaveAttribute("aria-describedby", /erreur-site_web/);
  await verifierAccessibilite(page);

  await page.getByLabel("Site web").fill("https://exemple.org");
  await page.getByRole("button", { name: "Créer l’institution" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(nom);
  const urlFiche = page.url();

  for (const [personne, decideur] of [
    ["Recteur Test", true],
    ["Chargée Communication Test", false],
  ] as const) {
    const formulaire = page.getByRole("form", { name: "Ajouter un contact" });
    await formulaire.getByLabel("Nom et prénom").fill(personne);
    await formulaire.getByLabel("Fonction").fill(decideur ? "Recteur" : "Chargée de communication");
    await formulaire.getByLabel("Adresse e-mail").fill(`${randomUUID().slice(0, 6)}@exemple.org`);
    if (decideur) await formulaire.getByLabel("Décideur").check();
    await formulaire.getByRole("button", { name: "Ajouter le contact" }).click();
    await expect(page.getByRole("list", { name: "Contacts" })).toContainText(personne);
  }
  await expect(page.getByRole("list", { name: "Contacts" }).getByRole("listitem").filter({ hasText: "Recteur Test" })).toContainText("Décideur");
  await verifierAccessibilite(page);

  // A ne voit pas l'institution tant qu'aucune de ses missions n'y est rattachée.
  const pageA = await (await browser.newContext()).newPage();
  await seConnecter(pageA, a);
  await pageA.goto(urlFiche);
  await expect(pageA.getByRole("heading", { level: 1 })).toHaveText("Introuvable");

  const institutionId = urlFiche.split("/").pop()!;
  const r = await admin.client.from("missions").insert({ institution_id: institutionId, titre: "Mission de test", consultant_id: a.id });
  expect(r.error).toBeNull();

  await pageA.goto("/espace/institutions");
  await expect(pageA.getByRole("row").filter({ hasText: nom })).toHaveCount(1);
  await pageA.goto(urlFiche);
  await expect(pageA.getByRole("heading", { level: 1 })).toHaveText(nom);
  await expect(pageA.getByRole("list", { name: "Contacts" })).toContainText("Recteur Test");
  await expect(pageA.getByRole("button", { name: "Enregistrer l’institution" })).toHaveCount(0);
  await expect(pageA.getByRole("form", { name: "Ajouter un contact" })).toHaveCount(0);
  await expect(pageA.getByRole("link", { name: "Nouvelle institution" })).toHaveCount(0);
  await verifierAccessibilite(pageA);
});
