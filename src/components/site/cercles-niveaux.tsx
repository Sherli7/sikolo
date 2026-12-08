/**
 * Les trois niveaux d'audit en cercles concentriques, en écho au cercle du logotype :
 * au centre les conditions, puis ce qui est émis, puis ce qui est reçu par les publics.
 * Purement illustratif : le contenu est donné par la liste qui l'accompagne.
 */
export function CerclesNiveaux() {
  return (
    <svg viewBox="0 0 320 320" className="h-auto w-full max-w-[20rem]" aria-hidden="true" focusable="false">
      <circle cx="160" cy="160" r="152" fill="#ffffff" stroke="#5b7db8" strokeWidth="3" />
      <circle cx="160" cy="160" r="104" fill="#f8f7f5" stroke="#c9a88a" strokeWidth="3" />
      <circle cx="160" cy="160" r="56" fill="#5b7db8" />
      <text x="160" y="176" textAnchor="middle" className="font-titre" fontSize="44" fill="#ffffff">
        1
      </text>
      <text x="160" y="96" textAnchor="middle" className="font-titre" fontSize="32" fill="#7a5c42">
        2
      </text>
      <text x="160" y="44" textAnchor="middle" className="font-titre" fontSize="28" fill="#4a6ca6">
        3
      </text>
    </svg>
  );
}
