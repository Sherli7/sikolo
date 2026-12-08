import { EnTete } from "@/components/site/en-tete";
import { LienEvitement } from "@/components/site/lien-evitement";
import { PiedDePage } from "@/components/site/pied-de-page";
import { chargerParametresPublics, chargerReseauxSociaux } from "@/lib/donnees-publiques-cache";

export default async function LayoutPublic({ children }: { children: React.ReactNode }) {
  const [parametres, reseaux] = await Promise.all([chargerParametresPublics(), chargerReseauxSociaux()]);
  return (
    <>
      <LienEvitement />
      <EnTete />
      <main id="contenu" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <PiedDePage parametres={parametres} reseaux={reseaux} />
    </>
  );
}
