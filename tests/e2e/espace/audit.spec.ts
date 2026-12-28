import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { creerMissionDeTest } from "../../db/fabriques";
import { creerMembre, seConnecter } from "../comptes";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

async function verifierAccessibilite(page: Page) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.setViewportSize({ width: 1280, height: 800 });
}

test("audit : observation, capture, modification, suppression, mission close", async ({ browser }) => {
  test.setTimeout(180_000);
  const admin = await creerMembre({ role: "admin", nom: "Admin Audit" });
  const a = await creerMembre({ role: "consultant", nom: "Consultante Audit" });
  const b = await creerMembre({ role: "consultant", nom: "Consultant Tiers" });
  const { mission } = await creerMissionDeTest({ consultant: a.id });

  const page = await (await browser.newContext()).newPage();
  await seConnecter(page, a);
  await page.goto(`/espace/missions/${mission}`);
  await page.getByRole("navigation", { name: "Sections de la mission" }).getByRole("link", { name: "Audit" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([/conditions de production/i, /communication émise/i, /communication reçue/i]);
  await expect(page.getByRole("heading", { level: 3 }).first()).toHaveText("Propriétaires et accès");
  await verifierAccessibilite(page);

  // Une observation sur « Rythme de publication ».
  const rythme = page.getByRole("region", { name: "Rythme de publication" });
  await rythme.getByRole("button", { name: "Ajouter une observation" }).click();
  await rythme.getByRole("radio", { name: "Fait observé" }).check();
  await rythme.getByLabel("Support").fill("Facebook");
  await rythme.getByLabel("Constat").fill("Trois publications en novembre, aucune en décembre.");
  await rythme.getByRole("button", { name: "Enregistrer l’observation" }).click();
  const carte = rythme.getByRole("article");
  await expect(carte).toContainText("Trois publications en novembre, aucune en décembre.");
  await expect(carte).toContainText("Fait observé");
  await expect(carte).toContainText("Facebook");
  await verifierAccessibilite(page);

  // Une capture valide, puis un faux PNG refusé.
  await carte.getByLabel("Fichier (PNG ou JPEG)").setInputFiles({ name: "capture.png", mimeType: "image/png", buffer: PNG });
  await carte.getByLabel("Légende").fill("Page Facebook, 3 décembre");
  await carte.getByRole("button", { name: "Joindre la capture" }).click();
  await expect(carte.getByRole("img", { name: "Page Facebook, 3 décembre" })).toHaveAttribute("src", /token=/);
  await carte.getByLabel("Fichier (PNG ou JPEG)").setInputFiles({ name: "faux.png", mimeType: "image/png", buffer: Buffer.from("ceci n'est pas une image") });
  await carte.getByRole("button", { name: "Joindre la capture" }).click();
  await expect(carte.getByRole("alert")).toHaveText("Seules les images PNG ou JPEG sont acceptées.");
  await expect(carte.getByRole("img")).toHaveCount(1);
  // L’image vient du stockage : elle doit se charger malgré les règles de sécurité de la page.
  await expect.poll(() => carte.getByRole("img").evaluate((i) => (i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

  // Une capture trop lourde, même après réduction, est refusée avec un message clair (pas d'écran d'erreur).
  await carte.getByLabel("Fichier (PNG ou JPEG)").setInputFiles({ name: "lourde.png", mimeType: "image/png", buffer: Buffer.alloc(5 * 1024 * 1024, 1) });
  await carte.getByRole("button", { name: "Joindre la capture" }).click();
  await expect(carte.getByRole("alert")).toHaveText("La capture dépasse 4 Mo.");
  await expect(carte.getByRole("img")).toHaveCount(1);

  // Modification du constat.
  await carte.getByRole("button", { name: "Modifier" }).click();
  await carte.getByLabel("Constat").fill("Trois publications en novembre ; la dernière date du 28.");
  await carte.getByRole("button", { name: "Enregistrer l’observation" }).click();
  await expect(carte).toContainText("Trois publications en novembre ; la dernière date du 28.");

  // Reclassement sous un autre critère du même niveau, captures comprises.
  await carte.getByRole("button", { name: "Modifier" }).click();
  await carte.getByLabel("Critère").selectOption({ label: "Fraîcheur" });
  await carte.getByRole("button", { name: "Enregistrer l’observation" }).click();
  const fraicheur = page.getByRole("region", { name: "Fraîcheur" });
  await expect(fraicheur.getByRole("article")).toContainText("la dernière date du 28.");
  await expect(fraicheur.getByRole("img", { name: "Page Facebook, 3 décembre" })).toBeVisible();
  await expect(rythme.getByRole("article")).toHaveCount(0);

  // Le journal de la mission le dit, sans le contenu.
  await page.getByRole("navigation", { name: "Sections de la mission" }).getByRole("link", { name: "Suivi" }).click();
  await expect(page.getByRole("list", { name: "Journal" })).toContainText("Observation ajoutée (niveau 2)");
  await expect(page.getByRole("list", { name: "Journal" })).toContainText("Capture jointe (niveau 2)");

  // Suppression d'une seconde observation, hors grille.
  await page.goto(`/espace/missions/${mission}/audit`);
  const hors = page.getByRole("region", { name: "Hors grille" }).first();
  await hors.getByRole("button", { name: "Ajouter une observation" }).click();
  await hors.getByRole("radio", { name: "Déclaration" }).check();
  await hors.getByLabel("Support").fill("Entretien");
  await hors.getByLabel("Constat").fill("Le directeur dit valider chaque publication.");
  await hors.getByRole("button", { name: "Enregistrer l’observation" }).click();
  const aSupprimer = hors.getByRole("article");
  await expect(aSupprimer).toContainText("Déclaration");
  await aSupprimer.getByRole("button", { name: "Supprimer l’observation" }).click();
  await aSupprimer.getByRole("button", { name: "Confirmer la suppression" }).click();
  await expect(hors.getByRole("article")).toHaveCount(0);

  // Mission close : lecture seule.
  expect((await admin.client.from("missions").update({ etat: "terminee" }).eq("id", mission).select("id")).data).toHaveLength(1);
  await page.reload();
  await expect(page.getByText("Lecture seule : mission close.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ajouter une observation" })).toHaveCount(0);
  await expect(page.getByRole("img", { name: "Page Facebook, 3 décembre" })).toBeVisible();
  await verifierAccessibilite(page);

  // Un autre consultant ne voit rien.
  const pageB = await (await browser.newContext()).newPage();
  await seConnecter(pageB, b);
  await pageB.goto(`/espace/missions/${mission}/audit`);
  await expect(pageB.getByRole("heading", { level: 1 })).toHaveText("Introuvable");
});

test("après une suppression, le message est annoncé et le focus replacé ; erreurs de capture à côté du champ", async ({ browser }) => {
  const a = await creerMembre({ role: "consultant", nom: "Consultante Focus" });
  const { mission } = await creerMissionDeTest({ consultant: a.id });
  expect((await a.client.from("observations").insert({ mission_id: mission, niveau: 1, observe_le: "2026-12-01", nature: "fait_observe", support: "Site web", constat: "Constat à supprimer." })).error).toBeNull();
  const page = await (await browser.newContext()).newPage();
  await seConnecter(page, a);
  await page.goto(`/espace/missions/${mission}/audit`);
  const hors = page.getByRole("region", { name: "Hors grille" }).first();
  const carte = hors.getByRole("article");

  // Date future : l'erreur est à côté du champ, reliée à lui.
  await carte.getByLabel("Fichier (PNG ou JPEG)").setInputFiles({ name: "capture.png", mimeType: "image/png", buffer: PNG });
  await carte.getByLabel("Date de la capture").fill("2999-01-01");
  await carte.getByRole("button", { name: "Joindre la capture" }).click();
  await expect(carte.getByLabel("Date de la capture")).toHaveAccessibleDescription("Indiquez une date qui n’est pas dans le futur.");

  // Capture jointe puis retirée : message annoncé, focus sur « Joindre la capture ».
  await carte.getByLabel("Date de la capture").fill("2026-12-01");
  await carte.getByRole("button", { name: "Joindre la capture" }).click();
  await expect(carte.getByRole("img")).toHaveCount(1);
  await carte.getByRole("button", { name: "Retirer la capture" }).click();
  await carte.getByRole("button", { name: "Confirmer le retrait" }).click();
  await expect(carte.getByRole("img")).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Capture retirée." })).toBeVisible();
  await expect(carte.getByRole("button", { name: "Joindre la capture" })).toBeFocused();

  // Le même message, une seconde fois de suite, est de nouveau annoncé : la zone se vide puis se remplit.
  await page.evaluate(() => {
    const zone = [...document.querySelectorAll('[role="status"]')].find((e) => e.textContent === "Capture retirée.")!;
    const vus: string[] = [];
    new MutationObserver(() => vus.push(zone.textContent ?? "")).observe(zone, { childList: true, characterData: true, subtree: true });
    (window as unknown as { vus: string[] }).vus = vus;
  });
  await carte.getByLabel("Fichier (PNG ou JPEG)").setInputFiles({ name: "capture.png", mimeType: "image/png", buffer: PNG });
  await carte.getByLabel("Date de la capture").fill("2026-12-01");
  await carte.getByRole("button", { name: "Joindre la capture" }).click();
  await expect(carte.getByRole("img")).toHaveCount(1);
  await carte.getByRole("button", { name: "Retirer la capture" }).click();
  await carte.getByRole("button", { name: "Confirmer le retrait" }).click();
  await expect(carte.getByRole("img")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => (window as unknown as { vus: string[] }).vus)).toEqual(expect.arrayContaining(["", "Capture retirée."]));

  // Observation supprimée : message annoncé, focus sur le titre de sa section.
  await carte.getByRole("button", { name: "Supprimer l’observation" }).click();
  await carte.getByRole("button", { name: "Confirmer la suppression" }).click();
  await expect(hors.getByRole("article")).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Observation supprimée." })).toBeVisible();
  await expect(hors.getByRole("heading", { name: "Hors grille" })).toBeFocused();
});
