import { expect, test } from "@playwright/test";
import { avecPostgresLocal } from "../../db/client";
import { creerMissionDeTest } from "../../db/fabriques";
import { creerMembre, seConnecter, seConnecterClient } from "../comptes";

const nomInstitution = (mission: string) =>
  avecPostgresLocal(async (pg) => (await pg.query("select i.nom from public.institutions i join public.missions m on m.institution_id = i.id where m.id = $1", [mission])).rows[0].nom as string);

test("un client connecté arrive dans son espace et ne voit pas celui de l'équipe", async ({ page }) => {
  const consultant = await creerMembre({ role: "consultant" });
  const { mission, institution } = await creerMissionDeTest({ consultant: consultant.id });
  const c = await creerMembre({ role: "client", institution, nom: "Cliente Espace" });

  await seConnecterClient(page, c);
  await expect(page.getByRole("heading", { level: 1, name: "Vos missions" })).toBeVisible();
  const entete = page.getByRole("banner");
  await expect(entete).toContainText("Connecté·e : Cliente Espace");
  await expect(entete).toContainText(await nomInstitution(mission));
  const nav = page.getByRole("navigation", { name: "Espace client" });
  await expect(nav.getByRole("link", { name: "Mes missions" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Mon compte" })).toBeVisible();
  await expect(nav.getByRole("link")).toHaveCount(2);

  for (const chemin of ["/espace/missions", "/espace", "/espace/utilisateurs", `/espace/missions/${mission}`, "/espace/mon-compte"]) {
    await page.goto(chemin);
    await expect(page, chemin).toHaveURL(/\/espace\/client$/);
  }
});

test("un membre de l'équipe qui ouvre l'espace client revient au sien", async ({ page }) => {
  const consultant = await creerMembre({ role: "consultant" });
  await seConnecter(page, consultant);
  for (const chemin of ["/espace/client", "/espace/client/mon-compte"]) {
    await page.goto(chemin);
    await expect(page, chemin).toHaveURL(/\/espace$/);
  }
});

test("sans session, l'espace client mène à la connexion", async ({ page }) => {
  await page.goto("/espace/client");
  await expect(page).toHaveURL(/\/espace\/connexion$/);
});

test("le client change son mot de passe", async ({ page }) => {
  const consultant = await creerMembre({ role: "consultant" });
  const { institution } = await creerMissionDeTest({ consultant: consultant.id });
  const c = await creerMembre({ role: "client", institution });

  await seConnecterClient(page, c);
  await page.getByRole("link", { name: "Mon compte" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mon compte" })).toBeVisible();
  await expect(page.getByRole("main")).toContainText(c.email);
  const nouveau = "Nouveau-mot-de-passe-2027";
  await page.getByLabel("Nouveau mot de passe").fill(nouveau);
  await page.getByLabel("Confirmer le mot de passe").fill(nouveau);
  await page.getByRole("button", { name: "Enregistrer le mot de passe" }).click();
  await expect(page.getByRole("status")).toHaveText("Mot de passe enregistré.");

  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page).toHaveURL(/\/espace\/connexion$/);
  await seConnecterClient(page, { email: c.email, motDePasse: nouveau });
});
