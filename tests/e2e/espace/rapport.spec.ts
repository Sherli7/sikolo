import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { creerMissionDeTest } from "../../db/fabriques";
import { creerMembre, seConnecter } from "../comptes";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

async function verifierAccessibilite(page: Page) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.setViewportSize({ width: 1280, height: 800 });
}

test("rapport : vérification, rédaction, annexes, aperçu, version finale, envoi, mission close", async ({ browser }) => {
  test.setTimeout(240_000);
  const admin = await creerMembre({ role: "admin", nom: "Admin Rapport" });
  const a = await creerMembre({ role: "consultant", nom: "Consultante Rapport" });
  const { mission } = await creerMissionDeTest({ consultant: a.id });
  const jour = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Douala" }).format(new Date());

  const obs = await a.client.from("observations").insert({ mission_id: mission, niveau: 2, observe_le: jour, nature: "fait_observe", support: "Site web", constat: "Dernière actualité le 10 août." }).select("id").single();
  expect(obs.error).toBeNull();
  const chemin = `missions/${mission}/observations/${obs.data!.id}/${randomUUID()}.png`;
  expect((await a.client.storage.from("audit").upload(chemin, PNG, { contentType: "image/png" })).error).toBeNull();
  expect((await a.client.from("pieces_jointes").insert({ observation_id: obs.data!.id, chemin_stockage: chemin, legende: "Page d’accueil", capture_le: jour, type_mime: "image/png", taille: PNG.length })).error).toBeNull();
  const reco = await a.client.rpc("enregistrer_recommandation", { p_id: null, p_mission: mission, p_intitule: "Publier un calendrier", p_description: "", p_effet: "fort", p_effort: "faible", p_depend: false, p_observations: [obs.data!.id] });
  expect(reco.error).toBeNull();
  expect((await a.client.from("actions").insert({ recommandation_id: reco.data, intitule: "Rédiger le calendrier", responsable: "Chargée de communication", echeance: "2027-01-15", indicateur: "Une publication par semaine" })).error).toBeNull();

  const page = await (await browser.newContext()).newPage();
  await seConnecter(page, a);
  await page.goto(`/espace/missions/${mission}`);
  await page.getByRole("navigation", { name: "Sections de la mission" }).getByRole("link", { name: "Rapport" }).click();

  const verification = page.getByRole("list", { name: "Vérification avant version finale" });
  await expect(verification.getByRole("listitem").filter({ hasText: "synthèse" })).toContainText("À faire");
  const generer = page.getByRole("button", { name: "Générer la version finale" });
  await expect(generer).toBeDisabled();
  await verifierAccessibilite(page);

  await page.getByLabel("Synthèse").fill("La communication de l’institut est irrégulière ; un calendrier simple suffit à la relancer.");
  await page.getByRole("button", { name: "Enregistrer les textes" }).click();
  await expect(page.getByText("Textes enregistrés.")).toBeVisible();
  await expect(verification.getByRole("listitem").filter({ hasText: "synthèse" })).toContainText("Fait");
  await expect(verification.getByText("À faire")).toHaveCount(0);

  const annexes = page.getByRole("region", { name: "Annexes" });
  await annexes.getByRole("checkbox", { name: /Mettre en annexe/ }).check();
  await annexes.getByRole("button", { name: "Enregistrer le choix des annexes" }).click();
  await expect(annexes.getByText("Choix des annexes enregistré.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("region", { name: "Annexes" }).getByRole("checkbox", { name: /Mettre en annexe/ })).toBeChecked();

  const lienApercu = page.getByRole("link", { name: /Voir l’aperçu/ });
  await expect(lienApercu).toHaveAttribute("target", "_blank");
  const apercu = await page.request.get(`/espace/missions/${mission}/rapport/apercu`);
  expect(apercu.status()).toBe(200);
  expect(apercu.headers()["content-type"]).toContain("application/pdf");
  expect((await apercu.body()).subarray(0, 4).toString()).toBe("%PDF");

  await page.getByRole("button", { name: "Générer la version finale" }).click();
  await expect(page.getByText("Le document sera figé et numéroté (version 1). Il ne pourra plus être modifié.")).toBeVisible();
  await page.getByRole("button", { name: "Confirmer la génération" }).click();
  const v1 = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Version 1" }) });
  await expect(v1).toBeVisible({ timeout: 60_000 });
  // Génération annoncée et focus porté sur la nouvelle version (lecteur d'écran).
  await expect(page.getByRole("status").filter({ hasText: "Version finale 1 générée." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Version 1" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Générer la version finale" })).toBeEnabled();
  await expect(v1).toContainText("Pas encore envoyée");
  const telecharger = v1.getByRole("link", { name: /Télécharger la version 1/ });
  const fichier = await page.request.get((await telecharger.getAttribute("href"))!);
  expect(fichier.status()).toBe(200);
  expect((await fichier.body()).subarray(0, 4).toString()).toBe("%PDF");

  await v1.getByRole("button", { name: "Marquer comme envoyée" }).click();
  await v1.getByLabel("Date d’envoi").fill(jour);
  await v1.getByLabel("Destinataire").fill("Secrétaire général");
  await v1.getByRole("button", { name: "Noter l’envoi" }).click();
  await expect(v1).toContainText("à : Secrétaire général");
  await expect(v1).not.toContainText("Pas encore envoyée");

  // Mise à disposition du client : la mission n'est pas encore visible, un avertissement le dit.
  await expect(v1).toContainText("Pas encore disponible pour le client.");
  await expect(
    page.getByText("La mission n’est pas visible par le client : cette version n’apparaîtra dans son espace qu’une fois la mission rendue visible (fiche de la mission)."),
  ).toBeVisible();
  await v1.getByRole("button", { name: "Mettre à disposition du client" }).click();
  await expect(v1).toContainText(/Disponible pour le client depuis le \d/);
  await expect(v1.getByRole("button", { name: "Retirer de l’espace client" })).toBeVisible();
  await verifierAccessibilite(page);

  await page.getByRole("navigation", { name: "Sections de la mission" }).getByRole("link", { name: "Suivi" }).click();
  await expect(page.getByRole("list", { name: "Journal" })).toContainText("Rapport : version 1 générée");
  await expect(page.getByRole("list", { name: "Journal" })).toContainText("Rapport : envoi de la version 1 noté");
  await expect(page.getByRole("list", { name: "Journal" })).toContainText("Rapport : version 1 mise à disposition du client");

  expect((await admin.client.from("missions").update({ etat: "terminee" }).eq("id", mission).select("id")).data).toHaveLength(1);
  await page.goto(`/espace/missions/${mission}/rapport`);
  await expect(page.getByText("Lecture seule : mission close.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Générer la version finale" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Marquer comme envoyée" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Enregistrer les textes" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Télécharger la version 1/ })).toBeVisible();
  await verifierAccessibilite(page);

  // Mission close : le retrait de l'espace client reste possible.
  const v1close = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Version 1" }) });
  await v1close.getByRole("button", { name: "Retirer de l’espace client" }).click();
  await v1close.getByRole("button", { name: "Confirmer le retrait" }).click();
  await expect(v1close).toContainText("Pas encore disponible pour le client.");
  // Retrait annoncé et focus porté sur le bouton qui permet de remettre la version à disposition.
  await expect(page.getByRole("status").filter({ hasText: "Version retirée de l’espace client." })).toBeVisible();
  await expect(v1close.getByRole("button", { name: "Mettre à disposition du client" })).toBeFocused();
  await page.getByRole("navigation", { name: "Sections de la mission" }).getByRole("link", { name: "Suivi" }).click();
  await expect(page.getByRole("list", { name: "Journal" })).toContainText("Rapport : version 1 retirée de l’espace client");
});

test("version finale refusée avec un message clair si une capture retenue est introuvable ou illisible", async ({ browser }) => {
  test.setTimeout(240_000);
  const a = await creerMembre({ role: "consultant", nom: "Consultante Figures" });
  const { mission } = await creerMissionDeTest({ consultant: a.id });
  const jour = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Douala" }).format(new Date());
  const obs = (await a.client.from("observations").insert({ mission_id: mission, niveau: 2, observe_le: jour, nature: "fait_observe", support: "Site web", constat: "Dernière actualité le 10 août." }).select("id").single()).data!;
  const capture = async (octets: Buffer, legende: string) => {
    const chemin = `missions/${mission}/observations/${obs.id}/${randomUUID()}.png`;
    expect((await a.client.storage.from("audit").upload(chemin, octets, { contentType: "image/png" })).error).toBeNull();
    const id = (await a.client.from("pieces_jointes").insert({ observation_id: obs.id, chemin_stockage: chemin, legende, capture_le: jour, type_mime: "image/png", taille: octets.length }).select("id").single()).data!.id as string;
    expect((await a.client.from("pieces_jointes").update({ dans_rapport: true }).eq("id", id)).error).toBeNull();
    return { id, chemin };
  };
  const manquante = await capture(PNG, "Capture effacée");
  expect((await a.client.storage.from("audit").remove([manquante.chemin])).error).toBeNull();
  const illisible = await capture(Buffer.from("ceci n'est pas une image"), "Capture abîmée");
  const reco = await a.client.rpc("enregistrer_recommandation", { p_id: null, p_mission: mission, p_intitule: "Publier un calendrier", p_description: "", p_effet: "fort", p_effort: "faible", p_depend: false, p_observations: [obs.id] });
  expect((await a.client.from("actions").insert({ recommandation_id: reco.data, intitule: "Rédiger le calendrier", responsable: "Chargée de communication", echeance: "2027-01-15", indicateur: "Une publication par semaine" })).error).toBeNull();

  const page = await (await browser.newContext()).newPage();
  await seConnecter(page, a);
  await page.goto(`/espace/missions/${mission}/rapport`);
  await page.getByLabel("Synthèse").fill("La communication est irrégulière.");
  await page.getByRole("button", { name: "Enregistrer les textes" }).click();
  await expect(page.getByText("Textes enregistrés.")).toBeVisible();

  const generer = async () => {
    await page.getByRole("button", { name: "Générer la version finale" }).click();
    await page.getByRole("button", { name: "Confirmer la génération" }).click();
  };
  await generer();
  await expect(page.getByRole("alert").filter({ hasText: "Une capture" })).toHaveText(/^Une capture retenue pour le rapport est introuvable \(figure \d « Capture effacée »\)\. Retirez-la du rapport ou déposez-la de nouveau\.$/, { timeout: 60_000 });

  // Retirée du rapport, la capture manquante ne bloque plus ; reste l'image illisible.
  expect((await a.client.from("pieces_jointes").update({ dans_rapport: false }).eq("id", manquante.id)).error).toBeNull();
  await page.reload();
  await generer();
  await expect(page.getByRole("alert").filter({ hasText: "Une capture" })).toHaveText("Une capture retenue pour le rapport ne peut pas être lue (figure 1 « Capture abîmée »). Retirez-la du rapport ou déposez-la de nouveau.", { timeout: 60_000 });
  expect((await a.client.from("rapports").select("id").eq("mission_id", mission)).data).toHaveLength(0);

  expect((await a.client.from("pieces_jointes").update({ dans_rapport: false }).eq("id", illisible.id)).error).toBeNull();
  await page.reload();
  await generer();
  await expect(page.getByRole("heading", { name: "Version 1" })).toBeVisible({ timeout: 60_000 });
});
