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

async function deposerDemande(page: Page, institution: string) {
  await page.goto("/contact");
  await page.getByLabel("Nom de la structure").fill(institution);
  await page.getByLabel("Nom et prénom").fill("Personne Test");
  await page.getByLabel("Fonction").fill("Chargée de communication");
  await page.getByLabel("Adresse e-mail").fill(`test-demande-${randomUUID().slice(0, 8)}@exemple.org`);
  await page.getByLabel("Téléphone").fill("+237 600 00 00 00");
  await page.getByLabel("Votre besoin").fill("Nous voulons faire le point sur notre site et nos réseaux.");
  await page.getByLabel(/J’accepte que ces informations/).check();
  await page.waitForTimeout(3200);
  await page.getByRole("button", { name: "Envoyer la demande" }).click();
  await expect(page.getByRole("status")).toContainText("Demande bien reçue");
}

test("une demande du site est triée, assignée, qualifiée et annotée ; un autre consultant ne la voit pas", async ({ browser }) => {
  test.setTimeout(120_000);
  const admin = await creerMembre({ role: "admin", nom: "Admin Tri" });
  const a = await creerMembre({ role: "consultant", nom: "Consultante A" });
  const b = await creerMembre({ role: "consultant", nom: "Consultant B" });
  const institution = `Institut E2E ${randomUUID().slice(0, 6)}`;

  const visiteur = await (await browser.newContext()).newPage();
  await deposerDemande(visiteur, institution);

  // L'administration la voit « Nouvelle », l'assigne à A.
  const pageAdmin = await (await browser.newContext()).newPage();
  await seConnecter(pageAdmin, admin);
  await pageAdmin.getByRole("link", { name: "Demandes", exact: true }).click();
  const ligne = pageAdmin.getByRole("row").filter({ hasText: institution });
  await expect(ligne).toContainText("Nouvelle");
  await verifierAccessibilite(pageAdmin);
  await ligne.getByRole("link", { name: institution }).click();
  await expect(pageAdmin.getByRole("heading", { level: 1 })).toHaveText(institution);
  const urlFiche = pageAdmin.url();
  await pageAdmin.getByLabel("Assigner à").selectOption({ label: "Consultante A" });
  await pageAdmin.getByRole("button", { name: "Assigner" }).click();
  await expect(pageAdmin.getByRole("status").filter({ hasText: "Assignation enregistrée" })).toBeVisible();
  await verifierAccessibilite(pageAdmin);

  // B ne la voit ni dans la liste ni par son adresse.
  const pageB = await (await browser.newContext()).newPage();
  await seConnecter(pageB, b);
  await pageB.goto("/espace/demandes");
  await expect(pageB.getByRole("row").filter({ hasText: institution })).toHaveCount(0);
  await pageB.goto(urlFiche);
  await expect(pageB.getByRole("heading", { level: 1 })).toHaveText("Introuvable");

  // A la qualifie, la classe sans suite, ajoute une note ; tout apparaît au journal.
  const pageA = await (await browser.newContext()).newPage();
  await seConnecter(pageA, a);
  await pageA.goto(urlFiche);
  await pageA.getByRole("button", { name: "Passer en qualification" }).click();
  await expect(pageA.getByTestId("statut-demande")).toHaveText("En qualification");
  await pageA.getByRole("button", { name: "Classer sans suite" }).click();
  await expect(pageA.getByTestId("statut-demande")).toHaveText("Sans suite");
  await pageA.getByLabel("Nouvelle note").fill("Pas de budget cette année, recontacter en septembre.");
  await pageA.getByRole("button", { name: "Ajouter la note" }).click();
  await expect(pageA.getByRole("list", { name: "Notes" })).toContainText("recontacter en septembre");
  const journal = pageA.getByRole("list", { name: "Journal" });
  await expect(journal).toContainText("Statut : Nouvelle → En qualification");
  await expect(journal).toContainText("Statut : En qualification → Sans suite");
  await expect(journal).toContainText("Note ajoutée");
  await verifierAccessibilite(pageA);

  // Le tableau de bord de A compte cette demande sans suite.
  await pageA.getByRole("link", { name: "Tableau de bord", exact: true }).click();
  await expect(pageA.getByTestId("compteur-sans_suite")).toHaveText("1");
  await verifierAccessibilite(pageA);
});
