import { datesCours } from "./calendrier";
import { grilleDocuments, grilleVignettes, lienDocument, repereStatut } from "./composants";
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

/** Fait défiler la page d'un cours jusqu'à une rubrique (type de document ou « ressources »). */
export function allerRubrique(nom: string, defilement: ScrollBehavior = "smooth"): void {
  const titre = document.querySelector<HTMLElement>(`#rubrique-${CSS.escape(nom)} > h2`);
  const immobile = matchMedia("(prefers-reduced-motion: reduce)").matches;
  titre?.parentElement!.scrollIntoView({ behavior: immobile ? "instant" : defilement });
  titre?.focus({ preventScroll: true });
}

const RESSOURCES = "ressources";

function sommaire(c: Cours, types: { type: TypeDoc; docs: Document[] }[], ressources: boolean, choix: Statut | null): string {
  const suite = choix ? `?statut=${choix}` : "";
  const lien = (nom: string, contenu: string, famille = "") =>
    `<li><a href="#/cours/${c.id}/${nom}${suite}" data-rubrique="${nom}"${famille && ` data-famille="${famille}"`}>${contenu}</a></li>`;
  const liens = types.map(({ type, docs }) =>
    lien(type, `${icone(TYPES[type].icone)}${titreRubrique(type, docs)}<span class="nombre">${docs.length}</span>`, TYPES[type].famille),
  );
  if (ressources) liens.push(lien(RESSOURCES, `${icone("lien")}Ressources`));
  return liens.length > 1 ? `<nav class="sommaire" aria-label="Dans ce cours"><ul>${liens.join("")}</ul></nav>` : "";
}

const titreRubrique = (type: TypeDoc, docs: Document[]) => (docs.length > 1 ? TYPES[type].pluriel : TYPES[type].nom);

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
    .filter((s) => s.docs.length);
  const ressources = choix ? "" : ressourcesDe(c.id);

  return `<div class="page" data-niveau="${c.niveau}">
    <header class="page-tete">
      <nav class="fil" aria-label="Fil d’Ariane"><a href="#/">Cours</a>${icone("suite")}<span aria-current="page">${t(c.titre)}</span></nav>
      <p class="surtitre">${NIVEAUX[c.niveau]}</p>
      <h1 tabindex="-1">${t(c.titre)}</h1>
      <p>${t(c.sousTitre)}</p>
      ${statutsVisibles ? compteurStatuts(c, tous, choix) : ""}
      ${c.prive ? "" : `<button type="button" class="bouton" data-copier="#/cours/${c.id}">${icone("lien")}<span>Copier le lien du cours</span></button>`}
      ${datesCours(c)}
      ${sommaire(c, sections, ressources !== "", choix)}
    </header>
    ${
      carte
        ? `<figure class="carte-mentale">
      ${image ? lienDocument(carte, image, "carte-image") : ""}
      <figcaption>${lienDocument(carte, `${icone("carte")}Agrandir ou imprimer la carte mentale`, "carte-lien")}${repereStatut(carte)}</figcaption>
    </figure>`
        : ""
    }
    ${sections
      .map(
        ({ type, docs }) =>
          `<section class="groupe" id="rubrique-${type}"><h2 tabindex="-1">${titreRubrique(type, docs)}</h2>${grilleDocuments(docs)}</section>`,
      )
      .join("")}
    ${liste.length ? "" : `<p class="vide">Aucun document à ce statut.</p>`}
    ${ressources ? `<section class="groupe ressources" id="rubrique-${RESSOURCES}"><h2 tabindex="-1">Ressources</h2>${markdown(ressources)}</section>` : ""}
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
  <header class="page-tete">
    <h1 tabindex="-1">Outils</h1>
    <p>Des outils numériques pour manipuler au tableau, créés par A. Lierville sauf mention contraire.</p>
    <a class="bouton" href="https://arnaud-lierville.github.io/" target="_blank" rel="noopener">Voir le site « Maths en classe\u00a0! »${icone("externe")}</a>
    <p class="note">Page mise à jour le ${outils.miseAJour}.</p>
  </header>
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
