import { clientPublic } from "@/lib/supabase/public";
import {
  SLUGS_FORMULES,
  type ParametresPublics,
  type ReseauSocial,
  type SlugFormule,
  type TarifPublic,
  type UniteTarif,
} from "@/lib/types-publics";

type Resultat = { data: unknown; error: unknown };

/** Accès en lecture aux données publiques ; injectable pour les tests. */
export type LecteurPublic = {
  parametres: () => PromiseLike<Resultat>;
  reseaux: () => PromiseLike<Resultat>;
  tarifs: () => PromiseLike<Resultat>;
};

const INJOIGNABLE: Resultat = { data: null, error: { message: "Supabase non configuré" } };

export function lecteurSupabase(): LecteurPublic {
  const client = clientPublic();
  if (!client) return { parametres: async () => INJOIGNABLE, reseaux: async () => INJOIGNABLE, tarifs: async () => INJOIGNABLE };
  return {
    parametres: () =>
      client.from("parametres_site").select("email_contact, telephone, adresse, afficher_tarifs").eq("id", 1).maybeSingle(),
    reseaux: () => client.from("reseaux_sociaux").select("plateforme, url").order("ordre"),
    tarifs: () => client.rpc("tarifs_publics"),
  };
}

async function lire(requete: () => PromiseLike<Resultat>): Promise<unknown> {
  try {
    const { data, error } = await requete();
    return error ? null : data;
  } catch {
    return null;
  }
}

function texteOuNull(valeur: unknown): string | null {
  return typeof valeur === "string" && valeur.trim() !== "" ? valeur.trim() : null;
}

export async function getParametresPublics(lecteur: LecteurPublic = lecteurSupabase()): Promise<ParametresPublics> {
  const ligne = (await lire(lecteur.parametres)) as Record<string, unknown> | null;
  return {
    email: texteOuNull(ligne?.email_contact),
    telephone: texteOuNull(ligne?.telephone),
    adresse: texteOuNull(ligne?.adresse),
    afficherTarifs: ligne?.afficher_tarifs === true,
  };
}

export async function getReseauxSociaux(lecteur: LecteurPublic = lecteurSupabase()): Promise<ReseauSocial[]> {
  const lignes = await lire(lecteur.reseaux);
  if (!Array.isArray(lignes)) return [];
  return lignes.flatMap((l: Record<string, unknown>) => {
    const plateforme = texteOuNull(l.plateforme);
    const url = texteOuNull(l.url);
    return plateforme && url?.startsWith("https://") ? [{ plateforme, url }] : [];
  });
}

const UNITES: readonly UniteTarif[] = ["forfait", "jour", "session", "mois"];

export async function getTarifsPublics(lecteur: LecteurPublic = lecteurSupabase()): Promise<TarifPublic[]> {
  const lignes = await lire(lecteur.tarifs);
  if (!Array.isArray(lignes)) return [];
  return lignes.flatMap((l: Record<string, unknown>) => {
    const formule = l.formule as SlugFormule;
    const unite = l.unite as UniteTarif;
    if (!SLUGS_FORMULES.includes(formule) || !UNITES.includes(unite)) return [];
    return [
      {
        formule,
        min: typeof l.montant_min === "number" ? l.montant_min : null,
        max: typeof l.montant_max === "number" ? l.montant_max : null,
        unite,
        note: texteOuNull(l.note),
      },
    ];
  });
}

const nombre = new Intl.NumberFormat("fr-FR");

/** Ex. « 550 000 – 750 000 FCFA par mois » ; « Sur devis » sans montant. */
export function formaterMontant(tarif: TarifPublic, unites: Record<UniteTarif, string>, surDevis: string): string {
  const bornes = [tarif.min, tarif.max].filter((v): v is number => v !== null);
  if (bornes.length === 0) return surDevis;
  const [bas, haut] = [Math.min(...bornes), Math.max(...bornes)];
  const montant = bas === haut ? nombre.format(bas) : `${nombre.format(bas)} – ${nombre.format(haut)}`;
  return [`${montant} FCFA`, unites[tarif.unite]].filter(Boolean).join(" ");
}
