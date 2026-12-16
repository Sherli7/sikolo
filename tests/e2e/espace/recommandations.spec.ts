import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { creerMissionDeTest } from "../../db/fabriques";
import { creerMembre, seConnecter } from "../comptes";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const SEUL = "Actions que le service peut conduire seul";
const DIRECTION = "Actions qui demandent une décision de la direction";

async function verifierAccessibilite(page: Page) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.setViewportSize({ width: 1280, height: 800 });
}

/** Remplit le formulaire de recommandation ouvert dans `zone`. */
async function remplir(zone: Locator, v: { intitule?: string; effet?: string; effort?: string; direction?: boolean; constat?: RegExp }) {
  if (v.intitule) await zone.getByLabel("Intitulé").fill(v.intitule);
  if (v.effet) await zone.getByRole("group", { name: "Effet attendu" }).getByRole("radio", { name: v.effet }).check();
  if (v.effort) await zone.getByRole("group", { name: "Effort demandé" }).getByRole("radio", { name: v.effort }).check();
  if (v.direction) await zone.getByRole("checkbox", { name: "Dépend d’une décision de la direction" }).check();
  if (v.constat) await zone.getByRole("checkbox", { name: v.constat }).check();
  await zone.getByRole("button", { name: "Enregistrer la recommandation" }).click();
}

test("recommandations : classement, liens, modification, suppression, mission close", async ({ browser }) => {
  test.setTimeout(180_000);
  const admin = await creerMembre({ role: "admin", nom: "Admin Recommandations" });
  const a = await creerMembre({ role: "consultant", nom: "Consultante Recommandations" });
  const { mission } = await creerMissionDeTest({ consultant: a.id });
  const jour = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Douala" }).format(new Date());
  for (const [niveau, constat] of [
    [1, "Personne n’a les codes du compte Facebook."],
    [2, "Dernière actualité le 10 août."],
  ] as const) {
    const r = await a.client.from("observations").insert({ mission_id: mission, niveau, observe_le: jour, nature: "fait_observe", support: "Site web", constat });
    expect(r.error).toBeNull();
  }

  const page = await (await browser.newContext()).newPage();
  await seConnecter(page, a);
  await page.goto(`/espace/missions/${mission}`);
  await page.getByRole("navigation", { name: "Sections de la mission" }).getByRole("link", { name: "Recommandations" }).click();
  const seul = page.getByRole("region", { name: SEUL });
  const direction = page.getByRole("region", { name: DIRECTION });
  await expect(seul).toBeVisible();
  await expect(direction).toBeVisible();
  await verifierAccessibilite(page);

  const ajout = page.getByRole("region", { name: "Nouvelle recommandation" });
  await ajout.getByRole("button", { name: "Ajouter une recommandation" }).click();
  await verifierAccessibilite(page);
  await remplir(ajout, { intitule: "Rédiger un plan de publication", effet: "Fort", effort: "Moyen", constat: /Dernière actualité le 10 août/ });
  await expect(seul.getByRole("heading", { level: 3 })).toHaveText(["Rédiger un plan de publication"]);
  // Après une création, le focus revient sur « Ajouter une recommandation ».
  await expect(ajout.getByRole("button", { name: "Ajouter une recommandation" })).toBeFocused();

  await ajout.getByRole("button", { name: "Ajouter une recommandation" }).click();
  await remplir(ajout, { intitule: "Récupérer les accès du compte Facebook", effet: "Fort", effort: "Faible", direction: true, constat: /codes du compte Facebook/ });
  await expect(direction.getByRole("heading", { level: 3 })).toHaveText(["Récupérer les accès du compte Facebook"]);

  await ajout.getByRole("button", { name: "Ajouter une recommandation" }).click();
  await remplir(ajout, { intitule: "Publier l’agenda des examens", effet: "Fort", effort: "Faible" });
  await expect(seul.getByRole("heading", { level: 3 })).toHaveText(["Publier l’agenda des examens", "Rédiger un plan de publication"]);

  const plan = seul.getByRole("article").filter({ hasText: "Rédiger un plan de publication" });
  await expect(plan).toContainText("Effet attendu : fort");
  await expect(plan).toContainText("Effort demandé : moyen");
  await expect(plan.getByRole("list", { name: "Constats liés" })).toContainText("Dernière actualité le 10 août.");
  await verifierAccessibilite(page);

  // Ex aequo après modification (fort, faible) : la plus ancienne, « Rédiger un plan », passe devant.
  await plan.getByRole("button", { name: "Modifier" }).click();
  await remplir(plan, { effort: "Faible" });
  await expect(seul.getByRole("article").filter({ hasText: "Rédiger un plan de publication" })).toContainText("Effort demandé : faible");
  await expect(seul.getByRole("heading", { level: 3 })).toHaveText(["Rédiger un plan de publication", "Publier l’agenda des examens"]);

  const agenda = seul.getByRole("article").filter({ hasText: "Publier l’agenda des examens" });
  await agenda.getByRole("button", { name: "Supprimer la recommandation" }).click();
  await agenda.getByRole("button", { name: "Confirmer la suppression" }).click();
  await expect(seul.getByRole("heading", { level: 3 })).toHaveText(["Rédiger un plan de publication"]);

  await page.getByRole("navigation", { name: "Sections de la mission" }).getByRole("link", { name: "Suivi" }).click();
  await expect(page.getByRole("list", { name: "Journal" })).toContainText("Recommandation ajoutée");
  await expect(page.getByRole("list", { name: "Journal" })).toContainText("Recommandation supprimée");

  expect((await admin.client.from("missions").update({ etat: "terminee" }).eq("id", mission).select("id")).data).toHaveLength(1);
  await page.goto(`/espace/missions/${mission}/recommandations`);
  await expect(page.getByText("Lecture seule : mission close.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ajouter une recommandation" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Modifier" })).toHaveCount(0);
  await verifierAccessibilite(page);
});

test("une recommandation qui change de groupe garde le focus et son message ; erreur des constats à côté du groupe", async ({ browser }) => {
  const a = await creerMembre({ role: "consultant", nom: "Consultante Groupes" });
  const { mission } = await creerMissionDeTest({ consultant: a.id });
  const page = await (await browser.newContext()).newPage();
  await seConnecter(page, a);
  await page.goto(`/espace/missions/${mission}/recommandations`);
  const seul = page.getByRole("region", { name: SEUL });
  const direction = page.getByRole("region", { name: DIRECTION });

  // Le groupe « direction » est vide avant le déplacement.
  const nouvelle = page.getByRole("region", { name: "Nouvelle recommandation" });
  await nouvelle.getByRole("button", { name: "Ajouter une recommandation" }).click();
  await remplir(nouvelle, { intitule: "Publier un calendrier", effet: "Fort", effort: "Faible" });
  const carte = seul.getByRole("article", { name: "Publier un calendrier" });
  await expect(carte).toBeVisible();
  await carte.getByRole("button", { name: "Modifier" }).click();
  await remplir(carte, { direction: true });
  const deplacee = direction.getByRole("article", { name: "Publier un calendrier" });
  await expect(deplacee).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Recommandation enregistrée." })).toBeVisible();
  await expect(deplacee.getByRole("button", { name: "Modifier" })).toBeFocused();

  // Une observation cochée inconnue (requête forgée) : l'erreur est reliée au groupe de cases.
  await deplacee.getByRole("button", { name: "Modifier" }).click();
  await deplacee.locator('input[name="intitule"]').evaluate((champ) => {
    const forge = document.createElement("input");
    Object.assign(forge, { type: "checkbox", name: "observations", value: "pas-un-identifiant", checked: true, hidden: true });
    (champ as HTMLInputElement).form!.append(forge);
  });
  await deplacee.getByRole("button", { name: "Enregistrer la recommandation" }).click();
  await expect(deplacee.getByRole("group", { name: "Observations qui la fondent" })).toHaveAccessibleDescription(/Une des observations cochées est inconnue\./);
});
