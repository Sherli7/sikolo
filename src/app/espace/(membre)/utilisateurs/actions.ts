"use server";

import { refresh } from "next/cache";
import {
  changerActivation,
  inviterMembre,
  lienDeConfirmation,
} from "@/lib/espace/comptes";
import { codeDeRefus } from "@/lib/espace/erreurs";
import type { EtatAction } from "@/lib/espace/etat";
import { exigerAdmin } from "@/lib/espace/session";
import { clientAdmin } from "@/lib/supabase/admin";
import { clientServeur } from "@/lib/supabase/serveur";
import {
  schemaInvitation,
  validerFormulaire,
  versObjet,
} from "@/lib/validation/espace";

const BLOCAGE = "876000h"; // environ cent ans : le compte ne peut plus se connecter ni renouveler sa session

export async function inviter(
  _etat: EtatAction,
  formData: FormData,
): Promise<EtatAction> {
  const admin = await exigerAdmin();
  const entree = versObjet(formData);
  const valeurs = {
    nom: entree.nom ?? "",
    email: entree.email ?? "",
    role: entree.role ?? "",
    institution_id: entree.institution_id ?? "",
  };
  const r = validerFormulaire(schemaInvitation, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };

  const resultat = await inviterMembre(r.donnees, admin.id, {
    admin: clientAdmin(),
  });
  if (!resultat.ok && resultat.erreur === "institution")
    return {
      statut: "erreur",
      erreurs: { institution_id: "institution_id" },
      valeurs,
    };
  if (!resultat.ok)
    return { statut: "erreur", message: resultat.erreur, valeurs };
  refresh();
  return { statut: "succes", valeurs: { email: r.donnees.email } };
}

export type Operation =
  "desactiver" | "reactiver" | "role_admin" | "role_consultant" | "renvoyer";

/** Opérations sur un compte existant. Les droits et garde-fous sont vérifiés par la base (RLS, déclencheurs). */
export async function agirSurCompte(
  _etat: EtatAction,
  formData: FormData,
): Promise<EtatAction> {
  await exigerAdmin();
  const { id, operation } = versObjet(formData) as {
    id?: string;
    operation?: Operation;
  };
  if (!id || !operation) return { statut: "erreur", message: "serveur" };
  const supabase = await clientServeur();

  if (operation === "renvoyer") {
    const { data: profil } = await supabase
      .from("profils")
      .select("email")
      .eq("id", id)
      .maybeSingle();
    if (!profil) return { statut: "erreur", message: "serveur" };
    const { error } = await clientAdmin().auth.admin.inviteUserByEmail(
      profil.email,
      { redirectTo: lienDeConfirmation() },
    );
    if (error) return { statut: "erreur", message: "envoi" };
    return { statut: "succes", message: "renvoyer" };
  }

  if (operation === "desactiver" || operation === "reactiver") {
    const actif = operation === "reactiver";
    const resultat = await changerActivation({
      actif,
      profils: {
        modifier: async (valeur) => {
          const { data, error } = await supabase
            .from("profils")
            .update({ actif: valeur })
            .eq("id", id)
            .select("id");
          return error || !data?.length
            ? { ok: false, erreur: codeDeRefus(error?.message) }
            : { ok: true };
        },
      },
      auth: {
        bloquer: async (bloque) => {
          const { error } = await clientAdmin().auth.admin.updateUserById(id, {
            ban_duration: bloque ? BLOCAGE : "none",
          });
          if (error)
            console.error("Blocage du compte :", error.code ?? error.status);
          return error ? { ok: false } : { ok: true };
        },
      },
    });
    if (!resultat.ok) return { statut: "erreur", message: resultat.erreur };
  } else {
    const { data, error } = await supabase
      .from("profils")
      .update({ role: operation === "role_admin" ? "admin" : "consultant" })
      .eq("id", id)
      .select("id");
    if (error || !data?.length)
      return { statut: "erreur", message: codeDeRefus(error?.message) };
  }
  refresh();
  return {
    statut: "succes",
    message: operation.startsWith("role_") ? "role" : operation,
  };
}
