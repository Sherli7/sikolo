import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { creerMembre, seConnecter } from "../comptes";
import { creerMissionDeTest } from "../../db/fabriques";
import { dernierLien } from "../mailpit";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

test("un consultant n'accède pas à la page Utilisateurs", async ({ page }) => {
  const consultant = await creerMembre({ role: "consultant" });
  await seConnecter(page, consultant);
  await expect(page.getByRole("link", { name: "Utilisateurs" })).toHaveCount(0);
  await page.goto("/espace/utilisateurs");
  await expect(page).toHaveURL(/\/espace$/);
});

test("invitation par e-mail, activation, puis désactivation pendant une session ouverte", async ({ page, browser }) => {
  const admin = await creerMembre({ role: "admin", nom: "Admin Invitante" });
  await seConnecter(page, admin);
  await page.getByRole("link", { name: "Utilisateurs" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Utilisateurs");

  const email = `test-membre-invite-${randomUUID().slice(0, 8)}@exemple.org`;
  await page.getByLabel("Nom", { exact: true }).fill("Consultante Invitée");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Rôle").selectOption("consultant");
  await page.getByRole("button", { name: "Envoyer l’invitation", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(`Invitation envoyée à ${email}`);
  const ligne = page.getByRole("row").filter({ hasText: email });
  await expect(ligne).toContainText("Invitation en attente");

  // Les boutons réactivés après un envoi finissent leur transition (opacité) avant la mesure des contrastes.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);

  // La personne invitée active son compte dans un autre navigateur.
  const autre = await browser.newContext();
  const invitee = await autre.newPage();
  await invitee.goto(await dernierLien(email));
  await expect(invitee).toHaveURL(/\/espace\/mot-de-passe$/);
  await invitee.getByLabel("Nouveau mot de passe").fill("mot-de-passe-invitee");
  await invitee.getByLabel("Confirmer le mot de passe").fill("mot-de-passe-invitee");
  await invitee.getByRole("button", { name: "Enregistrer le mot de passe" }).click();
  await expect(invitee.getByRole("heading", { level: 1 })).toHaveText("Bonjour, Consultante Invitée");

  await page.reload();
  await expect(ligne).toContainText("Actif");

  // Désactivation : la session ouverte ne donne plus accès.
  page.once("dialog", (d) => d.accept());
  await ligne.getByRole("button", { name: "Désactiver" }).click();
  await expect(ligne).toContainText("Désactivé");
  await invitee.reload();
  await expect(invitee).toHaveURL(/\/espace\/connexion$/);
  await autre.close();
});

test("un administrateur ne peut pas se désactiver lui-même", async ({ page }) => {
  const admin = await creerMembre({ role: "admin", nom: "Admin Prudent" });
  await seConnecter(page, admin);
  await page.goto("/espace/utilisateurs");
  const ligne = page.getByRole("row").filter({ hasText: admin.email });
  page.once("dialog", (d) => d.accept());
  await ligne.getByRole("button", { name: "Désactiver" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "propre compte" })).toBeVisible();
  await expect(ligne).toContainText("Actif");
});

test("Mon compte : le nouveau nom apparaît dans l'en-tête", async ({ page }) => {
  const membre = await creerMembre({ role: "consultant", nom: "Nom Initial" });
  await seConnecter(page, membre);
  await page.getByRole("link", { name: "Mon compte" }).click();
  await page.getByLabel("Nom", { exact: true }).fill("Nom Modifié");
  await page.getByRole("button", { name: "Enregistrer le nom" }).click();
  await expect(page.getByRole("status")).toContainText("Nom enregistré");
  await expect(page.getByRole("banner")).toContainText("Nom Modifié");
  // Les boutons réactivés après un envoi finissent leur transition (opacité) avant la mesure des contrastes.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test("invitation d'un compte client rattaché à une institution", async ({ page }) => {
  const admin = await creerMembre({ role: "admin", nom: "Admin Invitante" });
  const consultant = await creerMembre({ role: "consultant" });
  const { institution } = await creerMissionDeTest({ consultant: consultant.id });
  const nomInstitution = (await admin.client.from("institutions").select("nom").eq("id", institution).single()).data!.nom as string;
  await seConnecter(page, admin);
  await page.goto("/espace/utilisateurs");

  const email = `test-membre-client-${randomUUID().slice(0, 8)}@exemple.org`;
  await page.getByLabel("Nom", { exact: true }).fill("Directrice Cliente");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Rôle").selectOption("client");
  const choixInstitution = page.getByLabel("Institution");
  await expect(choixInstitution).toBeVisible();

  // Sans institution : erreur reliée au champ.
  await page.getByRole("button", { name: "Envoyer l’invitation", exact: true }).click();
  await expect(page.getByText("Choisissez l’institution de ce compte client.").first()).toBeVisible();
  await expect(choixInstitution).toHaveAttribute("aria-invalid", "true");

  await choixInstitution.selectOption({ label: nomInstitution });
  await page.getByRole("button", { name: "Envoyer l’invitation", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(`Invitation envoyée à ${email}`);

  const clients = page.getByRole("region", { name: "Comptes clients" });
  const ligne = clients.getByRole("row").filter({ hasText: email });
  await expect(ligne).toContainText(nomInstitution);
  await expect(ligne).toContainText("Invitation en attente");
  await expect(ligne.getByRole("button", { name: /Passer administrateur|Passer consultant/ })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Équipe" }).getByRole("row").filter({ hasText: email })).toHaveCount(0);

  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test("une requête forgée de changement de rôle d'un client affiche un message lisible", async ({ page }) => {
  const admin = await creerMembre({ role: "admin", nom: "Admin Vigilante" });
  const consultant = await creerMembre({ role: "consultant", nom: "Consultant Cible" });
  const { institution } = await creerMissionDeTest({ consultant: consultant.id });
  const client = await creerMembre({ role: "client", nom: "Client Forgé", institution });
  await seConnecter(page, admin);
  await page.goto("/espace/utilisateurs");
  const ligne = page.getByRole("region", { name: "Équipe" }).getByRole("row").filter({ hasText: consultant.email });
  // Page hydratée d'abord : sinon le clic soumet le formulaire sans JavaScript, ou React remet l'identifiant d'origine.
  await page.waitForLoadState("networkidle");
  // Le formulaire de la ligne est rejoué sur le compte client.
  await ligne.locator('input[name="id"]').evaluate((e, id) => ((e as HTMLInputElement).value = id), client.id);
  await ligne.getByRole("button", { name: "Passer administrateur" }).click();
  const alerte = ligne.getByRole("alert");
  await expect(alerte).toBeVisible();
  await expect(alerte).not.toContainText("messages.");
  await expect(alerte).not.toContainText("_");
});
