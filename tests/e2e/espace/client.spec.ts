import { expect, test } from "@playwright/test";
import { avecPostgresLocal } from "../../db/client";
import { creerMissionDeTest } from "../../db/fabriques";
import { deposerVersion, jourDouala, mettreADisposition, prevoirAction, recommander } from "../../db/fabriques-client";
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

test("le client suit son plan et télécharge sa version", async ({ page }) => {
  const a = await creerMembre({ role: "consultant" });
  const { mission, institution } = await creerMissionDeTest({ consultant: a.id });
  const autre = await creerMissionDeTest({ consultant: a.id });
  const cachee = (await avecPostgresLocal((pg) =>
    pg.query("insert into public.missions (institution_id, titre, consultant_id) values ($1, 'Mission cachée', $2) returning id", [institution, a.id]),
  )).rows[0].id as string;
  await avecPostgresLocal((pg) => pg.query("update public.missions set visible_client = true, titre = 'Audit du site public' where id = any($1::uuid[])", [[mission, autre.mission]]));
  const seul = await recommander(a, mission, { intitule: "Nommer un responsable du site", effet: "fort", description: "Note interne à ne pas montrer" });
  await recommander(a, mission, { intitule: "Voter un budget annuel", effet: "fort", depend: true });
  await prevoirAction(a, seul, { intitule: "Rédiger la fiche de poste", echeance: jourDouala(-1) });
  await prevoirAction(a, seul, { intitule: "Désigner la personne", echeance: jourDouala(5), statut: "faite" });
  const v1 = await deposerVersion(a, mission, 1);
  const c = await creerMembre({ role: "client", institution });

  await seConnecterClient(page, c);
  const carte = page.getByRole("article", { name: "Audit du site public" });
  await expect(carte).toContainText("En cours");
  await expect(carte).toContainText("Plan d’action disponible avec le rapport.");
  await expect(carte).not.toContainText("action faite");
  await expect(page.getByRole("article")).toHaveCount(1);

  await carte.getByRole("link", { name: "Voir la mission" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Audit du site public" })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("Aucun rapport n’est encore disponible.");
  await expect(page.getByRole("main")).toContainText("Le plan d’action sera disponible avec le rapport.");
  const urlMission = page.url();

  await mettreADisposition(a, v1.id);
  await page.goto("/espace/client");
  await expect(carte).toContainText("1 action faite sur 2");
  await expect(carte).toContainText("1 en retard");
  await expect(carte).toContainText("1 rapport disponible");

  await page.goto(urlMission);
  const lien = page.getByRole("link", { name: "Télécharger la version 1 (PDF)" });
  const reponse = await page.request.get((await lien.getAttribute("href"))!);
  expect(reponse.status()).toBe(200);
  expect((await reponse.body()).subarray(0, 4).toString()).toBe("%PDF");
  await expect(page.getByRole("heading", { level: 3, name: "Actions que le service peut conduire seul" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "Actions qui demandent une décision de la direction" })).toBeVisible();
  const tableau = page.getByRole("table", { name: "Nommer un responsable du site" });
  for (const colonne of ["Action", "Responsable", "Échéance", "Indicateur", "Statut"]) {
    await expect(tableau.getByRole("columnheader", { name: colonne })).toBeVisible();
  }
  await expect(tableau.getByRole("row", { name: /Rédiger la fiche de poste/ })).toContainText("En retard");
  await expect(tableau.getByRole("row", { name: /Désigner la personne/ })).toContainText("Faite");
  await expect(tableau.getByRole("row", { name: /Désigner la personne/ })).not.toContainText("En retard");
  await expect(page.getByRole("region", { name: "Voter un budget annuel" })).toContainText("Aucune action prévue.");
  await expect(page.getByRole("main")).not.toContainText("Note interne");

  // À 360 px, le tableau défile au clavier (zone focalisable).
  await page.setViewportSize({ width: 360, height: 800 });
  const zone = page.getByRole("group", { name: "Nommer un responsable du site" });
  await zone.focus();
  await expect(zone).toBeFocused();
  await page.keyboard.press("ArrowRight", { delay: 50 });
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => zone.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  await page.setViewportSize({ width: 1280, height: 800 });

  await avecPostgresLocal((pg) => pg.query("update public.missions set etat = 'terminee', cloturee_le = now() where id = $1", [mission]));
  await page.reload();
  await expect(page.getByRole("main")).toContainText("Suivi terminé le");
  await expect(page.getByRole("main")).not.toContainText("En retard");
  await page.goto("/espace/client");
  await expect(carte).toContainText("Terminée");
  await expect(carte).not.toContainText("en retard");

  for (const id of [cachee, autre.mission, "pas-un-identifiant"]) {
    await page.goto(`/espace/client/missions/${id}`);
    await expect(page.getByRole("heading", { level: 1, name: "Introuvable" }), id).toBeVisible();
  }
});

test("téléchargement signé au clic, institution affichée, plan vide et liens distincts", async ({ page, browser }) => {
  const a = await creerMembre({ role: "consultant" });
  const { mission, institution } = await creerMissionDeTest({ consultant: a.id });
  const seconde = (await avecPostgresLocal((pg) =>
    pg.query("insert into public.missions (institution_id, titre, consultant_id, visible_client) values ($1, 'Audit des réseaux', $2, true) returning id", [institution, a.id]),
  )).rows[0].id as string;
  await avecPostgresLocal((pg) => pg.query("update public.missions set visible_client = true, titre = 'Audit du site public' where id = $1", [mission]));
  await recommander(a, mission, { intitule: "Nommer un responsable du site", effet: "fort" });
  const v1 = await deposerVersion(a, mission, 1);
  await mettreADisposition(a, v1.id);
  const c = await creerMembre({ role: "client", institution });

  await seConnecterClient(page, c);
  await expect(page.getByRole("main")).toContainText(await nomInstitution(mission));
  const carte = page.getByRole("article", { name: "Audit du site public" });
  await expect(carte).toContainText("Aucune action prévue.");
  await expect(carte).not.toContainText("0 action");
  await expect(page.getByRole("link", { name: "Voir la mission « Audit du site public »" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Voir la mission « Audit des réseaux »" })).toBeVisible();
  expect(seconde).toBeTruthy();

  await carte.getByRole("link", { name: /Voir la mission/ }).click();
  const lien = page.getByRole("link", { name: "Télécharger la version 1 (PDF)" });
  const adresse = (await lien.getAttribute("href"))!;
  expect(adresse).toBe(`/espace/client/missions/${mission}/rapports/${v1.id}`);
  const reponse = await page.request.get(adresse);
  expect(reponse.status()).toBe(200);
  expect(reponse.headers()["content-type"]).toContain("application/pdf");

  // Un autre client n'obtient pas le PDF : il est renvoyé vers une page « Introuvable ».
  const autre = await creerMissionDeTest({ consultant: a.id });
  const c2 = await creerMembre({ role: "client", institution: autre.institution });
  const page2 = await (await browser.newContext()).newPage();
  await seConnecterClient(page2, c2);
  const refus = await page2.request.get(adresse, { maxRedirects: 0 });
  expect(refus.status()).toBe(303);
  await page2.goto(adresse);
  await expect(page2.getByRole("heading", { level: 1, name: "Introuvable" })).toBeVisible();

  // Un membre de l'équipe (consultant) n'obtient pas le fichier par cette adresse : il est renvoyé vers son espace.
  const pageEquipe = await (await browser.newContext()).newPage();
  await seConnecter(pageEquipe, a);
  const parEquipe = await pageEquipe.request.get(adresse, { maxRedirects: 0 });
  expect(parEquipe.status()).toBeGreaterThanOrEqual(300);
  expect(parEquipe.status()).toBeLessThan(400);
  expect(parEquipe.headers()["location"]).toMatch(/\/espace$/);

  // Retirée par l'équipe, la version n'est plus servie : retour sur la page de la mission, avec un message.
  await avecPostgresLocal((pg) => pg.query("delete from public.rapports_client where rapport_id = $1", [v1.id]));
  const apresRetrait = await page.request.get(adresse, { maxRedirects: 0 });
  expect(apresRetrait.status()).toBe(303);
  expect(apresRetrait.headers()["content-type"] ?? "").not.toContain("application/pdf");
  await page.goto(adresse);
  await expect(page).toHaveURL(new RegExp(`/espace/client/missions/${mission}\\?version=indisponible$`));
  await expect(page.getByRole("heading", { level: 1, name: "Audit du site public" })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "plus disponible" })).toHaveText("Cette version n’est plus disponible. Les versions que vous pouvez télécharger sont listées ci-dessous.");
});
