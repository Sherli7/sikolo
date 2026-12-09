// Crée le premier administrateur (personne n'est encore là pour l'inviter).
// Usage : npm run admin:inviter -- <email> "<nom>"
// Lit .env.local : NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, NEXT_PUBLIC_SITE_URL (adresse du lien envoyé).
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { inviterMembre } from "@/lib/espace/comptes";
import { schemaInvitation } from "@/lib/validation/espace";

nextEnv.loadEnvConfig(process.cwd());

const [email, nom] = process.argv.slice(2);
const entree = schemaInvitation.safeParse({ email, nom, role: "admin" });
if (!entree.success) {
  console.error('Usage : npm run admin:inviter -- <email> "<nom>" (adresse valide, nom de 2 caractères au moins)');
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !cle) {
  console.error("NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY doivent être définis (.env.local).");
  process.exit(1);
}

const admin = createClient(url, cle, { auth: { persistSession: false, autoRefreshToken: false } });
const resultat = await inviterMembre(entree.data, null, { admin });
if (resultat.ok) {
  console.log(`Invitation envoyée à ${entree.data.email}. La personne choisit son mot de passe depuis le lien reçu.`);
} else {
  console.error(resultat.erreur === "deja_membre" ? "Un compte existe déjà pour cette adresse." : "L'invitation n'a pas pu être envoyée.");
  // exitCode plutôt que exit() : laisse les connexions se fermer proprement (évite une assertion de libuv sous Windows).
  process.exitCode = 1;
}
