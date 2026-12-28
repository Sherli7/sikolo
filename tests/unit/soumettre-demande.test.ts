import { describe, expect, it, vi } from "vitest";
import { DELAI_MINIMAL_MS, traiterDemande } from "@/lib/demande/traiter";

function formulaire(champs: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(champs)) fd.set(k, v);
  return fd;
}

// `duree` : millisecondes écoulées entre l'affichage du formulaire et l'envoi, mesurées dans le navigateur.
const VALIDE = {
  institution: "Institut supérieur de test",
  nom: "Personne Test",
  fonction: "Chargée de communication",
  email: "contact@exemple.org",
  telephone: "+237 6 00 00 00 00",
  besoin: "Nous voulons faire le point sur notre site et nos réseaux.",
  pole: "",
  consentement: "on",
  site_web: "",
  duree: "12000",
};

describe("traiterDemande", () => {
  it("enregistre une demande valide, pôle normalisé", async () => {
    const inserer = vi.fn().mockResolvedValue({ ok: true });
    const etat = await traiterDemande(formulaire(VALIDE), { inserer });
    expect(etat.statut).toBe("succes");
    expect(inserer).toHaveBeenCalledTimes(1);
    expect(inserer.mock.calls[0][0]).toMatchObject({ pole: null, consentement: true, email: "contact@exemple.org" });
  });

  it("feint le succès sans rien enregistrer si le champ piège est rempli", async () => {
    const inserer = vi.fn();
    const etat = await traiterDemande(formulaire({ ...VALIDE, site_web: "https://spam.example" }), { inserer });
    expect(etat.statut).toBe("succes");
    expect(inserer).not.toHaveBeenCalled();
  });

  it("feint le succès sans rien enregistrer si l'envoi suit l'affichage de moins de 3 s", async () => {
    const inserer = vi.fn();
    const etat = await traiterDemande(formulaire({ ...VALIDE, duree: "1000" }), { inserer });
    expect(DELAI_MINIMAL_MS).toBe(3000);
    expect(etat.statut).toBe("succes");
    expect(inserer).not.toHaveBeenCalled();
  });

  it("signale les champs invalides même si l'envoi est rapide (personne pressée, pas un robot)", async () => {
    const inserer = vi.fn();
    const etat = await traiterDemande(formulaire({ duree: "800" }), { inserer });
    expect(etat.statut).toBe("erreur");
    expect(etat.erreurs).toHaveProperty("email");
    expect(inserer).not.toHaveBeenCalled();
  });

  it("enregistre quand la durée est inconnue (navigateur sans JavaScript)", async () => {
    const inserer = vi.fn().mockResolvedValue({ ok: true });
    const etat = await traiterDemande(formulaire({ ...VALIDE, duree: "" }), { inserer });
    expect(etat.statut).toBe("succes");
    expect(inserer).toHaveBeenCalledTimes(1);
  });

  it("renvoie les erreurs par champ et conserve la saisie", async () => {
    const inserer = vi.fn();
    const etat = await traiterDemande(formulaire({ ...VALIDE, email: "invalide" }), { inserer });
    expect(etat.statut).toBe("erreur");
    expect(etat.erreurs).toEqual({ email: "email" });
    expect(etat.valeurs?.institution).toBe(VALIDE.institution);
    expect(inserer).not.toHaveBeenCalled();
  });

  it("signale l'incident technique et conserve la saisie si l'enregistrement échoue", async () => {
    const inserer = vi.fn().mockResolvedValue({ ok: false });
    const etat = await traiterDemande(formulaire(VALIDE), { inserer });
    expect(etat).toMatchObject({ statut: "erreur", message: "serveur" });
    expect(etat.valeurs?.besoin).toBe(VALIDE.besoin);
  });

  it("signale la limite d'envois et conserve la saisie", async () => {
    const inserer = vi.fn().mockResolvedValue({ ok: false, limite: true });
    const etat = await traiterDemande(formulaire(VALIDE), { inserer });
    expect(etat).toMatchObject({ statut: "erreur", message: "limite" });
    expect(etat.valeurs?.besoin).toBe(VALIDE.besoin);
  });

  it("signale l'incident technique si l'enregistrement lève une exception", async () => {
    const inserer = vi.fn().mockRejectedValue(new Error("réseau"));
    const etat = await traiterDemande(formulaire(VALIDE), { inserer });
    expect(etat).toMatchObject({ statut: "erreur", message: "serveur" });
  });
});
