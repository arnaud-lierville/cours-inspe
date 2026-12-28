import {
  STATUTS,
  TYPES,
  adresseBd,
  adresseLecture,
  adressePdf,
  bdDe,
  corrigeDe,
  enonceDe,
  estCorrige,
  niveauDe,
  nonPublieVisible,
  statutsVisibles,
  titreCourt,
  typeDe,
} from "./donnees";
import { icone } from "./icones";
import { lienExterne, pluriel, poids, t, url } from "./texte";
import type { Carte, Document, Statut } from "./types";

export const lienDocument = (d: Document, contenu: string, classe = ""): string =>
  `<a class="${classe}" href="${adresseLecture(d)}">${contenu}</a>`;

/** Le PDF lui-même, dans un autre onglet. Protégé, il s'ouvre par un bouton : le navigateur doit d'abord le déchiffrer. */
export const lienPdf = (d: Document, contenu: string, classe = ""): string =>
  d.chiffre
    ? `<button type="button" class="${classe}" data-ouvrir="${t(d.fichier)}">${contenu}</button>`
    : `<a class="${classe}" href="${url(adressePdf(d))}" target="_blank" rel="noopener">${contenu}</a>`;

export function etiquetteType(d: Document): string {
  const type = TYPES[typeDe(d)];
  const corrige = `<span class="etiquette etiquette-corrige" data-famille="${type.famille}">${icone("coche")}Corrigé</span>`;
  return `<span class="etiquettes"><span class="etiquette" data-famille="${type.famille}">${icone(type.icone)}${type.nom}</span>${estCorrige(d) ? corrige : ""}</span>`;
}

export const pastilleStatut = (s: Statut): string =>
  `<span class="pastille" data-statut="${s}">${icone(STATUTS[s].icone)}${STATUTS[s].nom}</span>`;

export const pastilleNonPublie = (): string => `<span class="pastille">${icone("verrou")}Non publié</span>`;

/** Le cran pour l'enseignant, « Non publié » pour les collègues, rien pour les étudiants. */
export const repereStatut = (d: Document): string =>
  d.statut === "public" || !nonPublieVisible ? "" : statutsVisibles ? pastilleStatut(d.statut) : pastilleNonPublie();

function carteDocument(d: Document, balise: "li" | "div" = "li"): string {
  const niveau = niveauDe(d);
  const pdf = url(adressePdf(d));
  const bd = bdDe(d);
  const actions = d.chiffre
    ? `<button type="button" class="bouton-icone" data-telecharger="${t(d.fichier)}" aria-label="Télécharger : ${t(d.titre)}" title="Télécharger">${icone("telecharger")}</button>`
    : `<button type="button" class="bouton-icone" data-copier="${adresseLecture(d)}" aria-label="Copier le lien : ${t(d.titre)}" title="Copier le lien">${icone("lien")}</button>
      <a class="bouton-icone" href="${pdf}" download aria-label="Télécharger : ${t(d.titre)}" title="Télécharger">${icone("telecharger")}</a>`;
  return `<${balise} class="document${statutsVisibles ? ` document-${d.statut}` : ""}" data-niveau="${niveau}">
    <div class="document-texte">
      ${etiquetteType(d)}
      <h3>${lienDocument(d, t(titreCourt(d)), "document-lien")}</h3>
      <p class="document-detail">${t(d.detail)}</p>
      ${repereStatut(d)}
      ${bd && bd !== d ? `<a class="document-bd" href="${adresseBd(bd)}">${icone("bd")}Lire la BD</a>` : ""}
    </div>
    <div class="document-pied">
      <span class="niveau">${niveau}</span>
      <span class="document-taille">${pluriel(d.pages, "page")}, ${poids(d.octets)}</span>
      ${actions}
    </div>
  </${balise}>`;
}

/** L'énoncé posé sur son corrigé : la carte ouvre l'un, la bande qui dépasse ouvre l'autre. */
const pileCorrige = (enonce: Document, corrige: Document): string => `<li class="pile">
    ${carteDocument(enonce, "div")}
    <a class="pile-corrige${statutsVisibles ? ` document-${corrige.statut}` : ""}" href="${adresseLecture(corrige)}" data-famille="${TYPES[typeDe(corrige)].famille}">
      <span class="pile-nom">${icone("coche")}Corrigé<span class="hors-ecran"> : ${t(titreCourt(corrige))}</span></span>
      ${repereStatut(corrige)}
      <span class="pile-pages">${pluriel(corrige.pages, "page")}</span>
    </a>
  </li>`;

/** Un corrigé ne garde sa propre carte que si son énoncé n'est pas dans la liste. */
export function grilleDocuments(liste: Document[]): string {
  const presents = new Set(liste);
  const cartes = liste.map((d) => {
    const enonce = enonceDe(d);
    if (enonce && presents.has(enonce)) return "";
    const corrige = corrigeDe(d);
    return corrige && presents.has(corrige) ? pileCorrige(d, corrige) : carteDocument(d);
  });
  return `<ul class="grille">${cartes.join("")}</ul>`;
}

export const grilleVignettes = (cartes: Carte[]): string =>
  `<ul class="grille vignettes">${cartes
    .map(
      (c) => `<li class="vignette">
      <img src="images/${url(c.image)}" alt="" width="1200" height="675" loading="lazy">
      <div>
        <h3>${lienExterne(c.url, t(c.titre) + icone("externe"))}</h3>
        <p>${t(c.detail)}</p>
        ${c.cycles ? `<p class="cycles">${t(c.cycles)}</p>` : ""}
      </div>
    </li>`,
    )
    .join("")}</ul>`;

/* Messages brefs */

let minuteur = 0;

export function toast(message: string, erreur = false): void {
  const zone = document.querySelector<HTMLElement>("#toast")!;
  zone.innerHTML = `<p class="toast${erreur ? " toast-erreur" : ""}">${icone(erreur ? "alerte" : "coche")}<span>${t(message)}</span></p>`;
  clearTimeout(minuteur);
  minuteur = window.setTimeout(() => zone.replaceChildren(), erreur ? 6000 : 2500);
}

export async function copier(texte: string, succes: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(texte);
    toast(succes);
  } catch {
    toast("Le navigateur a refusé la copie.", true);
  }
}

export const copierLien = (adresse: string) => copier(new URL(adresse, location.href).href, "Lien copié");

/* Demande de confirmation : Échap et un clic à côté valent refus. */

export function confirmer(titre: string, lignes: string[], oui: string, non = "Annuler"): Promise<boolean> {
  const fenetre = document.createElement("dialog");
  fenetre.className = "modale";
  fenetre.setAttribute("aria-labelledby", "confirmer-titre");
  fenetre.innerHTML = `<form method="dialog" class="modale-corps">
      <h2 id="confirmer-titre">${t(titre)}</h2>
      ${lignes.map((l) => `<p>${t(l)}</p>`).join("")}
      <div class="modale-choix">
        <button class="bouton" value="non">${t(non)}</button>
        <button class="bouton plein" value="oui">${t(oui)}</button>
      </div>
    </form>`;
  document.body.append(fenetre);
  fenetre.addEventListener("click", (e) => {
    if (e.target === fenetre) fenetre.close();
  });
  return new Promise((resoudre) => {
    fenetre.addEventListener("close", () => {
      fenetre.remove();
      resoudre(fenetre.returnValue === "oui");
    });
    fenetre.showModal();
  });
}
