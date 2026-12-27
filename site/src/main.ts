import "@fontsource-variable/lexend/wght.css";
import "./style.css";
import { reprendre } from "./acces";
import { pageAccueil } from "./accueil";
import { agrandirCase, pageBd, pageBds } from "./bd";
import { pageCalendrier } from "./calendrier";
import { copierLien } from "./composants";
import { STATUTS, adresseBd, bandesDessinees, cours, statutsVisibles, zoneProtegee } from "./donnees";
import { afficherDocuments } from "./documents";
import { icone } from "./icones";
import { allerRubrique, pageCours, pageOfficiel, pageOutils } from "./pages";
import { afficherStatuts } from "./statuts";
import type { Statut } from "./types";
import { afficherVue, chargerImages, installerVerrou, ouvrirDocument, telechargerDocument } from "./verrou";

const NOM_SITE = "Enseigner les maths à l’école - Inspé";
const main = document.querySelector<HTMLElement>("main")!;

document.querySelector("#entete")!.innerHTML = `
  <a class="marque" href="#/" aria-label="Maths à l’école, accueil">${icone("cours")}<span>Maths à l’école <small>· Inspé</small></span></a>
  <nav id="navigation" aria-label="Navigation principale">
    <a href="#/" data-page="cours">${icone("cours")}Cours</a>
    <a href="#/calendrier" data-page="calendrier">${icone("calendrier")}Calendrier</a>
    <a href="#/documents" data-page="documents">${icone("documents")}Documents</a>
    <a href="#/bd" data-page="bd" hidden>${icone("bd")}BD</a>
    <a href="#/outils" data-page="outils">${icone("outils")}Outils</a>
    <a href="#/officiel" data-page="officiel">${icone("officiel")}<span class="long">Ressources officielles</span><span class="court">Officiel</span></a>
  </nav>
  <div id="outils-enseignant"></div>
  ${zoneProtegee ? `<button type="button" class="bouton-icone" id="verrou"></button>` : ""}`;

function actualiserVue(): void {
  afficherVue(document.querySelector("#outils-enseignant")!, document.querySelector("#bandeau")!);
  document.querySelector<HTMLElement>('[data-page="bd"]')!.hidden = !bandesDessinees().length;
}

function afficher(premier = false): void {
  const [chemin = "", requete = ""] = location.hash.replace(/^#\/?/, "").split("?");
  const [page, id, rubrique] = chemin.split("/");
  const c = page === "cours" ? cours.find((x) => x.id === id) : undefined;
  const bds = page === "bd" ? bandesDessinees() : [];
  const bd = id && bds.find((d) => adresseBd(d) === `#/bd/${id}`);
  const statut = new URLSearchParams(requete).get("statut");
  const choix = statutsVisibles && statut && statut in STATUTS ? (statut as Statut) : null;
  let actif = "cours";
  let titre = "";

  if (c) {
    titre = c.titre;
    main.innerHTML = pageCours(c, choix);
    chargerImages(main);
  } else if (bds.length) {
    actif = "bd";
    titre = bd ? bd.bd!.titre : "BD";
    main.innerHTML = bd ? pageBd(bd) : pageBds(bds);
    chargerImages(main);
  } else if (page === "calendrier") {
    actif = "calendrier";
    titre = "Calendrier";
    main.innerHTML = pageCalendrier(new URLSearchParams(requete).get("niveau"));
  } else if (page === "outils") {
    actif = "outils";
    titre = "Outils";
    main.innerHTML = pageOutils();
  } else if (page === "officiel") {
    actif = "officiel";
    titre = "Ressources officielles";
    main.innerHTML = pageOfficiel();
  } else if (page === "statuts" && statutsVisibles) {
    actif = "statuts";
    titre = "Statuts";
    afficherStatuts(main, choix);
  } else if (page === "documents") {
    actif = "documents";
    titre = "Documents";
    afficherDocuments(main, new URLSearchParams(requete));
  } else {
    main.innerHTML = pageAccueil();
  }

  document.title = titre ? `${titre} - ${NOM_SITE}` : NOM_SITE;
  document.querySelectorAll<HTMLElement>("[data-page]").forEach((e) => {
    if (e.dataset.page === actif) e.setAttribute("aria-current", c || bd ? "true" : "page");
    else e.removeAttribute("aria-current");
  });
  if (!premier) {
    scrollTo(0, 0);
    main.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
  }
  if (c && rubrique) allerRubrique(rubrique, "instant");
}

document.addEventListener("click", (e) => {
  const bouton = (e.target as Element).closest<HTMLElement>("[data-copier], [data-ouvrir], [data-telecharger]");
  const { copier, ouvrir, telecharger } = bouton?.dataset ?? {};
  if (copier) void copierLien(copier);
  if (ouvrir) void ouvrirDocument(ouvrir);
  if (telecharger) void telechargerDocument(telecharger);
});
main.addEventListener("click", (e) => {
  const grande = (e.target as Element).closest<HTMLElement>("[data-agrandir]");
  if (grande) agrandirCase(grande, e.clientX);
});
// Un raccourci de cours défile dans la page déjà affichée ; ouvert ailleurs, son adresse y mène aussi.
main.addEventListener("click", (e) => {
  const lien = (e.target as Element).closest<HTMLAnchorElement>("a[data-rubrique]");
  if (!lien || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  history.replaceState(null, "", lien.hash);
  allerRubrique(lien.dataset.rubrique!);
});
document.querySelector("#evitement")!.addEventListener("click", (e) => {
  e.preventDefault();
  main.querySelector<HTMLElement>("h1")?.focus();
});

await reprendre();
const verrou = document.querySelector<HTMLButtonElement>("#verrou");
if (verrou)
  installerVerrou(verrou, () => {
    actualiserVue();
    afficher();
  });
actualiserVue();
addEventListener("hashchange", () => afficher());
afficher(true);
