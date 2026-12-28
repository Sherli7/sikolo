/** Types reconnus sur les premiers octets, jamais sur l'extension ni l'en-tête annoncé (une page d'erreur HTML est refusée). */
export type TypeImage = "image/png" | "image/jpeg" | "image/webp" | "image/svg+xml";
export type TypePolice = "font/woff2" | "font/woff" | "font/ttf" | "font/otf";

const commence = (o: Buffer, signature: number[] | string, decalage = 0) => {
  const octets = typeof signature === "string" ? [...Buffer.from(signature, "latin1")] : signature;
  return o.length >= decalage + octets.length && octets.every((b, i) => o[decalage + i] === b);
};

export function typeImage(o: Buffer): TypeImage | null {
  if (commence(o, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (commence(o, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (commence(o, "RIFF") && commence(o, "WEBP", 8)) return "image/webp";
  // SVG : un texte dont la première balise, après la déclaration XML et les commentaires, est <svg.
  const debut = o.subarray(0, 1024).toString("utf8").replace(/^\uFEFF/, "");
  const sansPreambule = debut.replace(/^(\s|<\?xml[^>]*\?>|<!--[\s\S]*?-->|<!doctype svg[^>]*>)*/i, "");
  return /^<svg[\s>]/i.test(sansPreambule) ? "image/svg+xml" : null;
}

export function typePolice(o: Buffer): TypePolice | null {
  if (commence(o, "wOF2")) return "font/woff2";
  if (commence(o, "wOFF")) return "font/woff";
  if (commence(o, [0x00, 0x01, 0x00, 0x00]) || commence(o, "true")) return "font/ttf";
  if (commence(o, "OTTO")) return "font/otf";
  return null;
}

export function enDataUrl(o: Buffer, type: TypeImage | TypePolice): string {
  return `data:${type};base64,${o.toString("base64")}`;
}
