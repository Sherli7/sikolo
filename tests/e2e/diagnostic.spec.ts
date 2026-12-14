import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Faux site lancé par playwright.config.ts. Au plus 4 analyses dans ce fichier : la limite est de 5 par visiteur et par heure.
const FAUX_SITE = "http://127.0.0.1:3201";

async function verifierAccessibilite(page: Page) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.setViewportSize({ width: 1280, height: 800 });
}

async function analyser(page: Page, adresse: string) {
  await page.goto("/diagnostic-express");
  await page.getByLabel("Adresse du site").fill(adresse);
  await page.getByRole("button", { name: "Analyser le site" }).click();
}

test("une analyse affiche les constats et mène à une demande de diagnostic préremplie", async ({ page }) => {
  await page.goto("/diagnostic-express");
  await expect(page.getByRole("heading", { level: 1, name: "Diagnostic express de votre site" })).toBeVisible();
  await verifierAccessibilite(page);

  await analyser(page, FAUX_SITE);
  const resultat = page.getByRole("heading", { level: 2, name: "Résultat pour 127.0.0.1:3201" });
  await expect(resultat).toBeFocused();
  const tableau = page.getByRole("table", { name: /Constats sur la page d’accueil/ });
  await expect(tableau).toContainText("Des icônes de réseaux ne mènent nulle part : Facebook.");
  await expect(tableau).toContainText("1 image sur 1 sans texte alternatif");
  await expect(tableau).toContainText("Un lien mène à une page introuvable : /absente.");
  await expect(tableau).toContainText("mesuré depuis l’Europe");
  await expect(tableau.getByRole("row").filter({ hasText: "Sécurité de la connexion" })).toContainText("Limite");
  await expect(tableau.getByRole("row").filter({ hasText: "Nom de l’institution" })).toContainText(
    "Le nom « Université d’exemple » n’apparaît qu’à un endroit lisible par une machine : le pied de page.",
  );
  const miseAJour = tableau.getByRole("row").filter({ hasText: "Mise à jour des contenus" });
  await expect(miseAJour).toContainText("Dernière publication du flux d’actualités le 10/08/2026");
  await expect(miseAJour).toContainText("Limite");
  await expect(page.getByRole("heading", { name: "Ce que ce diagnostic ne regarde pas" })).toBeVisible();

  const plan = page.getByRole("region", { name: "Comment un site institutionnel devrait se présenter" });
  for (const question of ["Où suis-je ?", "Que peut m’offrir ce site ?", "Qu’y a-t-il de neuf ?", "Quels chemins puis-je emprunter ?", "Ouverture et services"]) {
    await expect(plan.getByRole("heading", { level: 3, name: question })).toBeVisible();
  }
  await expect(plan.getByRole("listitem").filter({ hasText: "Plan du site" })).toContainText("Non relevé");
  await expect(plan.getByRole("listitem").filter({ hasText: "Réseaux sociaux" })).toContainText("À améliorer");
  await expect(plan.getByRole("listitem").filter({ hasText: "Présentation de l’institution" })).toContainText("Présent");
  await verifierAccessibilite(page);

  await page.getByRole("link", { name: "Demander un diagnostic" }).last().click();
  await expect(page).toHaveURL(/\/contact\?pole=audit&site=/);
  await expect(page.getByLabel("Pôle concerné")).toHaveValue("audit");
  await expect(page.getByLabel("Votre besoin")).toHaveValue("Site analysé : http://127.0.0.1:3201/");
});

test("les erreurs sont claires et reliées au champ", async ({ page }) => {
  await page.goto("/diagnostic-express");
  await page.getByRole("button", { name: "Analyser le site" }).click();
  const champ = page.getByLabel("Adresse du site");
  await expect(champ).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Saisissez l’adresse du site.")).toBeVisible();
  expect(await champ.getAttribute("aria-describedby")).toContain("erreur-adresse");

  await analyser(page, `${FAUX_SITE}/image`);
  await expect(page.getByRole("alert").filter({ hasText: "Cette adresse ne mène pas à une page web." })).toBeVisible();
});

test("un double clic ne produit qu'un résultat", async ({ page }) => {
  await page.goto("/diagnostic-express");
  await page.getByLabel("Adresse du site").fill(FAUX_SITE);
  await page.getByRole("button", { name: "Analyser le site" }).dblclick();
  await expect(page.getByRole("heading", { level: 2, name: "Résultat pour 127.0.0.1:3201" })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Analyser le site" })).toBeEnabled();
});

test("l'accueil, la méthode et le pied de page mènent au diagnostic express", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Faire un diagnostic express" }).click();
  await expect(page).toHaveURL(/\/diagnostic-express$/);
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Diagnostic express" })).toBeVisible();
  await page.goto("/methode");
  await expect(page.getByRole("link", { name: "Essayer le diagnostic express sur votre site" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name: /diagnostic express/i })).toHaveCount(0);
});
