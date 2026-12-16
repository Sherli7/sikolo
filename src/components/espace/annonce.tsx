"use client";

import { createContext, useCallback, useContext, useState } from "react";

type Annoncer = (texte: string, cible?: () => HTMLElement | null) => void;

const Contexte = createContext<Annoncer>(() => {});

/** Place le focus sur l'élément, en le rendant focalisable s'il ne l'est pas (titre de section, par exemple). */
function focaliser(el: HTMLElement) {
  if (!el.matches("a[href], button, input, select, textarea, [tabindex]"))
    el.setAttribute("tabindex", "-1");
  el.focus();
}

/**
 * Message de page annoncé poliment, et focus replacé après une action qui fait disparaître son bouton
 * (suppression, changement de groupe). La cible est cherchée pendant 3 secondes au plus, le temps que la page
 * rafraîchie soit affichée.
 */
export function ZoneAnnonce({ children }: { children: React.ReactNode }) {
  const [texte, setTexte] = useState("");
  const annoncer = useCallback<Annoncer>((message, cible) => {
    // Vidée puis remplie à l'image suivante : un message identique au précédent est ainsi relu.
    setTexte("");
    requestAnimationFrame(() => setTexte(message));
    if (!cible) return;
    // La cible peut apparaître puis être remplacée (carte recréée dans un autre groupe) : le focus la suit
    // pendant 3 secondes, sauf si la personne l'a déjà porté ailleurs.
    const limite = performance.now() + 3000;
    let suivie: HTMLElement | null = null;
    const chercher = () => {
      const actif = document.activeElement;
      if (suivie && actif !== suivie && actif !== document.body && actif?.isConnected) return;
      const el = cible();
      if (el?.isConnected && el !== suivie) {
        focaliser(el);
        suivie = el;
      }
      if (performance.now() < limite) requestAnimationFrame(chercher);
    };
    requestAnimationFrame(chercher);
  }, []);
  return (
    <Contexte value={annoncer}>
      {children}
      <p
        role="status"
        className={
          texte
            ? "fixed bottom-4 left-4 z-40 max-w-sm rounded-md border border-border bg-white px-4 py-3 text-sm shadow-md"
            : "sr-only"
        }
      >
        {texte}
      </p>
    </Contexte>
  );
}

export const useAnnonce = () => useContext(Contexte);
