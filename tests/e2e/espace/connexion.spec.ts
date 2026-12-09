import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { creerMembre, seConnecter } from "../comptes";
import { dernierLien, viderBoite } from "../mailpit";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function verifierAccessibilite(page: Page) {
  // Les boutons réactivés après un envoi finissent leur transition (opacité) avant la mesure des contrastes.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 800 });
  const debordement = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(debordement).toBe(false);
  await page.setViewportSize({ width: 1280, height: 800 });
}

test("sans session, l'espace renvoie vers la connexion", async ({ page }) => {
  await page.goto("/espace");
  await expect(page).toHaveURL(/\/espace\/connexion$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Connexion à l’espace agence");
  await verifierAccessibilite(page);
});

test("mauvais mot de passe et adresse inconnue donnent le même message", async ({ page }) => {
  const membre = await creerMembre({ role: "consultant" });
  const messages: string[] = [];
  for (const [email, motDePasse] of [
    [membre.email, "mauvais-mot-de-passe"],
    ["personne-inconnue@exemple.org", "mauvais-mot-de-passe"],
  ]) {
    await page.goto("/espace/connexion");
    await page.getByLabel("Adresse e-mail").fill(email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(motDePasse);
    await page.getByRole("button", { name: "Se connecter" }).click();
    const alerte = page.getByRole("alert").filter({ hasText: "incorrect" });
    await expect(alerte).toBeVisible();
    messages.push((await alerte.textContent()) ?? "");
  }
  expect(messages[0]).toBe(messages[1]);
});

test("connexion, cookie de session protégé, puis déconnexion", async ({ page, context }) => {
  const membre = await creerMembre({ role: "consultant", nom: "Awa Consultante" });
  await seConnecter(page, membre);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bonjour, Awa Consultante");

  const cookies = await context.cookies();
  const session = cookies.filter((c) => c.name.startsWith("sb-"));
  expect(session.length).toBeGreaterThan(0);
  for (const c of session) expect(c.httpOnly).toBe(true);

  await verifierAccessibilite(page);

  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page).toHaveURL(/\/espace\/connexion$/);
  await page.goto("/espace");
  await expect(page).toHaveURL(/\/espace\/connexion$/);
});

test("mot de passe oublié : lien par e-mail, nouveau mot de passe, lien inutilisable ensuite", async ({ page }) => {
  const membre = await creerMembre({ role: "consultant", nom: "Oublieuse" });
  await viderBoite(membre.email);

  await page.goto("/espace/connexion");
  await page.getByRole("link", { name: "Mot de passe oublié ?" }).click();
  await expect(page).toHaveURL(/\/espace\/mot-de-passe-oublie$/);
  await verifierAccessibilite(page);
  await page.getByLabel("Adresse e-mail").fill(membre.email);
  await page.getByRole("button", { name: "Recevoir le lien" }).click();
  await expect(page.getByRole("status")).toContainText("Si un compte existe pour cette adresse");

  const lien = await dernierLien(membre.email);
  await page.goto(lien);
  await expect(page).toHaveURL(/\/espace\/mot-de-passe$/);
  const nouveau = "un-nouveau-mot-de-passe";
  await page.getByLabel("Nouveau mot de passe").fill(nouveau);
  await page.getByLabel("Confirmer le mot de passe").fill(nouveau);
  await page.getByRole("button", { name: "Enregistrer le mot de passe" }).click();
  await expect(page).toHaveURL(/\/espace$/);

  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await seConnecter(page, { email: membre.email, motDePasse: nouveau });

  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await page.goto(lien);
  await expect(page).toHaveURL(/\/espace\/lien-expire$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ce lien n’est plus valable");
  await verifierAccessibilite(page);
});
