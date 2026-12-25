/** Page « Statuts » : préparer des changements de cran, puis les copier sous forme de commande pour Claude. */
import { confirmer, copier, etiquetteType, lienDocument } from "./composants";
import { STATUTS, TYPES, cours, documents, estCorrige, titreCourt, typeDe } from "./donnees";
import { icone } from "./icones";
import { pluriel, t } from "./texte";
import type { Cours, Document, Statut, TypeDoc } from "./types";

const CRANS = Object.keys(STATUTS) as Statut[];
const estMaitre = (d: Document) => typeDe(d) === "PROF";
const estActivite = (d: Document) => ["SC", "TD", "TP"].includes(typeDe(d)) && !estCorrige(d);

const PREREGLAGES: { nom: string; aide: string; cible: (d: Document) => Statut }[] = [
  {
    nom: "Début",
    aide: "situations et activités en public, le reste prêt à publier",
    cible: (d) => (estActivite(d) ? "public" : "pret"),
  },
  {
    nom: "Fini",
    aide: "tout en public, corrigés compris, sauf le document maître, prêt à publier",
    cible: (d) => (estMaitre(d) ? "pret" : "public"),
  },
  { nom: "Non public", aide: "tout le cours en non public", cible: () => "prive" },
];

/* Changements en attente : gardés dans l'onglet seulement, car ils nomment des documents protégés. */

const CLE = "statuts-en-attente";

function lireAttente(): Map<string, Statut> {
  try {
    const garde = new Map<string, Statut>(Object.entries(JSON.parse(sessionStorage.getItem(CLE) ?? "{}")));
    // Un changement déjà publié n'est plus en attente.
    return new Map(documents.flatMap((d) => (garde.has(d.fichier) && garde.get(d.fichier) !== d.statut ? [[d.fichier, garde.get(d.fichier)!]] : [])));
  } catch {
    return new Map();
  }
}

function garderAttente(attente: Map<string, Statut>): void {
  try {
    sessionStorage.setItem(CLE, JSON.stringify(Object.fromEntries(attente)));
  } catch {
    // Stockage refusé : les changements restent valables jusqu'au rechargement.
  }
}

export function oublierAttente(): void {
  try {
    sessionStorage.removeItem(CLE);
  } catch {
    // Rien n'a pu être gardé.
  }
}

/* Affichage */

const caseACocher = (attributs: string, nom: string) => `<label class="option cocher">
    <input type="checkbox" ${attributs} aria-label="${t(nom)}">
    <span class="case">${icone("coche")}</span>
  </label>`;

const ligne = (d: Document) => `<tr data-fichier="${t(d.fichier)}">
    <td class="col-coche">${caseACocher("data-coche", `Cocher : ${d.titre}`)}</td>
    <td class="col-titre">${lienDocument(d, t(titreCourt(d)), "lien-texte")}<span class="type-court">${etiquetteType(d)}</span></td>
    <td class="col-type">${etiquetteType(d)}</td>
    <td class="col-statut"><div>
      <span class="selecteur" role="radiogroup" aria-label="Statut : ${t(d.titre)}">${CRANS.map(
        (s) => `<label title="${STATUTS[s].nom}">
          <input type="radio" name="${t(d.fichier)}" value="${s}" aria-label="${STATUTS[s].nom}">${icone(STATUTS[s].icone)}
        </label>`,
      ).join("")}</span>
      <span class="cran-texte"></span>
    </div></td>
  </tr>`;

const tableau = (c: Cours, liste: Document[]) => `<section class="groupe" data-niveau="${c.niveau}" data-cours="${c.id}">
    <div class="groupe-tete">
      <h2>${t(c.titre)}<span class="niveau">${c.niveau}</span></h2>
      <div class="prereglages" role="group" aria-label="Régler tout le cours : ${t(c.titre)}">${PREREGLAGES.map(
        (p, i) => `<button type="button" class="bouton" data-prereglage="${i}" title="${t(p.aide)}">${p.nom}</button>`,
      ).join("")}</div>
    </div>
    <table class="statuts">
      <thead><tr>
        <th class="col-coche">${caseACocher("data-coche-cours", `Cocher tout le cours : ${c.titre}`)}</th>
        <th scope="col" class="col-titre">${pluriel(liste.length, "document")}</th>
        <th scope="col" class="col-type">Type</th>
        <th scope="col" class="col-statut">Statut</th>
      </tr></thead>
      <tbody>${liste.map(ligne).join("")}</tbody>
    </table>
  </section>`;

export function afficherStatuts(main: HTMLElement, choix: Statut | null): void {
  const visibles = documents.filter((d) => !choix || d.statut === choix);
  const types = (Object.keys(TYPES) as TypeDoc[]).filter((type) => visibles.some((d) => typeDe(d) === type));
  const resume = CRANS.map(
    (s) => `<li><a href="#/statuts${choix === s ? "" : `?statut=${s}`}" class="cran"${choix === s ? ' aria-current="true"' : ""}>
        ${icone(STATUTS[s].icone)}
        <strong>${documents.filter((d) => d.statut === s).length}</strong>
        <span class="cran-nom">${STATUTS[s].nom}</span>
        <span class="cran-qui">${STATUTS[s].qui}</span>
      </a></li>`,
  ).join("");
  const tableaux = cours
    .map((c) => ({ c, liste: visibles.filter((d) => d.cours === c.id) }))
    .filter((g) => g.liste.length)
    .map(({ c, liste }) => tableau(c, liste))
    .join("");

  main.innerHTML = `<div class="page">
    <header class="page-tete">
      <h1 tabindex="-1">Statuts</h1>
      <p>Choisissez les statuts, copiez la commande, puis collez-la dans le projet Claude. Rien ne change en ligne avant.</p>
      <button type="button" class="bouton" data-apercu="oui">${icone("voir")}<span>Voir comme les étudiants</span></button>
    </header>
    <ul class="crans" aria-label="Filtrer par statut">${resume}</ul>
    <div class="aide-statuts">
      <dl>${PREREGLAGES.map((p) => `<div><dt>${p.nom}</dt><dd>${t(p.aide)}</dd></div>`).join("")}</dl>
      <label class="choix-type"><span>Cocher un type entier</span>
        <span class="liste-choix"><select>
          <option value="">Choisir</option>
          ${types.map((type) => `<option value="${type}">${TYPES[type].pluriel}</option>`).join("")}
        </select>${icone("chevron")}</span>
      </label>
    </div>
    ${tableaux || `<p class="vide">Aucun document à ce statut.</p>`}
    <div class="barre-statuts" role="region" aria-label="Changements" hidden>
      <div class="barre-coches">
        <p role="status"></p>
        ${CRANS.map((s) => `<button type="button" class="bouton" data-cran="${s}">${icone(STATUTS[s].icone)}${STATUTS[s].nom}</button>`).join("")}
        <button type="button" class="bouton discret" data-decocher>Décocher</button>
      </div>
      <div class="barre-attente">
        <p role="status"></p>
        <button type="button" class="bouton discret" data-annuler>Tout annuler</button>
        <button type="button" class="bouton plein" data-commande>${icone("copier")}Copier la commande</button>
      </div>
    </div>
  </div>`;

  const page = main.querySelector<HTMLElement>(".page")!;
  const un = <E extends HTMLElement>(s: string) => page.querySelector<E>(s)!;
  const lignes = [...page.querySelectorAll<HTMLTableRowElement>("tr[data-fichier]")];
  const parFichier = new Map(documents.map((d) => [d.fichier, d]));
  const attente = lireAttente();
  const coches = new Set<string>();
  const cranDe = (d: Document) => attente.get(d.fichier) ?? d.statut;
  const duCours = (e: Element) => documents.filter((d) => d.cours === e.closest<HTMLElement>("[data-cours]")!.dataset.cours);

  const actualiser = () => {
    for (const tr of lignes) {
      const d = parFichier.get(tr.dataset.fichier!)!;
      const cran = cranDe(d);
      const change = cran !== d.statut;
      tr.classList.toggle("modifie", change);
      tr.querySelector<HTMLInputElement>("[data-coche]")!.checked = coches.has(d.fichier);
      tr.querySelector<HTMLInputElement>(`input[value="${cran}"]`)!.checked = true;
      tr.querySelector(".cran-texte")!.innerHTML = change
        ? `${STATUTS[d.statut].nom}${icone("fleche")}<strong>${STATUTS[cran].nom}</strong>`
        : STATUTS[cran].nom;
    }
    page.querySelectorAll<HTMLElement>("[data-cours]").forEach((section) => {
      const cases = [...section.querySelectorAll<HTMLInputElement>("[data-coche]")];
      const n = cases.filter((c) => c.checked).length;
      const toutes = section.querySelector<HTMLInputElement>("[data-coche-cours]")!;
      toutes.checked = n === cases.length;
      toutes.indeterminate = n > 0 && n < cases.length;
      const docs = duCours(section);
      section.querySelectorAll<HTMLElement>("[data-prereglage]").forEach((b) => {
        const { cible } = PREREGLAGES[Number(b.dataset.prereglage)]!;
        b.setAttribute("aria-pressed", String(docs.every((d) => cranDe(d) === cible(d))));
      });
    });

    un(".barre-coches").hidden = coches.size === 0;
    un(".barre-coches p").textContent = `${pluriel(coches.size, "document")} coché${coches.size > 1 ? "s" : ""}`;
    un(".barre-attente").hidden = attente.size === 0;
    un(".barre-attente p").textContent = `${pluriel(attente.size, "changement")} en attente`;
    un(".barre-statuts").hidden = coches.size + attente.size === 0;
  };

  /** Rend faux si la confirmation est refusée. */
  const changer = async (docs: Document[], cible: (d: Document) => Statut): Promise<boolean> => {
    const rendus = docs.filter((d) => cible(d) === "public" && cranDe(d) !== "public");
    const maitres = rendus.filter(estMaitre).length;
    const corriges = rendus.filter(estCorrige).length;
    const alertes = [
      corriges && `${pluriel(corriges, "corrigé")} ${corriges > 1 ? "seront visibles" : "sera visible"} des étudiants.`,
      maitres && `${maitres > 1 ? `${maitres} documents maîtres seront visibles` : "Le document maître sera visible"} des étudiants.`,
      ...cours.filter((c) => c.rappel && rendus.some((d) => d.cours === c.id)).map((c) => `${c.titre} : ${c.rappel}`),
    ].filter((a) => typeof a === "string");
    if (
      alertes.length &&
      !(await confirmer("Passer en public ?", [...alertes, "Un PDF déjà téléchargé reste chez la personne, même si vous le retirez ensuite."], "Passer en public"))
    ) {
      actualiser();
      return false;
    }
    for (const d of docs) {
      if (cible(d) === d.statut) attente.delete(d.fichier);
      else attente.set(d.fichier, cible(d));
    }
    garderAttente(attente);
    actualiser();
    return true;
  };

  const commande = () =>
    [
      "Changer les statuts :",
      ...documents
        .filter((d) => attente.has(d.fichier))
        .map((d) => `- ${d.fichier} : ${STATUTS[d.statut].nom.toLowerCase()} → ${STATUTS[cranDe(d)].nom.toLowerCase()}`),
    ].join("\n");

  const cocher = (tr: HTMLElement, oui: boolean) => (oui ? coches.add(tr.dataset.fichier!) : coches.delete(tr.dataset.fichier!));

  page.addEventListener("change", (e) => {
    const champ = e.target as HTMLInputElement | HTMLSelectElement;
    const tr = champ.closest<HTMLElement>("tr[data-fichier]");
    if (champ instanceof HTMLSelectElement) {
      lignes.filter((l) => typeDe(parFichier.get(l.dataset.fichier!)!) === champ.value).forEach((l) => cocher(l, true));
      champ.value = "";
    } else if (champ.type === "radio") {
      void changer([parFichier.get(tr!.dataset.fichier!)!], () => champ.value as Statut);
      return;
    } else if (tr) {
      cocher(tr, champ.checked);
    } else {
      champ.closest("table")!.querySelectorAll<HTMLElement>("tr[data-fichier]").forEach((l) => cocher(l, champ.checked));
    }
    actualiser();
  });

  page.addEventListener("click", async (e) => {
    const bouton = (e.target as Element).closest<HTMLElement>("button");
    if (!bouton) return;
    const { prereglage, cran, decocher, annuler, commande: copie } = bouton.dataset;
    if (prereglage) {
      await changer(duCours(bouton), PREREGLAGES[Number(prereglage)]!.cible);
    } else if (cran) {
      if (!(await changer(documents.filter((d) => coches.has(d.fichier)), () => cran as Statut))) return;
      coches.clear();
      actualiser();
    } else if (decocher !== undefined) {
      coches.clear();
      actualiser();
    } else if (annuler !== undefined) {
      const texte = `${pluriel(attente.size, "changement")} en attente ${attente.size > 1 ? "seront effacés" : "sera effacé"}.`;
      if (!(await confirmer("Tout annuler ?", [texte], "Tout annuler", "Garder"))) return;
      attente.clear();
      oublierAttente();
      actualiser();
    } else if (copie !== undefined) {
      await copier(commande(), "Commande copiée. Collez-la dans le projet Claude.");
    }
  });

  actualiser();
}
