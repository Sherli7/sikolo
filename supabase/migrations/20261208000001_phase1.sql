-- Phase 1 : site vitrine. Paramètres publics, réseaux sociaux, tarifs (privés) et demandes de diagnostic.
-- Toutes les tables sont sous RLS. Les droits sont accordés explicitement, colonne par colonne quand il le faut.

-- ---------------------------------------------------------------------------
-- Paramètres du site (une seule ligne)
-- ---------------------------------------------------------------------------
create table public.parametres_site (
  id smallint primary key default 1 check (id = 1),
  email_contact text not null default '' check (char_length(email_contact) <= 254),
  telephone text not null default '' check (char_length(telephone) <= 40),
  adresse text not null default '' check (char_length(adresse) <= 500),
  afficher_tarifs boolean not null default false,
  updated_at timestamptz not null default now()
);

comment on table public.parametres_site is 'Coordonnées publiques de l''agence et interrupteur d''affichage des tarifs. Une seule ligne (id = 1).';

-- ---------------------------------------------------------------------------
-- Réseaux sociaux (masqués tant que l'URL est vide ou que le lien est inactif)
-- ---------------------------------------------------------------------------
create table public.reseaux_sociaux (
  id uuid primary key default gen_random_uuid(),
  plateforme text not null check (char_length(plateforme) between 1 and 60),
  url text not null default '' check (url = '' or url ~ '^https://'),
  ordre int not null default 0,
  actif boolean not null default true
);

-- ---------------------------------------------------------------------------
-- Tarifs : hypothèses du mémoire, jamais lisibles directement par le public
-- ---------------------------------------------------------------------------
create table public.tarifs (
  id uuid primary key default gen_random_uuid(),
  formule text check (formule in ('diagnostic', 'structuration', 'accompagnement', 'ia-responsable', 'transformation')),
  prestation text check (char_length(prestation) between 1 and 200),
  montant_min int check (montant_min >= 0),
  montant_max int check (montant_max >= 0),
  unite text not null default 'forfait' check (unite in ('forfait', 'jour', 'session', 'mois')),
  devise text not null default 'XAF',
  est_hypothese boolean not null default true,
  note text,
  ordre int not null default 0,
  constraint tarifs_formule_ou_prestation check ((formule is null) <> (prestation is null)),
  constraint tarifs_fourchette check (montant_min is null or montant_max is null or montant_min <= montant_max),
  constraint tarifs_formule_unique unique (formule)
);

comment on table public.tarifs is 'Tarifs indicatifs (tableau 3 et § 4.2 du mémoire). Hypothèses non testées : jamais exposés au public tant que parametres_site.afficher_tarifs est faux.';

-- ---------------------------------------------------------------------------
-- Demandes de diagnostic (formulaire public)
-- ---------------------------------------------------------------------------
create table public.demandes (
  id uuid primary key default gen_random_uuid(),
  institution text not null check (char_length(institution) between 2 and 200),
  nom text not null check (char_length(nom) between 2 and 200),
  fonction text not null check (char_length(fonction) between 2 and 200),
  email text not null check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  telephone text not null check (char_length(telephone) between 6 and 40),
  besoin text not null check (char_length(besoin) between 10 and 5000),
  pole text check (pole in ('audit', 'conseil', 'accompagnement', 'formation', 'ia-responsable')),
  consentement boolean not null check (consentement),
  consentement_le timestamptz not null default now(),
  statut text not null default 'nouvelle' check (statut in ('nouvelle', 'en_qualification', 'convertie', 'sans_suite')),
  created_at timestamptz not null default now()
);

create index demandes_statut_created_at_idx on public.demandes (statut, created_at desc);

-- ---------------------------------------------------------------------------
-- RLS et droits
-- ---------------------------------------------------------------------------
alter table public.parametres_site enable row level security;
alter table public.reseaux_sociaux enable row level security;
alter table public.tarifs enable row level security;
alter table public.demandes enable row level security;

revoke all on public.parametres_site, public.reseaux_sociaux, public.tarifs, public.demandes from anon, authenticated;

-- Lecture publique des coordonnées (la colonne afficher_tarifs n'est pas sensible)
grant select on public.parametres_site to anon, authenticated;
create policy "parametres lisibles par tous" on public.parametres_site
  for select to anon, authenticated using (true);

-- Lecture publique des seuls réseaux actifs et renseignés
grant select (plateforme, url, ordre) on public.reseaux_sociaux to anon, authenticated;
create policy "reseaux actifs lisibles par tous" on public.reseaux_sociaux
  for select to anon, authenticated using (actif and url <> '');

-- Tarifs : aucun droit pour anon/authenticated (l'administration viendra en phase 2).

-- Demandes : le public peut seulement en créer, sans choisir statut ni dates.
grant insert (institution, nom, fonction, email, telephone, besoin, pole, consentement)
  on public.demandes to anon, authenticated;
create policy "le public peut deposer une demande" on public.demandes
  for insert to anon, authenticated with check (statut = 'nouvelle');

-- ---------------------------------------------------------------------------
-- Tarifs publics : renvoyés uniquement si l'affichage est activé
-- ---------------------------------------------------------------------------
create function public.tarifs_publics()
returns table (formule text, montant_min int, montant_max int, unite text, note text)
language sql
stable
security definer
set search_path = ''
as $$
  select t.formule, t.montant_min, t.montant_max, t.unite, t.note
  from public.tarifs t
  where t.formule is not null
    and exists (select 1 from public.parametres_site p where p.id = 1 and p.afficher_tarifs)
  order by t.ordre;
$$;

revoke all on function public.tarifs_publics() from public;
grant execute on function public.tarifs_publics() to anon, authenticated;
