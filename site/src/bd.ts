/** Rubrique « BD » : une carte par bande dessinée, et la lecture en ligne. */
import { lienDocument, lienPdf, repereStatut } from "./composants";
import { NIVEAUX, adresseBd, cours, documents, niveauDe } from "./donnees";
import { icone } from "./icones";
import { pluriel, t, url } from "./texte";
import type { Case, Document, PageBd } from "./types";

const image = (d: Document, p: PageBd, alt: string, style = "") =>
  `<img ${d.chiffre ? `data-chiffre="${url(p.image)}"` : `src="images/${url(p.image)}"`} alt="${t(alt)}" width="${p.largeur}" height="${p.hauteur}"${style && ` style="${style}"`}>`;

/** Une case, découpée dans l'image de sa page. */
function caseDe(d: Document, p: PageBd, [x, y, l, h]: Case, alt: string): string {
  const pc = (n: number) => `${n.toFixed(2)}%`;
  const cadrage = `width:${pc(1e4 / l)};left:${pc((-100 * x) / l)};top:${pc((-100 * y) / h)}`;
  return `<span class="case-bd" style="--ratio:${((l * p.largeur) / (h * p.hauteur)).toFixed(4)}">${image(d, p, alt, cadrage)}</span>`;
}

function carteBd(d: Document): string {
  const bd = d.bd!;
  const [page, numero] = bd.vignette;
  const p = bd.pages[page - 1]!;
  return `<li class="carte-cours" data-niveau="${niveauDe(d)}">
    <div class="visuel visuel-bd" aria-hidden="true">${caseDe(d, p, p.cases[numero - 1]!, "")}</div>
    <div class="carte-cours-texte">
      <h2><a href="${adresseBd(d)}">${t(bd.titre)}</a></h2>
      <p>${t(bd.resume)}</p>
      <p class="carte-cours-pied"><span class="classe">${t(bd.classe)}</span>${pluriel(d.pages, "page")}${repereStatut(d)}${icone("fleche")}</p>
    </div>
  </li>`;
}

export const pageBds = (liste: Document[]): string => `<div class="page">
  <header class="page-tete">
    <h1 tabindex="-1">BD</h1>
    <p>Des situations de classe racontées en bande dessinée.</p>
  </header>
  <ul class="grille grille-cours">${liste.map(carteBd).join("")}</ul>
</div>`;

/** Sur grand écran, la page entière ; sur téléphone, ses cases l'une sous l'autre. */
function planche(d: Document, p: PageBd, n: number): string {
  const page = `Page ${n}`;
  const cases = p.cases.map((c, i) => {
    const nom = `${page}, case ${i + 1}`;
    const dessin = caseDe(d, p, c, nom);
    // Une case large devient petite sur un téléphone : on peut l'agrandir.
    return c[2] > 60
      ? `<div class="grande"><button type="button" data-agrandir aria-pressed="false" aria-label="Agrandir : ${nom}">${dessin}</button>${icone("agrandir")}</div>`
      : dessin;
  });
  return `<section class="planche" aria-label="${page} sur ${d.pages}">
    <div class="planche-page">${image(d, p, page)}</div>
    <div class="planche-cases"><h2>${page}</h2>${cases.join("")}</div>
  </section>`;
}

export function pageBd(d: Document): string {
  const bd = d.bd!;
  const c = cours.find((x) => x.id === d.cours);
  const situation = documents.find((x) => x.fichier === bd.situation);
  return `<div class="page" data-niveau="${niveauDe(d)}">
    <header class="page-tete">
      <nav class="fil" aria-label="Fil d’Ariane"><a href="#/bd">BD</a>${icone("suite")}<span aria-current="page">${t(bd.titre)}</span></nav>
      <p class="surtitre">${t(bd.classe)}</p>
      <h1 tabindex="-1">${t(bd.titre)}</h1>
      <p>${t(bd.resume)}</p>
      ${repereStatut(d)}
      <div class="actions">
        ${lienPdf(d, `${icone("externe")}Ouvrir le PDF`, "bouton")}
        ${situation ? lienDocument(situation, `${icone("situation")}La situation de classe`, "bouton") : ""}
        ${c ? `<a class="bouton" href="#/cours/${c.id}">${icone("cours")}Le cours : ${t(c.titre)} (${NIVEAUX[c.niveau]})</a>` : ""}
        ${d.chiffre ? "" : `<button type="button" class="bouton" data-copier="${adresseBd(d)}">${icone("lien")}Copier le lien</button>`}
      </div>
    </header>
    <div class="planches">${bd.pages.map((p, i) => planche(d, p, i + 1)).join("")}</div>
  </div>`;
}

/** Agrandit une case large, en gardant sous le doigt l'endroit touché ; un second appui la réduit. */
export function agrandirCase(bouton: HTMLElement, x: number): void {
  const zone = bouton.parentElement!;
  const cadre = zone.getBoundingClientRect();
  const part = (x - cadre.left) / cadre.width;
  const agrandie = bouton.getAttribute("aria-pressed") !== "true";
  bouton.setAttribute("aria-pressed", String(agrandie));
  if (agrandie) zone.scrollLeft = part * (zone.scrollWidth - zone.clientWidth);
}
