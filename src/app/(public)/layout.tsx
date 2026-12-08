import { EnTete } from "@/components/site/en-tete";
import { LienEvitement } from "@/components/site/lien-evitement";
import { PiedDePage } from "@/components/site/pied-de-page";

export default function LayoutPublic({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LienEvitement />
      <EnTete />
      <main id="contenu" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <PiedDePage />
    </>
  );
}
