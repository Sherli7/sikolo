import type { ReactNode } from "react";
import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { NATURES, NIVEAUX, type Nature } from "../constantes";
import type { ConstatRapport, ModeleRapport, RecommandationRapport } from "../rapport";
import { FUSEAU_AGENCE, formaterDate } from "@/lib/espace/format";

export type Traduire = (cle: string, valeurs?: Record<string, string | number>) => string;
export type ImageRapport = { data: Buffer; format: "png" | "jpg" };

/** Couleurs de la charte (globals.css). */
const C = { bleu: "#5b7db8", bleuFonce: "#4a6ca6", beige: "#c9a88a", beigeFonce: "#7a5c42", creme: "#f8f7f5", texte: "#2e2e2e", filet: "#d9d4cc" };

const s = StyleSheet.create({
  page: { fontFamily: "Montserrat", fontSize: 10, lineHeight: 1.5, color: C.texte, paddingTop: 56, paddingBottom: 64, paddingHorizontal: 56 },
  garde: { backgroundColor: C.creme, padding: 64, fontFamily: "Montserrat", color: C.texte },
  logo: { width: 84, height: 84 },
  gardeTitre: { fontFamily: "Playfair Display", fontWeight: 700, fontSize: 28, lineHeight: 1.2, color: C.bleuFonce, marginTop: 120 },
  gardeInstitution: { fontFamily: "Playfair Display", fontWeight: 600, fontSize: 18, marginTop: 24 },
  gardeMission: { fontSize: 12, marginTop: 8 },
  gardeFilet: { borderTopWidth: 2, borderTopColor: C.beige, width: 96, marginVertical: 28 },
  gardeLigne: { fontSize: 10, marginTop: 4 },
  gardeConfidentiel: { position: "absolute", left: 64, right: 64, top: 760, fontSize: 9, fontStyle: "italic", color: C.beigeFonce },
  h1: { fontFamily: "Playfair Display", fontWeight: 700, fontSize: 20, lineHeight: 1.3, color: C.bleuFonce, marginBottom: 14, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: C.bleuFonce },
  h2: { fontFamily: "Playfair Display", fontWeight: 600, fontSize: 14, color: C.bleuFonce, marginTop: 16, marginBottom: 6 },
  h3: { fontWeight: 600, fontSize: 11, marginTop: 10, marginBottom: 4 },
  paragraphe: { marginBottom: 8 },
  petit: { fontSize: 9, color: C.beigeFonce },
  constat: { marginBottom: 8, paddingLeft: 8, borderLeftWidth: 2, borderLeftColor: C.filet },
  ligneMeta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginBottom: 2 },
  pastille: { fontSize: 8, fontWeight: 600, color: C.beigeFonce, backgroundColor: "#efe5db", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1, marginRight: 6 },
  reco: { marginBottom: 10, padding: 8, borderWidth: 1, borderColor: C.filet, borderRadius: 4 },
  recoTitre: { fontWeight: 600, fontSize: 11, marginBottom: 4 },
  tableau: { borderWidth: 1, borderColor: C.filet, marginTop: 6 },
  ligneEntete: { flexDirection: "row", backgroundColor: C.bleuFonce, color: "#ffffff", fontWeight: 600, fontSize: 9 },
  ligne: { flexDirection: "row", borderTopWidth: 1, borderTopColor: C.filet, fontSize: 9 },
  cellule: { padding: 5 },
  figure: { marginBottom: 18, alignItems: "center" },
  image: { maxWidth: 480, maxHeight: 520, objectFit: "contain" },
  legende: { fontWeight: 600, fontSize: 10, marginTop: 6, textAlign: "center" },
  // Placé depuis le haut (A4 : 841,89 pt) : avec un interligne de page, @react-pdf perd les éléments placés par « bottom ».
  pied: { position: "absolute", left: 56, right: 56, top: 798, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: C.beigeFonce, borderTopWidth: 1, borderTopColor: C.filet, paddingTop: 6 },
  filigrane: { position: "absolute", top: 360, left: 0, right: 0, textAlign: "center", fontFamily: "Playfair Display", fontWeight: 700, fontSize: 110, color: C.beige, opacity: 0.18, transform: "rotate(-35deg)" },
});

const courte = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeZone: FUSEAU_AGENCE });
const dateCourte = (iso: string) => courte.format(new Date(iso));

type Props = { modele: ModeleRapport; t: Traduire; projet: boolean; version: number | null; genereLe: string; logo: Buffer | null; images: Map<string, ImageRapport> };

/** Rapport d'audit, A4 portrait, structure du § 6.5 de la conception. */
export function DocumentRapport({ modele: m, t, projet, version, genereLe, logo, images }: Props) {
  const nature = (n: Nature) => t(`natures.${n}`);
  const decor = (
    <>
      {projet && (
        <Text style={s.filigrane} fixed>
          {t("filigrane")}
        </Text>
      )}
      <View style={s.pied} fixed>
        <Text>{t("pied")}</Text>
        <Text render={({ pageNumber, totalPages }) => t("page", { page: pageNumber, total: totalPages })} />
      </View>
    </>
  );
  const page = (cle: string, enfants: ReactNode) => (
    <Page key={cle} size="A4" style={s.page} wrap>
      {decor}
      {enfants}
    </Page>
  );
  const texteRedige = (texte: string) =>
    texte
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p, i) => (
        <Text key={i} style={s.paragraphe}>
          {p}
        </Text>
      ));

  const constat = (c: ConstatRapport) => (
    <View key={c.id} style={s.constat} wrap>
      <View style={s.ligneMeta}>
        <Text style={s.pastille}>{nature(c.nature)}</Text>
        <Text style={s.petit}>{t("constatMeta", { date: formaterDate(c.date), support: c.support })}</Text>
      </View>
      <Text>{c.constat}</Text>
      {c.figures.length > 0 && <Text style={s.petit}>{t("renvoi", { nombre: c.figures.length, numeros: c.figures.join(", ") })}</Text>}
    </View>
  );

  const recommandation = (r: RecommandationRapport, i: number) => (
    <View key={i} style={s.reco} wrap>
      <Text style={s.recoTitre} minPresenceAhead={60}>
        {r.intitule}
      </Text>
      <View style={s.ligneMeta}>
        <Text style={s.pastille}>{t("effet", { valeur: t(`valeurs.${r.effet}`) })}</Text>
        <Text style={s.pastille}>{t("effort", { valeur: t(`valeurs.${r.effort}`) })}</Text>
      </View>
      {r.description.trim() !== "" && <Text style={{ marginTop: 4 }}>{r.description}</Text>}
      {r.constats.length > 0 && (
        <Text style={[s.petit, { marginTop: 4 }]}>
          {t("fondements", { liste: r.constats.map((c) => t("constatRef", { niveau: c.niveau, date: formaterDate(c.date) })).join(" ; ") })}
        </Text>
      )}
    </View>
  );

  const colonnesPlan: { cle: "recommandation" | "intitule" | "responsable" | "echeance" | "indicateur"; titre: string; largeur: string }[] = [
    { cle: "recommandation", titre: t("colonnes.recommandation"), largeur: "24%" },
    { cle: "intitule", titre: t("colonnes.action"), largeur: "24%" },
    { cle: "responsable", titre: t("colonnes.responsable"), largeur: "17%" },
    { cle: "echeance", titre: t("colonnes.echeance"), largeur: "12%" },
    { cle: "indicateur", titre: t("colonnes.indicateur"), largeur: "23%" },
  ];

  const pages: ReactNode[] = [];

  pages.push(
    <Page key="garde" size="A4" style={s.garde}>
      {projet && (
        <Text style={s.filigrane} fixed>
          {t("filigrane")}
        </Text>
      )}
      {/* eslint-disable-next-line jsx-a11y/alt-text -- Image de @react-pdf/renderer : le PDF n'a pas d'attribut alt, la légende décrit la figure. */}
      {logo && <Image src={{ data: logo, format: "png" }} style={s.logo} />}
      <Text style={s.gardeTitre}>{t("titre")}</Text>
      <Text style={s.gardeInstitution}>{m.mission.institution}</Text>
      <Text style={s.gardeMission}>{m.mission.titre}</Text>
      <View style={s.gardeFilet} />
      <Text style={s.gardeLigne}>{m.periode ? t("periode", { debut: formaterDate(m.periode.debut), fin: formaterDate(m.periode.fin) }) : t("periodeVide")}</Text>
      <Text style={s.gardeLigne}>{projet || version === null ? t("projet", { date: formaterDate(genereLe) }) : t("version", { version, date: formaterDate(genereLe) })}</Text>
      <Text style={s.gardeLigne}>{m.mission.consultant ? t("consultant", { nom: m.mission.consultant }) : t("consultantAbsent")}</Text>
      <Text style={s.gardeConfidentiel}>{t("confidentiel", { institution: m.mission.institution })}</Text>
    </Page>,
  );

  const sections: ReactNode[] = [];
  if (m.redaction.synthese.trim())
    sections.push(
      <View key="synthese">
        <Text style={s.h1}>{t("sections.synthese")}</Text>
        {texteRedige(m.redaction.synthese)}
      </View>,
    );
  if (m.redaction.contexte.trim())
    sections.push(
      <View key="contexte" break={sections.length > 0}>
        <Text style={s.h1}>{t("sections.contexte")}</Text>
        {texteRedige(m.redaction.contexte)}
      </View>,
    );
  sections.push(
    <View key="methode" break={sections.length > 0}>
      <Text style={s.h1}>{t("sections.methode")}</Text>
      <Text style={s.paragraphe}>{t("methode.niveaux")}</Text>
      <Text style={s.paragraphe}>{t("methode.natures")}</Text>
      <Text style={s.paragraphe}>{t("methode.chiffres", { total: m.totalObservations })}</Text>
      {m.totalObservations > 0 && (
        <View style={s.tableau} wrap={false}>
          <View style={s.ligneEntete}>
            <Text style={[s.cellule, { width: "36%" }]}>{t("methode.colonneNiveau")}</Text>
            {NATURES.map((n) => (
              <Text key={n} style={[s.cellule, { width: "16%", textAlign: "center" }]}>
                {nature(n)}
              </Text>
            ))}
          </View>
          {NIVEAUX.map((niveau) => (
            <View key={niveau} style={s.ligne}>
              <Text style={[s.cellule, { width: "36%" }]}>{t(`niveaux.${niveau}`)}</Text>
              {NATURES.map((n) => (
                <Text key={n} style={[s.cellule, { width: "16%", textAlign: "center" }]}>
                  {String(m.comptages[niveau][n])}
                </Text>
              ))}
            </View>
          ))}
        </View>
      )}
      <Text style={[s.paragraphe, { marginTop: 8 }]}>{m.supports.length ? t("methode.supports", { liste: m.supports.join(", ") }) : t("methode.supportsVide")}</Text>
    </View>,
  );
  pages.push(page("ouverture", sections));

  pages.push(
    page(
      "constats",
      <>
        <Text style={s.h1}>{t("sections.constats")}</Text>
        {NIVEAUX.map((niveau) => {
          const n = m.niveaux[niveau];
          const vide = n.criteres.length === 0 && n.autres.length === 0;
          return (
            <View key={niveau}>
              <Text style={s.h2} minPresenceAhead={60}>
                {t(`niveaux.${niveau}`)}
              </Text>
              {vide && <Text style={s.paragraphe}>{t("aucunConstat")}</Text>}
              {n.criteres.map((c) => (
                <View key={c.libelle}>
                  <Text style={s.h3} minPresenceAhead={40}>
                    {c.libelle}
                  </Text>
                  {c.observations.map(constat)}
                </View>
              ))}
              {n.autres.length > 0 && (
                <View>
                  <Text style={s.h3} minPresenceAhead={40}>
                    {t("autres")}
                  </Text>
                  {n.autres.map(constat)}
                </View>
              )}
              {n.nonObserves.length > 0 && (
                <View wrap={false} style={{ marginTop: 6 }}>
                  <Text style={s.h3}>{t("nonObserve")}</Text>
                  <Text style={s.petit}>{t("nonObserveIntro")}</Text>
                  {n.nonObserves.map((libelle) => (
                    <Text key={libelle} style={{ fontSize: 9 }}>
                      {`– ${libelle}`}
                    </Text>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </>,
    ),
  );

  pages.push(
    page(
      "recommandations",
      <>
        <Text style={s.h1}>{t("sections.recommandations")}</Text>
        {(["seul", "direction"] as const).map((g) => (
          <View key={g}>
            <Text style={s.h2} minPresenceAhead={60}>
              {t(`groupes.${g}`)}
            </Text>
            {m.recommandations[g].length === 0 ? <Text style={s.paragraphe}>{t("groupeVide")}</Text> : m.recommandations[g].map(recommandation)}
          </View>
        ))}
      </>,
    ),
  );

  pages.push(
    page(
      "plan",
      <>
        <Text style={s.h1}>{t("sections.plan")}</Text>
        {m.plan.length === 0 ? (
          <Text>{t("planVide")}</Text>
        ) : (
          <View style={s.tableau}>
            <View style={s.ligneEntete} fixed>
              {colonnesPlan.map((c) => (
                <Text key={c.cle} style={[s.cellule, { width: c.largeur }]}>
                  {c.titre}
                </Text>
              ))}
            </View>
            {m.plan.map((l, i) => (
              <View key={i} style={s.ligne} wrap={false}>
                {colonnesPlan.map((c) => (
                  <Text key={c.cle} style={[s.cellule, { width: c.largeur }]}>
                    {c.cle === "echeance" ? dateCourte(l.echeance) : l[c.cle]}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        )}
        {m.redaction.conclusion.trim() !== "" && (
          <View break>
            <Text style={s.h1}>{t("sections.conclusion")}</Text>
            {texteRedige(m.redaction.conclusion)}
          </View>
        )}
      </>,
    ),
  );

  if (m.figures.length > 0)
    pages.push(
      page(
        "annexes",
        <>
          <Text style={s.h1}>{t("sections.annexes")}</Text>
          {m.figures.map((f) => {
            const image = images.get(f.captureId);
            return (
              <View key={f.numero} style={s.figure} wrap={false}>
                {/* eslint-disable-next-line jsx-a11y/alt-text -- Image de @react-pdf/renderer : le PDF n'a pas d'attribut alt, la légende décrit la figure. */}
                {image && <Image src={image} style={s.image} />}
                <Text style={s.legende}>{f.legende.trim() ? t("figure", { numero: f.numero, legende: f.legende.trim() }) : t("figureSansLegende", { numero: f.numero })}</Text>
                <Text style={s.petit}>{t("figureMeta", { date: formaterDate(f.capture_le), support: f.support, niveau: f.niveau })}</Text>
              </View>
            );
          })}
        </>,
      ),
    );

  return (
    <Document title={`${t("titre")} – ${m.mission.institution}`} author="SIKOLO Agence Conseil" language="fr">
      {pages}
    </Document>
  );
}
