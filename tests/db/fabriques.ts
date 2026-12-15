import { avecPostgresLocal, DEMANDE_VALIDE } from "./client";
import { clientService } from "./comptes";

export const PREFIXE_DEMANDE = "test-demande-";
export const PREFIXE_INSTITUTION = "Test Institut";

/** Insère une demande directement (connexion d'administration de la base), assignée ou non. */
export async function creerDemande(opts: { assignee?: string; statut?: string; statutLe?: string; institution?: string } = {}): Promise<string> {
  return avecPostgresLocal(async (pg) => {
    const r = await pg.query(
      `insert into public.demandes (institution, nom, fonction, email, telephone, besoin, pole, consentement, statut, assignee_a, statut_le)
       values ($1, $2, $3, $4, $5, $6, $7, true, $8, $9, coalesce($10::timestamptz, now())) returning id`,
      [
        opts.institution ?? DEMANDE_VALIDE.institution,
        DEMANDE_VALIDE.nom,
        DEMANDE_VALIDE.fonction,
        `${PREFIXE_DEMANDE}${Math.random().toString(36).slice(2, 10)}@exemple.org`,
        DEMANDE_VALIDE.telephone,
        DEMANDE_VALIDE.besoin,
        DEMANDE_VALIDE.pole,
        opts.statut ?? "nouvelle",
        opts.assignee ?? null,
        opts.statutLe ?? null,
      ],
    );
    return r.rows[0].id as string;
  });
}

/** Retire les demandes, missions et institutions de test (dans l'ordre imposé par les clés étrangères). */
export async function supprimerDonneesDeTest(): Promise<void> {
  await avecPostgresLocal(async (pg) => {
    const motifDemande = `${PREFIXE_DEMANDE}%`;
    const motifInstitution = `${PREFIXE_INSTITUTION}%`;
    const existe = async (table: string) => (await pg.query("select to_regclass($1) is not null as ok", [`public.${table}`])).rows[0].ok as boolean;
    if (await existe("missions")) {
      // Fichiers des missions de test dans les buckets privés (suppression par l'API Storage, seule autorisée).
      for (const bucket of ["audit", "rapports"]) {
        const fichiers = await pg.query(
          `select o.name from storage.objects o
            where o.bucket_id = $3 and split_part(o.name, '/', 2) in (
              select m.id::text from public.missions m
              where m.demande_id in (select id from public.demandes where email like $1)
                 or m.institution_id in (select id from public.institutions where nom like $2))`,
          [motifDemande, motifInstitution, bucket],
        );
        const chemins = fichiers.rows.map((r) => r.name as string);
        for (let i = 0; i < chemins.length; i += 100) await clientService().storage.from(bucket).remove(chemins.slice(i, i + 100));
      }
      await pg.query("alter table public.demandes disable trigger user");
      try {
        await pg.query("update public.demandes set mission_id = null, institution_id = null where email like $1", [motifDemande]);
      } finally {
        await pg.query("alter table public.demandes enable trigger user");
      }
      await pg.query(
        `delete from public.missions where demande_id in (select id from public.demandes where email like $1)
           or institution_id in (select id from public.institutions where nom like $2)`,
        [motifDemande, motifInstitution],
      );
      // Comptes client rattachés aux institutions de test (profil puis compte Auth), avant les institutions.
      if ((await pg.query("select 1 from information_schema.columns where table_name = 'profils' and column_name = 'institution_id'")).rowCount) {
        const clients = await pg.query(
          "delete from public.profils where institution_id in (select id from public.institutions where nom like $1) returning id",
          [motifInstitution],
        );
        if (clients.rowCount) await pg.query("delete from auth.users where id = any($1::uuid[])", [clients.rows.map((r) => r.id)]);
      }
      await pg.query("delete from public.institutions where nom like $1", [motifInstitution]);
    }
    await pg.query("delete from public.demandes where email like $1", [motifDemande]);
  });
}

/** Crée une institution de test et une mission attribuée à un consultant (connexion d'administration de la base). */
export async function creerMissionDeTest(opts: { consultant: string; etat?: "en_cours" | "terminee" }): Promise<{ mission: string; institution: string }> {
  return avecPostgresLocal(async (pg) => {
    const nom = `${PREFIXE_INSTITUTION} ${Math.random().toString(36).slice(2, 8)}`;
    const inst = await pg.query("insert into public.institutions (nom) values ($1) returning id", [nom]);
    const institution = inst.rows[0].id as string;
    const m = await pg.query(
      "insert into public.missions (institution_id, titre, consultant_id, etat, cloturee_le) values ($1, $2, $3, $4, $5) returning id",
      [institution, "Mission d'audit de test", opts.consultant, opts.etat ?? "en_cours", opts.etat === "terminee" ? new Date().toISOString() : null],
    );
    return { mission: m.rows[0].id as string, institution };
  });
}
