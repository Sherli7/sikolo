import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { creerMissionDeTest } from "../../db/fabriques";
import { creerMembre, seConnecter } from "../comptes";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function verifierAccessibilite(page: Page) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.setViewportSize({ width: 1280, height: 800 });
}

const jourDouala = (decalage: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Douala" }).format(new Date(Date.now() + decalage * 86_400_000));

test("plan d'action : ajout depuis une recommandation, retard, tri, erreurs, statut, suppression, mission close", async ({ browser }) => {
  test.setTimeout(180_000);
  const admin = await creerMembre({ role: "admin", nom: "Admin Plan" });
  const a = await creerMembre({ role: "consultant", nom: "Consultante Plan" });
  const { mission } = await creerMissionDeTest({ consultant: a.id });

  const page = await (await browser.newContext()).newPage();
  await seConnecter(page, a);
  await page.goto(`/espace/missions/${mission}/plan-action`);
  await expect(page.getByText("Ajoutez d’abord une recommandation dans l’onglet Recommandations.")).toBeVisible();
  await verifierAccessibilite(page);

  for (const [intitule, effort, depend] of [
    ["R1 Rédiger un plan de publication", "moyen", false],
    ["R2 Récupérer les accès Facebook", "faible", true],
    ["R3 Publier l’agenda des examens", "faible", false],
  ] as const) {
    const r = await a.client.rpc("enregistrer_recommandation", { p_id: null, p_mission: mission, p_intitule: intitule, p_description: "", p_effet: "fort", p_effort: effort, p_depend: depend, p_observations: [] });
    expect(r.error).toBeNull();
  }

  await page.goto(`/espace/missions/${mission}/recommandations`);
  const carteR1 = page.getByRole("article").filter({ hasText: "R1 Rédiger un plan de publication" });
  await expect(carteR1).toContainText("Actions prévues : 0");
  await carteR1.getByRole("link", { name: "Ajouter une action" }).click();
  await expect(page).toHaveURL(/plan-action\?recommandation=/);

  const nouvelle = page.getByRole("region", { name: "Nouvelle action" });
  await expect(nouvelle.getByLabel("Recommandation")).toHaveValue(/.+/);
  await expect(nouvelle.getByLabel("Recommandation").locator("option:checked")).toHaveText("R1 Rédiger un plan de publication");
  const saisir = async (reco: string | null, v: { intitule: string; responsable: string; echeance: string; indicateur: string }) => {
    if (reco) await nouvelle.getByLabel("Recommandation").selectOption({ label: reco });
    await nouvelle.getByLabel("Action", { exact: true }).fill(v.intitule);
    await nouvelle.getByLabel("Responsable").fill(v.responsable);
    await nouvelle.getByLabel("Échéance").fill(v.echeance);
    await nouvelle.getByLabel("Indicateur").fill(v.indicateur);
    await nouvelle.getByRole("button", { name: "Ajouter l’action" }).click();
  };

  const tableau = page.getByRole("table", { name: "Plan d’action" });
  await saisir(null, { intitule: "A1 Écrire le calendrier éditorial", responsable: "Chargée de communication", echeance: jourDouala(-1), indicateur: "Une publication par semaine" });
  // L'intitulé de l'action est l'en-tête de sa ligne ; les boutons portent son nom.
  const ligne = (intitule: string) => tableau.getByRole("row").filter({ has: page.getByRole("rowheader", { name: intitule, exact: true }) });
  const a1 = ligne("A1 Écrire le calendrier éditorial");
  await expect(a1.getByRole("button", { name: "Modifier l’action « A1 Écrire le calendrier éditorial »", exact: true })).toBeVisible();
  await expect(a1.getByRole("button", { name: "Supprimer l’action « A1 Écrire le calendrier éditorial »", exact: true })).toBeVisible();
  await expect(a1).toContainText("En retard");
  await expect(a1).toContainText("À faire");

  await saisir("R3 Publier l’agenda des examens", { intitule: "A2 Mettre l’agenda en ligne", responsable: "Scolarité", echeance: jourDouala(30), indicateur: "Agenda publié" });
  await expect(tableau.getByRole("row").filter({ hasText: "A2" })).toBeVisible();
  await saisir("R2 Récupérer les accès Facebook", { intitule: "A3 Demander les codes", responsable: "Direction", echeance: jourDouala(30), indicateur: "Codes récupérés" });
  await expect(tableau.getByRole("row").filter({ hasText: /A\d / })).toHaveText([/A2 /, /A1 /, /A3 /]);
  await verifierAccessibilite(page);

  // Responsable vide : erreur reliée au champ.
  await saisir(null, { intitule: "A4 Sans responsable", responsable: " ", echeance: jourDouala(5), indicateur: "Indicateur" });
  await expect(nouvelle.getByLabel("Responsable")).toHaveAttribute("aria-invalid", "true");
  await expect(nouvelle.getByText("Indiquez le responsable (2 à 200 caractères).").first()).toBeVisible();

  // Statut « Faite » : plus de retard.
  await a1.getByRole("button", { name: "Modifier" }).click();
  const edition = page.getByRole("group", { name: /Modifier l’action/ });
  // À 360 px, le formulaire de modification tient dans l'écran (il n'est pas pris dans la largeur du tableau).
  await page.setViewportSize({ width: 360, height: 800 });
  const boite = await edition.getByLabel("Indicateur").boundingBox();
  expect(boite!.x + boite!.width).toBeLessThanOrEqual(360);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.setViewportSize({ width: 1280, height: 800 });
  await edition.getByLabel("Statut").selectOption({ label: "Faite" });
  await edition.getByRole("button", { name: "Enregistrer l’action" }).click();
  await expect(a1).toContainText("Faite");
  await expect(a1).not.toContainText("En retard");
  await expect(a1.getByRole("button", { name: "Modifier" })).toBeFocused();

  const a3 = ligne("A3 Demander les codes");
  await a3.getByRole("button", { name: "Supprimer l’action" }).click();
  await a3.getByRole("button", { name: "Confirmer la suppression" }).click();
  await expect(tableau.getByRole("row").filter({ hasText: /A\d / })).toHaveText([/A2 /, /A1 /]);

  await page.goto(`/espace/missions/${mission}/recommandations`);
  await expect(carteR1).toContainText("Actions prévues : 1");

  await page.getByRole("navigation", { name: "Sections de la mission" }).getByRole("link", { name: "Suivi" }).click();
  await expect(page.getByRole("list", { name: "Journal" })).toContainText("Action ajoutée au plan");
  await expect(page.getByRole("list", { name: "Journal" })).toContainText("Action retirée du plan");

  expect((await admin.client.from("missions").update({ etat: "terminee" }).eq("id", mission).select("id")).data).toHaveLength(1);
  await page.getByRole("navigation", { name: "Sections de la mission" }).getByRole("link", { name: "Plan d’action" }).click();
  await expect(page.getByText("Lecture seule : mission close.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Nouvelle action" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Modifier" })).toHaveCount(0);
  await verifierAccessibilite(page);
});
