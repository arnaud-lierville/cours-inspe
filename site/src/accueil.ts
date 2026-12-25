import { grilleDocuments, grilleVignettes, pastilleNonPublie } from "./composants";
import { NIVEAUX, STATUTS, TYPES, cours, documents, officiel, outils, statutsVisibles, typeDe } from "./donnees";
import { icone } from "./icones";
import {
  FACETTES,
  chercher,
  chercherCartes,
  compter,
  ecrireEtat,
  lireEtat,
  nombreFiltres,
  type Etat,
  type Facette,
} from "./recherche";
import { pluriel, t } from "./texte";
import type { TypeDoc } from "./types";

const options = (): Record<Facette, { titre: string; valeurs: [string, string][] }> => ({
  niveau: { titre: "Niveau", valeurs: Object.entries(NIVEAUX) },
  cours: { titre: "Cours", valeurs: cours.map((c) => [c.id, c.titre]) },
  type: {
    titre: "Type de document",
    valeurs: Object.entries(TYPES)
      .filter(([code]) => documents.some((d) => typeDe(d) === (code as TypeDoc)))
      .map(([code, type]) => [code, type.pluriel]),
  },
  statut: {
    titre: "Statut",
    valeurs: statutsVisibles ? Object.entries(STATUTS).map(([code, s]) => [code, s.nom]) : [],
  },
});

const formulaire = (choix = options()) =>
  FACETTES.filter((f) => choix[f].valeurs.length).map(
    (f) => `<fieldset>
      <legend>${choix[f].titre}</legend>
      ${choix[f].valeurs
        .map(
          ([v, nom]) => `<label class="option">
            <input type="checkbox" name="${f}" value="${v}">
            <span class="case">${icone("coche")}</span>
            <span class="option-nom">${t(nom)}</span>${f === "type" ? `<span class="teinte" data-famille="${TYPES[v as TypeDoc].famille}"></span>` : ""}
            <span class="option-nombre"></span>
          </label>`,
        )
        .join("")}
    </fieldset>`,
  ).join("");

export function afficherAccueil(main: HTMLElement, params: URLSearchParams): void {
  const etat: Etat = lireEtat(params);
  if (!statutsVisibles) etat.statut.clear();

  main.innerHTML = `
    <section class="ouverture">
      <h1 tabindex="-1">Cours de maths 1er degré</h1>
      <p>Les supports des cours de l’Inspé, à lire en ligne ou à imprimer.</p>
      <search class="recherche">
        ${icone("loupe")}
        <input type="search" id="q" placeholder="Chercher un document" aria-label="Chercher un document" autocomplete="off" enterkeyhint="search">
        <button type="button" class="bouton-icone" id="effacer-q" aria-label="Effacer la recherche" hidden>${icone("fermer")}</button>
      </search>
    </section>
    <div class="deux-colonnes">
      <aside class="filtres" aria-label="Filtres"><form id="filtres">${formulaire()}</form></aside>
      <section aria-label="Documents">
        <div class="barre">
          <p id="total" role="status"></p>
          <button type="button" class="bouton" id="ouvrir-filtres">${icone("filtres")}<span>Filtres</span></button>
          <button type="button" class="bouton discret" id="copier-recherche">${icone("lien")}<span>Copier le lien</span></button>
          <button type="button" class="bouton discret" id="tout-effacer">${icone("fermer")}<span>Tout effacer</span></button>
        </div>
        <div id="resultats"></div>
      </section>
    </div>
    <dialog id="panneau" aria-labelledby="panneau-titre">
      <div class="panneau-tete">
        <h2 id="panneau-titre">Filtres</h2>
        <button type="button" class="bouton-icone" data-fermer aria-label="Fermer">${icone("fermer")}</button>
      </div>
      <div class="panneau-corps"></div>
      <div class="panneau-pied"><button type="button" class="bouton plein" data-fermer></button></div>
    </dialog>`;

  const un = <E extends HTMLElement>(s: string) => main.querySelector<E>(s)!;
  const champ = un<HTMLInputElement>("#q");
  const form = un<HTMLFormElement>("#filtres");
  const colonne = un(".filtres");
  const panneau = un<HTMLDialogElement>("#panneau");
  champ.value = etat.q;

  const mettreAJour = () => {
    const trouves = chercher(etat);
    const actifs = nombreFiltres(etat);
    const enCours = actifs > 0 || etat.q.trim() !== "";

    for (const f of FACETTES) {
      const nombres = compter(etat, f);
      form.querySelectorAll<HTMLInputElement>(`input[name="${f}"]`).forEach((c) => {
        const n = nombres.get(c.value) ?? 0;
        c.checked = etat[f].has(c.value);
        c.disabled = n === 0 && !c.checked;
        c.parentElement!.querySelector(".option-nombre")!.textContent = String(n);
      });
    }

    un("#total").textContent = pluriel(trouves.length, "document");
    un("#ouvrir-filtres span").textContent = actifs ? `Filtres (${actifs})` : "Filtres";
    un(".panneau-pied button").textContent = `Voir ${pluriel(trouves.length, "document")}`;
    un("#copier-recherche").hidden = !enCours;
    un("#tout-effacer").hidden = !enCours;
    un("#effacer-q").hidden = etat.q === "";

    const groupes = cours
      .map((c) => ({ c, liste: trouves.filter((d) => d.cours === c.id) }))
      .filter((g) => g.liste.length)
      .map(
        ({ c, liste }) => `<section class="groupe" data-niveau="${c.niveau}">
          <div class="groupe-tete">
            <h2>${t(c.titre)}${c.prive && statutsVisibles ? pastilleNonPublie() : ""}</h2>
            <a href="#/cours/${c.id}" aria-label="Voir le cours : ${t(c.titre)}">Voir le cours${icone("fleche")}</a>
          </div>
          ${grilleDocuments(liste)}
        </section>`,
      );

    // La recherche s'étend aux autres pages, sauf si un filtre la limite aux documents.
    const ailleurs = actifs
      ? []
      : (
          [
            ["Outils", outils.rubriques],
            ["Ressources officielles", officiel.rubriques],
          ] as const
        ).flatMap(([titre, rubriques]) => {
          const cartes = chercherCartes(rubriques.flatMap((r) => r.cartes), etat.q);
          return cartes.length
            ? [`<section class="groupe"><div class="groupe-tete"><h2>${titre}</h2></div>${grilleVignettes(cartes)}</section>`]
            : [];
        });

    un("#resultats").innerHTML =
      [...groupes, ...ailleurs].join("") ||
      `<div class="vide">${icone("aucun")}<p>Aucun document ne correspond.</p><p>Essayez un autre mot ou retirez un filtre.</p></div>`;

    un("#copier-recherche").dataset.copier = ecrireEtat(etat);
    history.replaceState(null, "", ecrireEtat(etat));
  };

  champ.addEventListener("input", () => {
    etat.q = champ.value;
    mettreAJour();
  });
  un("#effacer-q").addEventListener("click", () => {
    etat.q = champ.value = "";
    champ.focus();
    mettreAJour();
  });
  form.addEventListener("change", (e) => {
    const c = e.target as HTMLInputElement;
    const valeurs = etat[c.name as Facette];
    if (c.checked) valeurs.add(c.value);
    else valeurs.delete(c.value);
    mettreAJour();
  });
  un("#tout-effacer").addEventListener("click", () => {
    etat.q = champ.value = "";
    FACETTES.forEach((f) => etat[f].clear());
    mettreAJour();
    champ.focus({ preventScroll: true });
  });

  // Sur petit écran, le même formulaire passe dans un panneau en bas de l'écran.
  un("#ouvrir-filtres").addEventListener("click", () => {
    un(".panneau-corps").append(form);
    panneau.showModal();
  });
  panneau.addEventListener("close", () => colonne.append(form));
  panneau.addEventListener("click", (e) => {
    const cible = e.target as Element;
    if (cible === panneau || cible.closest("[data-fermer]")) panneau.close();
  });
  const large = matchMedia("(min-width: 60rem)");
  const surLargeur = () => {
    if (!panneau.isConnected) large.removeEventListener("change", surLargeur);
    else if (large.matches && panneau.open) panneau.close();
  };
  large.addEventListener("change", surLargeur);

  mettreAJour();
}
