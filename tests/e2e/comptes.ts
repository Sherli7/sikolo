import { expect, type Page } from "@playwright/test";
import { creerMembre, type MembreDeTest, type RoleMembre } from "../db/comptes";

export { creerMembre, type MembreDeTest, type RoleMembre };

/** Connexion par le formulaire de l'espace. */
export async function seConnecter(page: Page, membre: Pick<MembreDeTest, "email" | "motDePasse">) {
  await page.goto("/espace/connexion");
  await page.getByLabel("Adresse e-mail").fill(membre.email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(membre.motDePasse);
  await page.getByRole("button", { name: "Se connecter" }).click();
  // Délai long : la première connexion après le démarrage du serveur est lente sur ce poste.
  await expect(page).toHaveURL(/\/espace$/, { timeout: 30_000 });
}

/** Connexion d'un compte client : il arrive dans son espace. */
export async function seConnecterClient(page: Page, membre: Pick<MembreDeTest, "email" | "motDePasse">) {
  await page.goto("/espace/connexion");
  await page.getByLabel("Adresse e-mail").fill(membre.email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(membre.motDePasse);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/espace\/client$/, { timeout: 30_000 });
}
