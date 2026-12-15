import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { avecPostgresLocal } from "../../db/client";
import { creerDemande, creerMissionDeTest } from "../../db/fabriques";
import { deposerVersion, jourDouala, mettreADisposition, prevoirAction, recommander } from "../../db/fabriques-client";
import { creerMembre, seConnecter, seConnecterClient } from "../comptes";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const INEXISTANTE = "00000000-0000-4000-8000-000000000000";

/** axe, largeur de 360 px sans défilement horizontal, puis lien d'évitement au clavier jusqu'au contenu. */
async function parcourir(page: Page, chemin: string) {
  await page.goto(chemin);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // Les boutons réactivés après un envoi finissent leur transition (opacité) avant la mesure des contrastes.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${chemin} ${v.id} : ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 800 });
  const debordements = await page.evaluate(() =>
    document.documentElement.scrollWidth <= window.innerWidth
      ? []
      : [...document.querySelectorAll("body *")]
          .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1 && !el.parentElement?.closest(".overflow-x-auto"))
          .slice(0, 5)
          .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} (${Math.round(el.getBoundingClientRect().right)} px)`),
  );
  expect(debordements, `${chemin} déborde à 360 px`).toEqual([]);
  await page.setViewportSize({ width: 1280, height: 800 });

  await page.locator("body").focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Aller au contenu" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => document.activeElement?.id), { message: `${chemin} : le lien d’évitement doit mener au contenu` }).toBe("contenu");
}

test("pages sans session : connexion, mot de passe oublié, lien expiré", async ({ page }) => {
  for (const chemin of ["/espace/connexion", "/espace/mot-de-passe-oublie", "/espace/lien-expire"]) {
    await parcourir(page, chemin);
  }
});

test("chaque page de l'espace, en administration puis en consultant", async ({ browser }) => {
  test.setTimeout(240_000);
  const admin = await creerMembre({ role: "admin", nom: "Admin Accessibilité" });
  const consultant = await creerMembre({ role: "consultant", nom: "Consultant Accessibilité" });
  const demande = await creerDemande({ assignee: consultant.id, institution: `Test Institut ${randomUUID().slice(0, 6)}` });
  const autre = await creerDemande({ assignee: consultant.id });
  const conversion = await admin.client.rpc("convertir_demande", {
    p_demande: demande,
    p_nouvelle_institution: { nom: `Test Institut ${randomUUID().slice(0, 6)}`, type: "universite" },
    p_contact: { nom: "Personne Test", fonction: "Chargée de communication" },
    p_titre: "Mission d’accessibilité",
  });
  expect(conversion.error).toBeNull();
  const mission = conversion.data as string;
  const { data: m } = await admin.client.from("missions").select("institution_id").eq("id", mission).single();
  const institution = m!.institution_id as string;

  const pageAdmin = await (await browser.newContext()).newPage();
  await seConnecter(pageAdmin, admin);
  for (const chemin of [
    "/espace",
    "/espace/demandes",
    `/espace/demandes/${autre}`,
    `/espace/demandes/${autre}/convertir`,
    `/espace/demandes/${demande}`,
    "/espace/institutions",
    "/espace/institutions/nouvelle",
    `/espace/institutions/${institution}`,
    "/espace/missions",
    "/espace/missions/nouvelle",
    `/espace/missions/${mission}`,
    `/espace/missions/${mission}/audit`,
    `/espace/missions/${mission}/recommandations`,
    `/espace/missions/${mission}/plan-action`,
    `/espace/missions/${mission}/rapport`,
    "/espace/utilisateurs",
    "/espace/parametres",
    "/espace/mon-compte",
    `/espace/demandes/${INEXISTANTE}`,
  ]) {
    await parcourir(pageAdmin, chemin);
  }

  const pageConsultant = await (await browser.newContext()).newPage();
  await seConnecter(pageConsultant, consultant);
  for (const chemin of [
    "/espace",
    "/espace/demandes",
    `/espace/demandes/${autre}`,
    "/espace/institutions",
    `/espace/institutions/${institution}`,
    "/espace/missions",
    `/espace/missions/${mission}`,
    `/espace/missions/${mission}/audit`,
    `/espace/missions/${mission}/recommandations`,
    `/espace/missions/${mission}/plan-action`,
    `/espace/missions/${mission}/rapport`,
    "/espace/mon-compte",
    `/espace/missions/${INEXISTANTE}`,
    `/espace/missions/${INEXISTANTE}/audit`,
    `/espace/missions/${INEXISTANTE}/recommandations`,
    `/espace/missions/${INEXISTANTE}/plan-action`,
    `/espace/missions/${INEXISTANTE}/rapport`,
  ]) {
    await parcourir(pageConsultant, chemin);
  }
});

test("pages de l'espace client", async ({ page }) => {
  const consultant = await creerMembre({ role: "consultant" });
  const { mission, institution } = await creerMissionDeTest({ consultant: consultant.id });
  await avecPostgresLocal((pg) => pg.query("update public.missions set visible_client = true where id = $1", [mission]));
  const rec = await recommander(consultant, mission, { intitule: "Nommer un responsable du site", effet: "fort" });
  await prevoirAction(consultant, rec, { intitule: "Rédiger la fiche de poste avec un intitulé assez long pour tester la largeur", echeance: jourDouala(-1) });
  await recommander(consultant, mission, { intitule: "Voter un budget", effet: "moyen", depend: true });
  await mettreADisposition(consultant, (await deposerVersion(consultant, mission, 1)).id);
  const client = await creerMembre({ role: "client", institution, nom: "Client Accessibilité" });
  await seConnecterClient(page, client);
  for (const chemin of ["/espace/client", `/espace/client/missions/${mission}`, `/espace/client/missions/${INEXISTANTE}`, "/espace/client/mon-compte"]) {
    await parcourir(page, chemin);
  }
});

test("onglet Rapport avec la proposition de premier jet ouverte", async ({ browser }) => {
  const admin = await creerMembre({ role: "admin", nom: "Admin Accessibilité IA" });
  const consultant = await creerMembre({ role: "consultant", nom: "Consultant Accessibilité IA" });
  const { mission } = await creerMissionDeTest({ consultant: consultant.id });
  expect((await consultant.client.from("observations").insert({ mission_id: mission, niveau: 1, observe_le: jourDouala(), nature: "fait_observe", support: "Site web", constat: "Constat pour le premier jet." })).error).toBeNull();
  expect((await admin.client.from("missions").update({ ia_autorisee: true }).eq("id", mission)).error).toBeNull();

  const page = await (await browser.newContext()).newPage();
  await seConnecter(page, consultant);
  await parcourir(page, `/espace/missions/${mission}/rapport`);
  await page.getByRole("button", { name: "Proposer un premier jet de la synthèse" }).click();
  await expect(page.getByRole("heading", { name: "Proposition à relire" })).toBeFocused();
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
});
