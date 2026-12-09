import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import { exigerAdmin } from "@/lib/espace/session";
import { clientAdmin } from "@/lib/supabase/admin";
import { clientServeur } from "@/lib/supabase/serveur";
import { ActionsCompte } from "./actions-compte";
import { FormulaireInvitation } from "./formulaire-invitation";

type Profil = { id: string; nom: string; email: string; role: "admin" | "consultant" | "client"; actif: boolean };

export default async function PageUtilisateurs() {
  await exigerAdmin();
  const t = await getTranslations({ locale: LOCALE, namespace: "espace.utilisateurs" });
  const roles = await getTranslations({ locale: LOCALE, namespace: "espace.roles" });

  const supabase = await clientServeur();
  const { data } = await supabase.from("profils").select("id, nom, email, role, actif").in("role", ["admin", "consultant"]).order("nom");
  const profils = (data ?? []) as Profil[];

  // Comptes qui ne se sont jamais connectés : invitation encore en attente.
  const { data: comptes } = await clientAdmin().auth.admin.listUsers({ perPage: 1000 });
  const dejaConnectes = new Set((comptes?.users ?? []).filter((u) => u.last_sign_in_at).map((u) => u.id));

  return (
    <>
      <h1 className="font-titre text-3xl font-semibold">{t("titre")}</h1>
      <p className="mt-3 max-w-[70ch]">{t("intro")}</p>

      <section aria-labelledby="titre-invitation" className="mt-8 rounded-lg border border-border bg-white p-5">
        <h2 id="titre-invitation" className="mb-4 text-xl font-semibold">
          {t("inviterTitre")}
        </h2>
        <FormulaireInvitation />
      </section>

      <section aria-labelledby="titre-equipe" className="mt-10">
        <h2 id="titre-equipe" className="mb-4 text-xl font-semibold">
          {t("listeTitre")}
        </h2>
        <div className="overflow-x-auto rounded-lg border border-border bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-border">
              <tr>
                <th scope="col" className="p-3">{t("colonnes.nom")}</th>
                <th scope="col" className="p-3">{t("colonnes.email")}</th>
                <th scope="col" className="p-3">{t("colonnes.role")}</th>
                <th scope="col" className="p-3">{t("colonnes.etat")}</th>
                <th scope="col" className="p-3">{t("colonnes.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {profils.map((p) => {
                const enAttente = !dejaConnectes.has(p.id);
                const etat = !p.actif ? t("etats.desactive") : enAttente ? t("etats.enAttente") : t("etats.actif");
                return (
                  <tr key={p.id} className="border-b border-border align-top last:border-0">
                    <th scope="row" className="p-3 font-medium">{p.nom}</th>
                    <td className="p-3 break-all">{p.email}</td>
                    <td className="p-3">{roles(p.role === "admin" ? "admin" : "consultant")}</td>
                    <td className="p-3">{etat}</td>
                    <td className="p-3">
                      <ActionsCompte id={p.id} nom={p.nom} role={p.role === "admin" ? "admin" : "consultant"} actif={p.actif} enAttente={enAttente} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
