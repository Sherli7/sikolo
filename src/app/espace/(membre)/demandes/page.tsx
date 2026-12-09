import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Pagination, TAILLE_PAGE, numeroDePage } from "@/components/espace/pagination";
import { Button } from "@/components/ui/button";
import { LOCALE } from "@/i18n/request";
import { MOIS_DE_CONSERVATION, STATUTS_DEMANDE, type StatutDemande } from "@/lib/espace/demandes";
import { formaterDate } from "@/lib/espace/format";
import { membresAssignables, nomsDesProfils } from "@/lib/espace/profils";
import { exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";

type Ligne = { id: string; institution: string; nom: string; pole: string | null; created_at: string; statut: StatutDemande; assignee_a: string | null };

const premier = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function PageDemandes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const membre = await exigerMembre();
  const estAdmin = membre.role === "admin";
  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  const poles = await getTranslations({ locale: LOCALE, namespace: "poles.liste" });
  const params = await searchParams;

  const statut = STATUTS_DEMANDE.find((s) => s === premier(params.statut));
  const assignee = estAdmin ? premier(params.assignee) : "";
  const aPurger = estAdmin && premier(params.purger) === "1";
  const page = numeroDePage(params.page);

  const supabase = await clientServeur();
  let requete = supabase
    .from("demandes")
    .select("id, institution, nom, pole, created_at, statut, assignee_a", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * TAILLE_PAGE, page * TAILLE_PAGE - 1);
  if (statut) requete = requete.eq("statut", statut);
  if (assignee === "personne") requete = requete.is("assignee_a", null);
  else if (assignee) requete = requete.eq("assignee_a", assignee);
  if (aPurger) {
    const limite = new Date();
    limite.setMonth(limite.getMonth() - MOIS_DE_CONSERVATION);
    requete = requete.eq("statut", "sans_suite").lte("statut_le", limite.toISOString());
  }
  const { data, count } = await requete;
  const lignes = (data ?? []) as Ligne[];
  const noms = await nomsDesProfils(supabase, lignes.map((l) => l.assignee_a));
  const membres = estAdmin ? await membresAssignables(supabase) : [];

  const parametres: Record<string, string> = {};
  if (statut) parametres.statut = statut;
  if (assignee) parametres.assignee = assignee;
  if (aPurger) parametres.purger = "1";
  const filtre = Object.keys(parametres).length > 0;

  return (
    <>
      <h1 className="font-titre text-3xl font-semibold">{t("demandes.titre")}</h1>
      <p className="mt-3 max-w-[70ch]">{estAdmin ? t("demandes.introAdmin") : t("demandes.introConsultant")}</p>
      {premier(params.supprimee) === "1" && (
        <p role="status" className="mt-4 rounded-lg border border-border bg-white p-3">
          {t("demandes.supprimee")}
        </p>
      )}

      <form method="get" aria-labelledby="titre-filtres" className="mt-6 rounded-lg border border-border bg-white p-4">
        <h2 id="titre-filtres" className="text-lg font-semibold">
          {t("demandes.filtres.titre")}
        </h2>
        <div className="mt-3 flex flex-wrap items-end gap-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="filtre-statut" className="font-medium">
              {t("demandes.filtres.statut")}
            </label>
            <select id="filtre-statut" name="statut" defaultValue={statut ?? ""} className="h-10 rounded-lg border border-input bg-white px-2">
              <option value="">{t("demandes.filtres.tous")}</option>
              {STATUTS_DEMANDE.map((s) => (
                <option key={s} value={s}>
                  {t(`statuts.${s}`)}
                </option>
              ))}
            </select>
          </div>
          {estAdmin && (
            <div className="flex flex-col gap-1">
              <label htmlFor="filtre-assignee" className="font-medium">
                {t("demandes.filtres.assignee")}
              </label>
              <select id="filtre-assignee" name="assignee" defaultValue={assignee} className="h-10 rounded-lg border border-input bg-white px-2">
                <option value="">{t("demandes.filtres.toutes")}</option>
                <option value="personne">{t("demandes.filtres.personne")}</option>
                {membres.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nom}
                  </option>
                ))}
              </select>
            </div>
          )}
          {estAdmin && (
            <div className="flex items-center gap-2 pb-2">
              <input id="filtre-purger" type="checkbox" name="purger" value="1" defaultChecked={aPurger} className="size-5" />
              <label htmlFor="filtre-purger">{t("demandes.filtres.aPurger")}</label>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-4">
            <Button type="submit">{t("demandes.filtres.appliquer")}</Button>
            {filtre && (
              <Link href="/espace/demandes" className="font-semibold text-bleu-fonce underline">
                {t("demandes.filtres.effacer")}
              </Link>
            )}
          </div>
        </div>
      </form>

      <p className="mt-6" aria-live="polite">
        {t("demandes.nombre", { n: count ?? 0 })}
      </p>
      {lignes.length === 0 ? (
        <p className="mt-3">{t("demandes.aucune")}</p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-lg border border-border bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-border">
              <tr>
                <th scope="col" className="p-3">{t("demandes.colonnes.institution")}</th>
                <th scope="col" className="p-3">{t("demandes.colonnes.personne")}</th>
                <th scope="col" className="p-3">{t("demandes.colonnes.pole")}</th>
                <th scope="col" className="p-3">{t("demandes.colonnes.recue")}</th>
                <th scope="col" className="p-3">{t("demandes.colonnes.statut")}</th>
                <th scope="col" className="p-3">{t("demandes.colonnes.assignee")}</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((d) => (
                <tr key={d.id} className="border-b border-border align-top last:border-0">
                  <th scope="row" className="p-3 font-medium">
                    <Link href={`/espace/demandes/${d.id}`} className="text-bleu-fonce underline">
                      {d.institution}
                    </Link>
                  </th>
                  <td className="p-3">{d.nom}</td>
                  <td className="p-3">{d.pole ? poles(`${d.pole}.libelle`) : t("demandes.poleNonPrecise")}</td>
                  <td className="p-3 whitespace-nowrap">{formaterDate(d.created_at)}</td>
                  <td className="p-3">{t(`statuts.${d.statut}`)}</td>
                  <td className="p-3">{d.assignee_a ? (noms.get(d.assignee_a) ?? "—") : t("demandes.nonAssignee")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} total={count ?? 0} chemin="/espace/demandes" parametres={parametres} />
    </>
  );
}
