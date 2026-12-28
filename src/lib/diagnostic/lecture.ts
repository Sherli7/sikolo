import { lookup as resoudreSysteme, type LookupAddress } from "node:dns";
import { request as requeteHttp, type IncomingMessage } from "node:http";
import { request as requeteHttps } from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { normaliserAdresse } from "./adresse";
import { estIpInterdite } from "./ip";

/** dns : domaine inexistant ; dns_delai : le DNS est en panne ou trop lent, on ne sait rien du domaine. */
export type RaisonEchec = "interdite" | "dns" | "dns_delai" | "delai" | "trop_lourd" | "redirections" | "connexion";

export type Lecture =
  | {
      ok: true;
      urlFinale: URL;
      statut: number;
      typeContenu: string;
      corps: string;
      octets: number;
      dureeMs: number;
      redirections: URL[];
      /** Octets reçus, seulement si `brut` a été demandé (logo, police). */
      donnees?: Buffer;
    }
  | { ok: false; raison: RaisonEchec };

export type OptionsLecture = { delaiMs: number; tailleMax: number; methode?: "GET" | "HEAD"; hotesAutorises?: string[]; brut?: boolean };

/** Résolution DNS du système, remplaçable dans les tests. */
export type Resoudre = typeof resoudreSysteme;

const REDIRECTIONS_MAX = 5;

/** Hôtes de test (« hote:port ») exemptés du refus des adresses internes. Jamais sur Vercel ; en production, seulement pour les tests de bout en bout. */
export function hotesDeTest(env: Record<string, string | undefined>): string[] {
  if (env.VERCEL) return [];
  if (env.NODE_ENV === "production" && env.SIKOLO_E2E !== "1") return [];
  return (env.DIAGNOSTIC_HOTES_TEST ?? "")
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean);
}

function agentUtilisateur(): string {
  return `SIKOLO-diagnostic-express (+${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/diagnostic-express)`;
}

class Echec extends Error {
  constructor(readonly raison: RaisonEchec) {
    super(raison);
  }
}

/** Résolution DNS qui refuse toute IP interne : la connexion se fait à l'IP vérifiée, sans seconde résolution. */
const resolutionVerifiee = (resoudre: Resoudre): LookupFunction => (nom, options, rappel) => {
  resoudre(nom, { all: true, family: options.family }, (erreur, adresses: LookupAddress[]) => {
    if (erreur) return rappel(erreur, "", 0);
    if (adresses.length === 0 || adresses.some((a) => estIpInterdite(a.address))) {
      return rappel(Object.assign(new Error("interdite"), { code: "SIKOLO_INTERDITE" }), "", 0);
    }
    if (options.all) return (rappel as unknown as (e: null, a: LookupAddress[]) => void)(null, adresses);
    rappel(null, adresses[0].address, adresses[0].family);
  });
};

function jeuDeCaracteres(typeContenu: string, debut: Buffer): string {
  const entete = /charset=["']?([\w-]+)/i.exec(typeContenu)?.[1];
  const meta = /<meta[^>]+charset=["']?([\w-]+)/i.exec(debut.toString("latin1"))?.[1];
  return (entete ?? meta ?? "utf-8").toLowerCase();
}

function decoder(octets: Buffer, typeContenu: string): string {
  try {
    return new TextDecoder(jeuDeCaracteres(typeContenu, octets.subarray(0, 2048))).decode(octets);
  } catch {
    return new TextDecoder("utf-8").decode(octets);
  }
}

function unSaut(url: URL, methode: "GET" | "HEAD", autorise: boolean, restantMs: number, tailleMax: number, resoudre: Resoudre) {
  return new Promise<{ reponse: IncomingMessage; corps: Buffer; dureeMs: number }>((tenir, rompre) => {
    const nom = url.hostname.replace(/^\[|\]$/g, "");
    if (!autorise && isIP(nom) && estIpInterdite(nom)) return rompre(new Echec("interdite"));

    let fini = false;
    let resolutionEnCours = false;
    const resolution: LookupFunction = (hote, options, rappel) => {
      resolutionEnCours = true;
      resolutionVerifiee(resoudre)(hote, options, (...reponse) => {
        resolutionEnCours = false;
        rappel(...reponse);
      });
    };
    const regler = (action: () => void) => {
      if (fini) return;
      fini = true;
      clearTimeout(minuterie);
      action();
    };
    const debut = performance.now();
    const requete = (url.protocol === "https:" ? requeteHttps : requeteHttp)(url, {
      method: methode,
      headers: { "User-Agent": agentUtilisateur(), Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5" },
      ...(autorise ? {} : { lookup: resolution }),
    });
    const minuterie = setTimeout(() => {
      const raison = resolutionEnCours ? "dns_delai" : "delai";
      requete.destroy();
      regler(() => rompre(new Echec(raison)));
    }, restantMs);

    requete.on("error", (e: NodeJS.ErrnoException) =>
      regler(() => {
        if (e instanceof Echec) return rompre(e);
        if (e.code === "SIKOLO_INTERDITE") return rompre(new Echec("interdite"));
        if (e.code === "ENOTFOUND") return rompre(new Echec("dns"));
        if (e.code === "EAI_AGAIN") return rompre(new Echec("dns_delai"));
        rompre(new Echec("connexion"));
      }),
    );

    requete.on("response", (reponse) => {
      const dureeMs = Math.round(performance.now() - debut);
      const morceaux: Buffer[] = [];
      let taille = 0;
      reponse.on("data", (morceau: Buffer) => {
        taille += morceau.length;
        if (taille > tailleMax) {
          requete.destroy();
          return regler(() => rompre(new Echec("trop_lourd")));
        }
        morceaux.push(morceau);
      });
      reponse.on("end", () => regler(() => tenir({ reponse, corps: Buffer.concat(morceaux), dureeMs })));
      // Connexion coupée après les en-têtes : la requête n'émet pas d'erreur, la réponse se ferme incomplète.
      reponse.on("error", () => regler(() => rompre(new Echec("connexion"))));
      reponse.on("close", () => {
        if (!reponse.complete) regler(() => rompre(new Echec("connexion")));
      });
    });
    requete.end();
  });
}

/**
 * Lit une adresse sans jamais atteindre une machine interne : IP vérifiée avant connexion, redirections revérifiées,
 * délai, taille et nombre de redirections bornés.
 */
export async function lireSansDanger(url: URL, options: OptionsLecture, resoudre: Resoudre = resoudreSysteme): Promise<Lecture> {
  const { delaiMs, tailleMax, methode = "GET", hotesAutorises = [], brut = false } = options;
  const fin = Date.now() + delaiMs;
  const redirections: URL[] = [];
  let courante = url;

  try {
    for (;;) {
      const restant = fin - Date.now();
      if (restant <= 0) return { ok: false, raison: "delai" };
      const { reponse, corps, dureeMs } = await unSaut(courante, methode, hotesAutorises.includes(courante.host), restant, tailleMax, resoudre);
      const statut = reponse.statusCode ?? 0;
      const location = reponse.headers.location;

      if (statut >= 300 && statut < 400 && location) {
        if (redirections.length >= REDIRECTIONS_MAX) return { ok: false, raison: "redirections" };
        const suivante = normaliserAdresse(new URL(location, courante).href, hotesAutorises);
        if (!suivante.ok) return { ok: false, raison: "interdite" };
        courante = suivante.url;
        redirections.push(courante);
        continue;
      }

      const typeContenu = String(reponse.headers["content-type"] ?? "");
      return {
        ok: true,
        urlFinale: courante,
        statut,
        typeContenu,
        corps: methode === "HEAD" ? "" : decoder(corps, typeContenu),
        octets: corps.length,
        dureeMs,
        redirections,
        ...(brut ? { donnees: corps } : {}),
      };
    }
  } catch (e) {
    return { ok: false, raison: e instanceof Echec ? e.raison : "connexion" };
  }
}
