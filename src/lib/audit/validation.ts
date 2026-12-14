import { z } from "zod";
import { aujourdhuiADouala, NATURES } from "./constantes";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Date AAAA-MM-JJ qui n'est pas dans le futur à l'heure de Douala. */
const datePassee = z.iso.date().refine((d) => d <= aujourdhuiADouala(new Date()));

export const schemaObservation = z.object({
  niveau: z.coerce.number().int().min(1).max(3),
  critere_id: z
    .string()
    .trim()
    .refine((v) => v === "" || UUID.test(v))
    .transform((v) => (v === "" ? null : v)),
  observe_le: datePassee,
  nature: z.enum(NATURES),
  support: z.string().trim().min(1).max(100),
  constat: z.string().trim().min(1).max(4000),
});

export const schemaCapture = z.object({
  legende: z.string().trim().max(300).default(""),
  capture_le: datePassee,
});
