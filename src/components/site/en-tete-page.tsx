type Props = { titre: string; intro?: string; children?: React.ReactNode };

/** Titre de page et chapeau, alignés à gauche, longueur de ligne limitée. */
export function EnTetePage({ titre, intro, children }: Props) {
  return (
    <header className="border-b border-border bg-white">
      <div className="mx-auto max-w-6xl px-4 pt-14 pb-12 sm:pt-20">
        <h1 className="max-w-3xl text-4xl leading-tight font-semibold text-bleu sm:text-5xl">{titre}</h1>
        {intro && <p className="mt-6 max-w-[62ch] text-lg leading-relaxed">{intro}</p>}
        {children}
      </div>
    </header>
  );
}
