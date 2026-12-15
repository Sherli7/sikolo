import { readFile } from "node:fs/promises";
import path from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import type { ModeleRapport } from "../rapport";
import { DocumentRapport, type ImageRapport, type Traduire } from "./document-rapport";
import { enregistrerPolices } from "./polices";

export type OptionsRendu = { projet: boolean; version: number | null; genereLe: string; images: Map<string, ImageRapport> };

let logo: Promise<Buffer | null> | null = null;
const lireLogo = () => (logo ??= readFile(path.join(process.cwd(), "public", "logo.png")).catch(() => null));

/** Rend le rapport en PDF (Buffer). Les textes viennent de l'espace de noms `rapportPdf`. */
export async function rendreRapportPdf(modele: ModeleRapport, options: OptionsRendu, t: Traduire): Promise<Buffer> {
  enregistrerPolices();
  return renderToBuffer(<DocumentRapport modele={modele} t={t} projet={options.projet} version={options.version} genereLe={options.genereLe} logo={await lireLogo()} images={options.images} />);
}
