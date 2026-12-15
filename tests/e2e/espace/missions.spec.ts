import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { creerDemande, creerMissionDeTest } from "../../db/fabriques";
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

test("conversion, étapes dans les deux sens, abandon avec motif", async ({ browser }) => {
  test.setTimeout(180_000);
  const admin = await creerMembre({ role: "admin", nom: "Admin Missions" });
  const a = await creerMembre({ role: "consultant", nom: "Consultante A" });
  const institution = `Test Institut ${randomUUID().slice(0, 6)}`;
  const demande = await creerDemande({ assignee: a.id, statut: "en_qualification", institution });

  // L'administration convertit la demande (double clic : une seule mission).
  const pageAdmin = await (await browser.newContext()).newPage();
  await seConnecter(pageAdmin, admin);
  await pageAdmin.goto(`/espace/demandes/${demande}`);
  await pageAdmin.getByRole("link", { name: "Convertir en mission" }).click();
  await expect(pageAdmin.getByRole("heading", { level: 1 })).toHaveText("Convertir en mission");
  await expect(pageAdmin.getByLabel("Nom de la nouvelle institution")).toHaveValue(institution);
  await expect(pageAdmin.getByLabel("Consultant")).toHaveValue(a.id);
  await pageAdmin.getByLabel("Titre de la mission").fill("Audit du site et des réseaux");
  await pageAdmin.getByLabel("Formule").selectOption({ label: "Pack diagnostic" });
  await verifierAccessibilite(pageAdmin);
  await pageAdmin.getByRole("button", { name: "Convertir" }).dblclick();
  await expect(pageAdmin.getByRole("heading", { level: 1 })).toHaveText("Audit du site et des réseaux");
  await expect(pageAdmin.getByTestId("etape-mission")).toHaveText("Prise de contact");
  const urlMission = pageAdmin.url();
  const missions = await admin.client.from("missions").select("id").eq("demande_id", demande);
  expect(missions.data).toHaveLength(1);

  // A fait avancer la mission puis revient en arrière.
  const pageA = await (await browser.newContext()).newPage();
  await seConnecter(pageA, a);
  await expect(pageA.getByTestId("phase-avant_vente")).toHaveText("1");
  await verifierAccessibilite(pageA);
  await pageA.goto(urlMission);
  await pageA.getByLabel("Aller à l’étape").selectOption({ label: "4. Rendez-vous" });
  await pageA.getByRole("button", { name: "Changer d’étape" }).click();
  await expect(pageA.getByTestId("etape-mission")).toHaveText("Rendez-vous");
  await pageA.getByRole("button", { name: "Étape précédente : Diagnostic initial" }).click();
  await expect(pageA.getByTestId("etape-mission")).toHaveText("Diagnostic initial");
  const journal = pageA.getByRole("list", { name: "Journal" });
  await expect(journal).toContainText("Étape : Prise de contact → Rendez-vous");
  await expect(journal).toContainText("Étape : Rendez-vous → Diagnostic initial");
  await verifierAccessibilite(pageA);

  // Abandon : le motif est obligatoire.
  await pageA.getByLabel("Abandonnée").check();
  await pageA.getByRole("button", { name: "Clore la mission" }).click();
  await expect(pageA.getByText("Indiquez le motif de l’abandon.").first()).toBeVisible();
  await pageA.getByLabel("Motif").fill("Budget gelé par l’institution.");
  await pageA.getByRole("button", { name: "Clore la mission" }).click();
  await expect(pageA.getByTestId("etat-mission")).toHaveText("Abandonnée");
  await expect(pageA.getByRole("button", { name: /Étape suivante/ })).toHaveCount(0);

  // Elle quitte la liste par défaut et le compteur, et apparaît parmi les abandonnées.
  await pageA.goto("/espace/missions");
  await expect(pageA.getByRole("row").filter({ hasText: "Audit du site et des réseaux" })).toHaveCount(0);
  await verifierAccessibilite(pageA);
  await pageA.getByLabel("État").selectOption({ label: "Abandonnées" });
  await pageA.getByRole("button", { name: "Filtrer" }).click();
  await expect(pageA.getByRole("row").filter({ hasText: "Audit du site et des réseaux" })).toHaveCount(1);
  await pageA.getByRole("link", { name: "Tableau de bord", exact: true }).click();
  await expect(pageA.getByTestId("phase-avant_vente")).toHaveText("0");
  await expect(pageA.getByTestId("missions-abandonnees")).toHaveText("1");
});

test("l'administration crée une mission sans demande : elle démarre à la prospection", async ({ page }) => {
  const admin = await creerMembre({ role: "admin", nom: "Admin Prospection" });
  const nom = `Test Institut ${randomUUID().slice(0, 6)}`;
  expect((await admin.client.from("institutions").insert({ nom })).error).toBeNull();

  await seConnecter(page, admin);
  await page.getByRole("link", { name: "Missions", exact: true }).click();
  await page.getByRole("link", { name: "Nouvelle mission" }).click();
  await page.getByLabel("Institution").selectOption({ label: nom });
  await page.getByLabel("Titre de la mission").fill("Prospection rentrée");
  await verifierAccessibilite(page);
  await page.getByRole("button", { name: "Créer la mission" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Prospection rentrée");
  await expect(page.getByTestId("etape-mission")).toHaveText("Prospection");
  await expect(page.getByRole("button", { name: /Étape précédente/ })).toHaveCount(0);
});

test("une seconde conversion par un autre administrateur reçoit un message clair", async ({ page }) => {
  const admin = await creerMembre({ role: "admin", nom: "Admin Second" });
  const demande = await creerDemande({ institution: `Test Institut ${randomUUID().slice(0, 6)}` });
  await seConnecter(page, admin);
  await page.goto(`/espace/demandes/${demande}/convertir`);
  await page.getByLabel("Titre de la mission").fill("Titre du second administrateur");

  // Pendant ce temps, un autre administrateur convertit la même demande.
  const premier = await admin.client.rpc("convertir_demande", {
    p_demande: demande,
    p_nouvelle_institution: { nom: `Test Institut ${randomUUID().slice(0, 6)}` },
    p_titre: "Titre du premier administrateur",
  });
  expect(premier.error).toBeNull();

  await page.getByRole("button", { name: "Convertir" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Titre du premier administrateur");
  await expect(page.getByRole("alert").filter({ hasText: "Cette demande a déjà été convertie en mission" })).toBeVisible();
});

test("rendre une mission visible par le client", async ({ page }) => {
  const a = await creerMembre({ role: "consultant", nom: "Consultante A" });
  const { mission } = await creerMissionDeTest({ consultant: a.id });
  const close = (await creerMissionDeTest({ consultant: a.id, etat: "terminee" })).mission;
  await seConnecter(page, a);
  await page.goto(`/espace/missions/${mission}`);

  const caseVisible = page.getByLabel("Visible par le client");
  await expect(caseVisible).not.toBeChecked();
  await expect(caseVisible).toHaveAccessibleDescription(
    "Le client verra cette mission, son plan d’action et les versions du rapport mises à sa disposition. Il ne voit jamais les constats, les captures ni les notes.",
  );
  await caseVisible.check();
  await page.getByRole("button", { name: "Enregistrer la visibilité" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Visibilité enregistrée." })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Visible par le client")).toBeChecked();
  await expect(page.getByText("Mission rendue visible par le client")).toBeVisible();

  await page.getByLabel("Visible par le client").uncheck();
  await page.getByRole("button", { name: "Enregistrer la visibilité" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Visibilité enregistrée." })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Mission masquée au client")).toBeVisible();
  await verifierAccessibilite(page);

  // Mission close : la case reste utilisable.
  await page.goto(`/espace/missions/${close}`);
  await page.getByLabel("Visible par le client").check();
  await page.getByRole("button", { name: "Enregistrer la visibilité" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Visibilité enregistrée." })).toBeVisible();
});
