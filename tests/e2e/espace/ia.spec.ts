import { expect, test, type Page } from "@playwright/test";
import { creerMissionDeTest } from "../../db/fabriques";
import { creerMembre, seConnecter, type MembreDeTest } from "../comptes";

async function preparer() {
  const admin = await creerMembre({ role: "admin", nom: "Admin IA" });
  const a = await creerMembre({ role: "consultant", nom: "Consultante IA" });
  const { mission } = await creerMissionDeTest({ consultant: a.id });
  const jour = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Douala" }).format(new Date());
  expect((await a.client.from("observations").insert({ mission_id: mission, niveau: 1, observe_le: jour, nature: "fait_observe", support: "Site web", constat: "Les accès aux comptes ne sont pas inventoriés." })).error).toBeNull();
  return { admin, a, mission };
}

async function ouvrir(page: Page, qui: MembreDeTest, url: string) {
  await seConnecter(page, qui);
  await page.goto(url);
}

test("le consultant ne voit pas la case d'accord ; l'admin la coche", async ({ browser }) => {
  const { admin, a, mission } = await preparer();
  const pageA = await (await browser.newContext()).newPage();
  await ouvrir(pageA, a, `/espace/missions/${mission}`);
  await expect(pageA.getByRole("heading", { name: "Espace client" })).toBeVisible();
  await expect(pageA.getByLabel("Autoriser l’IA pour cette mission")).toHaveCount(0);

  const page = await (await browser.newContext()).newPage();
  await ouvrir(page, admin, `/espace/missions/${mission}`);
  await page.getByLabel("Autoriser l’IA pour cette mission").check();
  await page.getByRole("button", { name: "Enregistrer l’autorisation" }).click();
  await expect(page.getByText("Autorisation enregistrée.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("IA autorisée pour la mission")).toBeVisible();
});

test("sans accord, aucun bouton « Proposer un premier jet »", async ({ browser }) => {
  const { a, mission } = await preparer();
  const page = await (await browser.newContext()).newPage();
  await ouvrir(page, a, `/espace/missions/${mission}/rapport`);
  await expect(page.getByRole("heading", { name: "Textes du rapport" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Proposer un premier jet/ })).toHaveCount(0);
});

test("avec accord : proposer, reprendre, enregistrer ; écarter", async ({ browser }) => {
  const { admin, a, mission } = await preparer();
  expect((await admin.client.from("missions").update({ ia_autorisee: true }).eq("id", mission)).error).toBeNull();
  const page = await (await browser.newContext()).newPage();
  await ouvrir(page, a, `/espace/missions/${mission}/rapport`);

  const synthese = page.getByLabel("Synthèse", { exact: true });
  await synthese.fill("Ancien texte.");
  await page.getByRole("button", { name: "Enregistrer les textes" }).click();
  await expect(page.getByText("Textes enregistrés.")).toBeVisible();

  await page.getByRole("button", { name: "Proposer un premier jet de la synthèse" }).click();
  const titre = page.getByRole("heading", { name: "Proposition à relire" });
  await expect(titre).toBeVisible();
  await expect(titre).toBeFocused();
  await expect(page.getByText("Premier jet simulé.")).toBeVisible();
  // Aucun formulaire imbriqué (HTML invalide) ; la zone annoncée ne relit pas tout le texte proposé.
  expect(await page.locator("form form").count()).toBe(0);
  await expect(page.getByRole("status").filter({ hasText: "Premier jet simulé." })).toHaveCount(0);

  await page.getByRole("button", { name: "Reprendre dans le champ" }).click();
  await expect(synthese).toHaveValue("Premier jet simulé.\n\nDeuxième paragraphe simulé.");
  await expect(synthese).toBeFocused();
  await page.reload();
  await expect(page.getByLabel("Synthèse", { exact: true })).toHaveValue("Ancien texte.");

  await page.getByRole("button", { name: "Proposer un premier jet de la synthèse" }).click();
  await page.getByRole("button", { name: "Reprendre dans le champ" }).click();
  await page.getByRole("button", { name: "Enregistrer les textes" }).click();
  await expect(page.getByText("Textes enregistrés.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Synthèse", { exact: true })).toHaveValue("Premier jet simulé.\n\nDeuxième paragraphe simulé.");

  await page.getByRole("button", { name: "Proposer un premier jet de la conclusion" }).click();
  await expect(page.getByRole("heading", { name: "Proposition à relire" })).toBeVisible();
  await page.getByRole("button", { name: "Écarter" }).click();
  await expect(page.getByRole("heading", { name: "Proposition à relire" })).toHaveCount(0);
  await expect(page.getByLabel("Conclusion", { exact: true })).toHaveValue("");
  await expect(page.getByRole("button", { name: "Proposer un premier jet de la conclusion" })).toBeFocused();
});

test("en cas d'erreur, le message est annoncé et le focus revient au bouton", async ({ browser }) => {
  const admin = await creerMembre({ role: "admin", nom: "Admin IA vide" });
  const a = await creerMembre({ role: "consultant", nom: "Consultante IA vide" });
  const { mission } = await creerMissionDeTest({ consultant: a.id });
  expect((await admin.client.from("missions").update({ ia_autorisee: true }).eq("id", mission)).error).toBeNull();
  const page = await (await browser.newContext()).newPage();
  await ouvrir(page, a, `/espace/missions/${mission}/rapport`);
  const bouton = page.getByRole("button", { name: "Proposer un premier jet de la synthèse" });
  await bouton.click();
  await expect(page.getByRole("alert").filter({ hasText: "Ajoutez d’abord des constats ou des recommandations." })).toBeVisible();
  await expect(bouton).toBeFocused();
});
