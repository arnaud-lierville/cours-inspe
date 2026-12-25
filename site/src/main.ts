import "@fontsource-variable/lexend/wght.css";
import "./style.css";
import { reprendre } from "./acces";
import { afficherAccueil } from "./accueil";
import { copierLien, installerMenu } from "./composants";
import { STATUTS, cours, statutsVisibles, zoneProtegee } from "./donnees";
import { icone } from "./icones";
import { pageCours, pageOfficiel, pageOutils } from "./pages";
import { afficherStatuts } from "./statuts";
import { t } from "./texte";
import type { Statut } from "./types";
import { afficherVue, chargerImages, installerVerrou, ouvrirDocument, telechargerDocument } from "./verrou";

const NOM_SITE = "Cours de maths 1er degré - Inspé";
const main = document.querySelector<HTMLElement>("main")!;

document.querySelector("#entete")!.innerHTML = `
  <a class="marque" href="#/">${icone("cours")}<span>Cours de maths <small>Inspé</small></span></a>
  <nav aria-label="Navigation principale">
    <a href="#/" data-page="accueil">Documents</a>
    <div class="menu">
      <button type="button" aria-expanded="false" aria-controls="menu-cours" data-page="cours">Cours${icone("chevron", "chevron")}</button>
      <ul class="menu-liste" id="menu-cours" hidden></ul>
    </div>
    <a href="#/outils" data-page="outils">Outils</a>
    <a href="#/officiel" data-page="officiel"><span class="long">Ressources officielles</span><span class="court">Officiel</span></a>
  </nav>
  <div id="outils-enseignant"></div>
  ${zoneProtegee ? `<button type="button" class="bouton-icone" id="verrou"></button>` : ""}`;
installerMenu(document.querySelector<HTMLElement>(".menu")!);

const afficherMenu = () => {
  afficherVue(document.querySelector("#outils-enseignant")!, document.querySelector("#bandeau")!);
  document.querySelector("#menu-cours")!.innerHTML = cours
    .map(
      (c) => `<li data-niveau="${c.niveau}"><a href="#/cours/${c.id}"><span>${t(c.titre)}</span>${c.prive && statutsVisibles ? icone("verrou", "menu-verrou") : ""}<span class="niveau">${c.niveau}</span></a></li>`,
    )
    .join("");
};

function afficher(premier = false): void {
  const [chemin = "", requete = ""] = location.hash.replace(/^#\/?/, "").split("?");
  const [page, id] = chemin.split("/");
  const c = page === "cours" ? cours.find((x) => x.id === id) : undefined;
  const statut = new URLSearchParams(requete).get("statut");
  const choix = statutsVisibles && statut && statut in STATUTS ? (statut as Statut) : null;
  let actif = "accueil";
  let titre = "";

  if (c) {
    actif = "cours";
    titre = c.titre;
    main.innerHTML = pageCours(c, choix);
    chargerImages(main);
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
  } else {
    afficherAccueil(main, new URLSearchParams(requete));
  }

  document.title = titre ? `${titre} - ${NOM_SITE}` : NOM_SITE;
  document.querySelectorAll<HTMLElement>("[data-page]").forEach((e) => {
    if (e.dataset.page === actif) e.setAttribute("aria-current", actif === "cours" ? "true" : "page");
    else e.removeAttribute("aria-current");
  });
  if (!premier) {
    scrollTo(0, 0);
    main.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
  }
}

document.addEventListener("click", (e) => {
  const bouton = (e.target as Element).closest<HTMLElement>("[data-copier], [data-ouvrir], [data-telecharger]");
  const { copier, ouvrir, telecharger } = bouton?.dataset ?? {};
  if (copier) void copierLien(copier);
  if (ouvrir) void ouvrirDocument(ouvrir);
  if (telecharger) void telechargerDocument(telecharger);
});
document.querySelector("#evitement")!.addEventListener("click", (e) => {
  e.preventDefault();
  main.querySelector<HTMLElement>("h1")?.focus();
});

await reprendre();
const verrou = document.querySelector<HTMLButtonElement>("#verrou");
if (verrou)
  installerVerrou(verrou, () => {
    afficherMenu();
    afficher();
  });
afficherMenu();
addEventListener("hashchange", () => afficher());
afficher(true);
