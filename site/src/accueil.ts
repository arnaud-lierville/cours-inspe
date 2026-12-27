/** Page d'accueil : une carte par cours, rangée par niveau. */
import { prochainesSeances } from "./calendrier";
import { pastilleNonPublie } from "./composants";
import { NIVEAUX, cours, documents, nonPublieVisible } from "./donnees";
import { icone } from "./icones";
import { pluriel, t } from "./texte";
import type { Cours, Niveau } from "./types";

const ORDRE: Niveau[] = ["M1", "L1"];

function carteCours(c: Cours): string {
  const n = documents.filter((d) => d.cours === c.id).length;
  return `<li class="carte-cours">
    <div class="visuel" aria-hidden="true">${c.visuel ?? icone("cours")}</div>
    <div class="carte-cours-texte">
      <h3><a href="#/cours/${c.id}">${t(c.titre)}</a></h3>
      <p>${t(c.sousTitre)}</p>
      <p class="carte-cours-pied">${pluriel(n, "document")}${c.prive && nonPublieVisible ? pastilleNonPublie() : ""}${icone("fleche")}</p>
    </div>
  </li>`;
}

export const pageAccueil = (): string => `
  <section class="ouverture">
    <h1 tabindex="-1">Enseigner les maths à l’école</h1>
    <p>Cours, situations de classe et activités pour les étudiants de l’Inspé.</p>
    <a class="bouton" href="#/documents">${icone("loupe")}Chercher un document</a>
  </section>
  ${prochainesSeances(ORDRE)}
  ${ORDRE.map((niveau) => ({ niveau, liste: cours.filter((c) => c.niveau === niveau) }))
    .filter((g) => g.liste.length)
    .map(
      ({ niveau, liste }) => `<section class="groupe" data-niveau="${niveau}">
        <h2>${NIVEAUX[niveau]}</h2>
        <ul class="grille grille-cours">${liste.map(carteCours).join("")}</ul>
      </section>`,
    )
    .join("")}`;
