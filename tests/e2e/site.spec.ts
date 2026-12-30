import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const PAGES = ["/", "/agence", "/poles", "/methode", "/formules", "/contact", "/diagnostic-express", "/mentions-legales", "/confidentialite"];
let baseJoignableEnCache: Promise<boolean> | undefined;

/** Vrai si Supabase est configuré (.env.local) ET répond. */
function baseJoignable(): Promise<boolean> {
  baseJoignableEnCache ??= (async () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const cle = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !cle) return false;
    try {
      const r = await fetch(`${url}/rest/v1/parametres_site?select=id`, {
        headers: { apikey: cle, Authorization: `Bearer ${cle}` },
        signal: AbortSignal.timeout(3000),
      });
      return r.ok;
    } catch {
      return false;
    }
  })();
  return baseJoignableEnCache;
}

async function remplirDemande(page: Page) {
  await page.getByLabel("Nom de la structure").fill("Institut de test");
  await page.getByLabel("Nom et prénom").fill("Personne Test");
  await page.getByLabel("Fonction").fill("Chargée de communication");
  await page.getByLabel("Adresse e-mail").fill("e2e@exemple.org");
  await page.getByLabel("Téléphone").fill("+237 600 00 00 00");
  await page.getByLabel("Votre besoin").fill("Nous voulons faire le point sur notre site et nos réseaux.");
  await page.getByLabel(/J’accepte que ces informations/).check();
}

for (const chemin of PAGES) {
  test(`${chemin} répond et n'a aucune violation d'accessibilité grave`, async ({ page }) => {
    const reponse = await page.goto(chemin);
    expect(reponse?.status()).toBe(200);
    // Les boutons réactivés après un envoi finissent leur transition (opacité) avant la mesure des contrastes.
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const graves = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(graves.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });

  test(`${chemin} envoie les en-têtes de sécurité et ne les enfreint pas`, async ({ page }) => {
    const refus: string[] = [];
    page.on("console", (m) => {
      if (/content security policy/i.test(m.text())) refus.push(m.text());
    });
    const reponse = await page.goto(chemin);
    await page.waitForLoadState("networkidle");
    const entetes = reponse!.headers();
    expect(entetes["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(entetes["x-content-type-options"]).toBe("nosniff");
    expect(entetes["x-powered-by"]).toBeUndefined();
    expect(refus).toEqual([]);
  });

  test(`${chemin} ne déborde pas à 360 px`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(chemin);
    const largeur = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(largeur).toBeLessThanOrEqual(360);
  });
}

test("l'accueil affiche le slogan et la signature exacts", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Le savoir au service de la transformation");
  await expect(page.getByText("Conseiller aujourd’hui, valoriser demain.").first()).toBeVisible();
});

test("l'accueil et l'agence disent ce que l'intelligence artificielle ne remplace pas", async ({ page }) => {
  await page.goto("/");
  const section = page.getByRole("region", { name: "Ce que l’intelligence artificielle ne remplace pas" });
  await expect(section.getByRole("listitem")).toHaveCount(4);
  for (const point of ["Comprendre le système", "Vérifier avant de diffuser", "Protéger les données", "Laisser l’équipe autonome"]) {
    await expect(section.getByRole("heading", { name: point, level: 3 })).toBeVisible();
  }
  await page.goto("/agence");
  await expect(page.getByText(/À l’heure où l’intelligence artificielle produit des contenus en quelques secondes/)).toBeVisible();
});

test("à 360 px, le menu s'ouvre et mène à Notre méthode", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Ouvrir le menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Notre méthode" }).click();
  await expect(page).toHaveURL(/\/methode$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Notre méthode");
});

test("au clavier, le lien d'évitement apparaît puis mène au contenu", async ({ page }) => {
  await page.goto("/agence");
  await page.keyboard.press("Tab");
  const lien = page.getByRole("link", { name: "Aller au contenu" });
  await expect(lien).toBeFocused();
  await expect(lien).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#contenu$/);
});

test("un formulaire vide affiche les erreurs, reliées à leurs champs", async ({ page }) => {
  await page.goto("/contact");
  await page.getByRole("button", { name: "Envoyer la demande" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "La demande n’a pas été envoyée" })).toBeFocused();
  const email = page.getByLabel("Adresse e-mail");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveAccessibleDescription("Indiquez une adresse e-mail valide.");
});

test("le pôle est présélectionné depuis la page des pôles", async ({ page }) => {
  await page.goto("/contact?pole=formation");
  await expect(page.getByLabel("Pôle concerné")).toHaveValue("formation");
});

test("un envoi en moins de 3 s est traité comme un robot : accusé affiché, rien d'enregistré", async ({ page }) => {
  await page.goto("/contact");
  await remplirDemande(page);
  await page.getByRole("button", { name: "Envoyer la demande" }).click();
  // Sans base configurée, seul le filtre anti-robots peut produire cet accusé.
  await expect(page.getByRole("status")).toContainText("Demande bien reçue");
});

test("sans base joignable, l'envoi signale l'incident et conserve la saisie", async ({ page }) => {
  test.skip(await baseJoignable(), "La base répond : voir le test d'enregistrement.");
  await page.goto("/contact");
  await remplirDemande(page);
  await page.waitForTimeout(3200);
  await page.getByRole("button", { name: "Envoyer la demande" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "La demande n’a pas été envoyée" })).toContainText(
    "Un incident technique a empêché l’envoi.",
  );
  await expect(page.getByLabel("Nom de la structure")).toHaveValue("Institut de test");
  await expect(page.getByLabel(/J’accepte que ces informations/)).toBeChecked();
});

test("avec la base, une demande valide est enregistrée et l'accusé s'affiche", async ({ page }) => {
  test.skip(!(await baseJoignable()), "Supabase local non configuré ou injoignable (.env.local).");
  await page.goto("/contact");
  await remplirDemande(page);
  await page.waitForTimeout(3200);
  await page.getByRole("button", { name: "Envoyer la demande" }).click();
  await expect(page.getByRole("status")).toContainText("Demande bien reçue");
  await expect(page.getByRole("status")).toBeFocused();
});

test("aucun tarif n'est affiché tant que l'affichage n'est pas activé", async ({ page }) => {
  await page.goto("/formules");
  await expect(page.locator("main")).not.toContainText("FCFA");
});

test("le sitemap liste les sept pages publiques et robots.txt protège /espace", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap.match(/<loc>/g)).toHaveLength(7);
  for (const p of ["/agence", "/poles", "/methode", "/formules", "/contact", "/diagnostic-express"]) expect(sitemap).toContain(`${p}</loc>`);
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /espace");
  expect(robots).toContain("/sitemap.xml");
});

test("le focus clavier est nettement visible sur les boutons et les champs", async ({ page }) => {
  await page.goto("/contact");
  const cibles = [page.getByLabel("Nom de la structure"), page.getByRole("button", { name: "Envoyer la demande" })];
  for (const cible of cibles) {
    await cible.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(cible).toBeFocused();
    const contour = () =>
      cible.evaluate((el) => {
        const s = getComputedStyle(el);
        return `${s.outlineStyle} ${parseFloat(s.outlineWidth)} ${s.outlineColor}`;
      });
    // Les composants animent leurs couleurs : on attend la fin de la transition.
    // Bleu foncé de la charte (#4a6ca6), 3 px : contraste ≥ 3:1 sur blanc et sur crème.
    await expect.poll(contour).toBe("solid 3 rgb(74, 108, 166)");
  }
});
