import { BlockList, isIP } from "node:net";

/** Plages qu'un visiteur ne doit jamais pouvoir faire lire par notre serveur (réseau interne, cloud, réservé). */
const INTERDITES = new BlockList();
for (const [reseau, prefixe] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) {
  INTERDITES.addSubnet(reseau, prefixe, "ipv4");
}
for (const [reseau, prefixe] of [
  ["::", 128], ["::1", 128], ["64:ff9b::", 96], ["100::", 64], ["2001:db8::", 32], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8],
] as const) {
  INTERDITES.addSubnet(reseau, prefixe, "ipv6");
}

/** Vrai si l'IP est interne, réservée ou invalide. Une IPv4 mappée en IPv6 est testée comme IPv4. */
export function estIpInterdite(ip: string): boolean {
  const mappee = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  const adresse = mappee ? mappee[1] : ip;
  const famille = isIP(adresse);
  if (famille === 0) return true;
  return INTERDITES.check(adresse, famille === 4 ? "ipv4" : "ipv6");
}
