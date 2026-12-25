import { STATUTS, TYPES, adressePdf, estCorrige, niveauDe, statutsVisibles, titreCourt, typeDe } from "./donnees";
import { icone } from "./icones";
import { lienExterne, pluriel, poids, t, url } from "./texte";
import type { Carte, Document, Statut } from "./types";

/** Un document protégé s'ouvre par un bouton : le navigateur doit d'abord le déchiffrer. */
export const lienDocument = (d: Document, contenu: string, classe = ""): string =>
  d.chiffre
    ? `<button type="button" class="${classe}" data-ouvrir="${t(d.fichier)}">${contenu}</button>`
    : `<a class="${classe}" href="${url(adressePdf(d))}" target="_blank" rel="noopener">${contenu}</a>`;

export function etiquetteType(d: Document): string {
  const type = TYPES[typeDe(d)];
  return `<span class="etiquette" data-famille="${type.famille}">${icone(type.icone)}${type.nom}${estCorrige(d) ? " · corrigé" : ""}</span>`;
}

export const pastilleStatut = (s: Statut): string =>
  `<span class="pastille" data-statut="${s}">${icone(STATUTS[s].icone)}${STATUTS[s].nom}</span>`;

export const pastilleNonPublie = (): string => `<span class="pastille">${icone("verrou")}Non publié</span>`;

export function carteDocument(d: Document): string {
  const niveau = niveauDe(d);
  const pdf = url(adressePdf(d));
  const actions = d.chiffre
    ? `<button type="button" class="bouton-icone" data-telecharger="${t(d.fichier)}" aria-label="Télécharger : ${t(d.titre)}" title="Télécharger">${icone("telecharger")}</button>`
    : `<button type="button" class="bouton-icone" data-copier="${pdf}" aria-label="Copier le lien : ${t(d.titre)}" title="Copier le lien">${icone("lien")}</button>
      <a class="bouton-icone" href="${pdf}" download aria-label="Télécharger : ${t(d.titre)}" title="Télécharger">${icone("telecharger")}</a>`;
  return `<li class="document${statutsVisibles ? ` document-${d.statut}` : ""}" data-niveau="${niveau}">
    <div class="document-texte">
      ${etiquetteType(d)}
      <h3>${lienDocument(d, t(titreCourt(d)), "document-lien")}</h3>
      <p class="document-detail">${t(d.detail)}</p>
      ${statutsVisibles && d.statut !== "public" ? pastilleStatut(d.statut) : ""}
    </div>
    <div class="document-pied">
      <span class="niveau">${niveau}</span>
      <span class="document-taille">${pluriel(d.pages, "page")}, ${poids(d.octets)}</span>
      ${actions}
    </div>
  </li>`;
}

export const grilleDocuments = (liste: Document[]): string =>
  `<ul class="grille">${liste.map((d) => carteDocument(d)).join("")}</ul>`;

export const grilleVignettes = (cartes: Carte[]): string =>
  `<ul class="grille vignettes">${cartes
    .map(
      (c) => `<li class="vignette">
      <img src="images/${url(c.image)}" alt="" width="1200" height="675" loading="lazy">
      <div>
        <h3>${lienExterne(c.url, t(c.titre) + icone("externe"))}</h3>
        <p>${t(c.detail)}</p>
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

/* Menu déroulant : un bouton et la liste qu'il ouvre */

export function installerMenu(menu: HTMLElement): void {
  const bouton = menu.querySelector("button")!;
  const liste = menu.querySelector<HTMLElement>(".menu-liste")!;
  const ouvrir = (oui: boolean) => {
    bouton.setAttribute("aria-expanded", String(oui));
    liste.hidden = !oui;
  };
  bouton.addEventListener("click", () => ouvrir(Boolean(liste.hidden)));
  liste.addEventListener("click", (e) => {
    if ((e.target as Element).closest("a")) ouvrir(false);
  });
  document.addEventListener("pointerdown", (e) => {
    if (!menu.contains(e.target as Node)) ouvrir(false);
  });
  menu.addEventListener("focusout", (e) => {
    if (e.relatedTarget && !menu.contains(e.relatedTarget as Node)) ouvrir(false);
  });
  menu.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || liste.hidden) return;
    ouvrir(false);
    bouton.focus();
  });
}
