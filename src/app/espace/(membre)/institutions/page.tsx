import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Pagination, TAILLE_PAGE, numeroDePage } from "@/components/espace/pagination";
import { LOCALE } from "@/i18n/request";
import { exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";

type Ligne = { id: string; nom: string; sigle: string; type: string; ville: string; pays: string };

export default async function PageInstitutions({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const membre = await exigerMembre();
  const estAdmin = membre.role === "admin";
  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  const page = numeroDePage((await searchParams).page);

  const supabase = await clientServeur();
  const { data, count } = await supabase
    .from("institutions")
    .select("id, nom, sigle, type, ville, pays", { count: "exact" })
    .order("nom")
    .range((page - 1) * TAILLE_PAGE, page * TAILLE_PAGE - 1);
  const lignes = (data ?? []) as Ligne[];

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="font-titre text-3xl font-semibold">{t("institutions.titre")}</h1>
        {estAdmin && (
          <Link href="/espace/institutions/nouvelle" className="rounded-lg bg-bleu-fonce px-4 py-2 font-semibold text-white">
            {t("institutions.nouvelle")}
          </Link>
        )}
      </div>
      <p className="mt-3 max-w-[70ch]">{estAdmin ? t("institutions.introAdmin") : t("institutions.introConsultant")}</p>

      <p className="mt-6">{t("institutions.nombre", { n: count ?? 0 })}</p>
      {lignes.length === 0 ? (
        <p className="mt-3">{t("institutions.aucune")}</p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-lg border border-border bg-white">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-border">
              <tr>
                <th scope="col" className="p-3">{t("institutions.colonnes.nom")}</th>
                <th scope="col" className="p-3">{t("institutions.colonnes.type")}</th>
                <th scope="col" className="p-3">{t("institutions.colonnes.ville")}</th>
                <th scope="col" className="p-3">{t("institutions.colonnes.pays")}</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((i) => (
                <tr key={i.id} className="border-b border-border align-top last:border-0">
                  <th scope="row" className="p-3 font-medium">
                    <Link href={`/espace/institutions/${i.id}`} className="text-bleu-fonce underline">
                      {i.nom}
                    </Link>
                    {i.sigle && <span className="ml-2 text-muted-foreground">({i.sigle})</span>}
                  </th>
                  <td className="p-3">{t(`typesInstitution.${i.type}`)}</td>
                  <td className="p-3">{i.ville}</td>
                  <td className="p-3">{i.pays}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} total={count ?? 0} chemin="/espace/institutions" parametres={{}} />
    </>
  );
}
