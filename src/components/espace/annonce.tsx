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
 * (suppression, changement de groupe). La cible est cherchée pendant quelques images, le temps que la page
 * rafraîchie soit affichée.
 */
export function ZoneAnnonce({ children }: { children: React.ReactNode }) {
  const [texte, setTexte] = useState("");
  const annoncer = useCallback<Annoncer>((message, cible) => {
    setTexte(message);
    if (!cible) return;
    let essais = 0;
    const chercher = () => {
      const el = cible();
      if (el?.isConnected) return focaliser(el);
      if (++essais < 30) requestAnimationFrame(chercher);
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
