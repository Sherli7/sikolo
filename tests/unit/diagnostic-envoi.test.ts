import { describe, expect, it, vi } from "vitest";
import { envoyerSansEtat } from "@/app/(public)/diagnostic-express/envoi";

describe("envoyerSansEtat", () => {
  it("n'envoie au serveur que le formulaire, jamais le résultat précédent, et numérote les envois", async () => {
    const action = vi.fn(async () => ({ statut: "erreur" as const, message: "serveur" as const }));
    const envoyer = envoyerSansEtat(action);
    const fd = new FormData();
    const premier = await envoyer({}, fd);
    expect(action).toHaveBeenCalledWith(fd);
    expect(action.mock.calls[0]).toHaveLength(1);
    expect(premier.envoi).toBe(1);
    expect((await envoyer(premier, fd)).envoi).toBe(2);
  });
});
