import { grilleDocuments, grilleVignettes, lienDocument, pastilleStatut } from "./composants";
import { NIVEAUX, STATUTS, TYPES, documents, officiel, outils, ressourcesDe, statutsVisibles, typeDe } from "./donnees";
import { icone } from "./icones";
import { lienExterne, markdown, t, url } from "./texte";
import type { Cours, Document, Rubrique, Statut, TypeDoc } from "./types";

/** Combien de documents du cours à chaque cran ; un clic filtre la page, un second annule. */
function compteurStatuts(c: Cours, docs: Document[], choix: Statut | null): string {
  const liens = (Object.keys(STATUTS) as Statut[]).flatMap((s) => {
    const n = docs.filter((d) => d.statut === s).length;
    const actif = choix === s;
    return n
      ? `<li><a href="#/cours/${c.id}${actif ? "" : `?statut=${s}`}"${actif ? ' aria-current="true"' : ""}>${icone(STATUTS[s].icone)}${n} ${n > 1 ? STATUTS[s].pluriel : STATUTS[s].nom.toLowerCase()}${actif ? icone("fermer") : ""}</a></li>`
      : [];
  });
  return `<ul class="compteur" aria-label="Filtrer par statut">${liens.join("")}</ul>`;
}

export function pageCours(c: Cours, choix: Statut | null): string {
  const tous = documents.filter((d) => d.cours === c.id);
  const liste = tous.filter((d) => !choix || d.statut === choix);
  const carte = liste.find((d) => typeDe(d) === "CM");
  const image =
    carte?.image &&
    `<img ${carte.chiffre ? "data-chiffre" : "src"}="${carte.chiffre ? "" : "images/"}${url(carte.image)}" alt="${t(carte.imageAlt ?? "")}" width="2800" height="1740">`;
  const sections = (Object.keys(TYPES) as TypeDoc[])
    .filter((type) => type !== "CM")
    .map((type) => ({ type, docs: liste.filter((d) => typeDe(d) === type) }))
    .filter((s) => s.docs.length)
    .map(({ type, docs }) => {
      const titre = docs.length > 1 ? TYPES[type].pluriel : TYPES[type].nom;
      return `<section class="groupe"><h2>${titre}</h2>${grilleDocuments(docs)}</section>`;
    });
  const ressources = choix ? "" : ressourcesDe(c.id);

  return `<div class="page" data-niveau="${c.niveau}">
    <header class="page-tete">
      <p class="surtitre">${NIVEAUX[c.niveau]}</p>
      <h1 tabindex="-1">${t(c.titre)}</h1>
      <p>${t(c.sousTitre)}</p>
      ${statutsVisibles ? compteurStatuts(c, tous, choix) : ""}
      ${c.prive ? "" : `<button type="button" class="bouton" data-copier="#/cours/${c.id}">${icone("lien")}<span>Copier le lien du cours</span></button>`}
    </header>
    ${
      carte
        ? `<figure class="carte-mentale">
      ${image ? lienDocument(carte, image, "carte-image") : ""}
      <figcaption>${lienDocument(carte, `${icone("carte")}Ouvrir la carte mentale à imprimer`, "carte-lien")}${statutsVisibles && carte.statut !== "public" ? pastilleStatut(carte.statut) : ""}</figcaption>
    </figure>`
        : ""
    }
    ${sections.join("")}
    ${liste.length ? "" : `<p class="vide">Aucun document à ce statut.</p>`}
    ${ressources ? `<section class="groupe ressources"><h2>Ressources</h2>${markdown(ressources)}</section>` : ""}
  </div>`;
}

const rubriques = (liste: Rubrique[]) =>
  liste
    .map(
      (r) => `<section class="groupe"><h2>${t(r.rubrique)}</h2>
      ${r.note ? `<p class="note">${t(r.note)}</p>` : ""}${grilleVignettes(r.cartes)}</section>`,
    )
    .join("");

const tete = (titre: string, texte: string, date: string) => `<header class="page-tete">
    <h1 tabindex="-1">${titre}</h1>
    <p>${texte}</p>
    <p class="note">Page mise à jour le ${date}.</p>
  </header>`;

export const pageOutils = (): string => `<div class="page">
  ${tete(
    "Outils",
    `Sauf mention contraire, ces outils sont d’A. Lierville ; la plupart sont réunis sur son site ${lienExterne("https://arnaud-lierville.github.io/", "Maths en classe !")}`.replaceAll(" ;", "\u00a0;"),
    outils.miseAJour,
  )}
  ${rubriques(outils.rubriques)}
</div>`;

export const pageOfficiel = (): string => `<div class="page">
  ${tete("Ressources officielles", "Programmes, livrets et guides de mathématiques, de la maternelle à la 6e.", officiel.miseAJour)}
  <section class="groupe"><h2>Programmes</h2>
    <ul class="programmes">${officiel.programmes
      .map(
        (p) => `<li>
        <h3>${lienExterne(p.url, t(p.titre) + icone("externe"))}</h3>
        <dl>
          <div><dt>Parution</dt><dd>${lienExterne(p.parutionUrl, t(p.parution))}</dd></div>
          <div><dt>Application</dt><dd>${t(p.application)}</dd></div>
        </dl>
      </li>`,
      )
      .join("")}</ul>
    <p>${lienExterne(officiel.calendrier.url, t(officiel.calendrier.titre))}</p>
  </section>
  ${rubriques(officiel.rubriques)}
</div>`;
