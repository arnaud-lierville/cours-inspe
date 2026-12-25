import catalogue from "virtual:catalogue";
import officielJson from "../contenu/officiel.json";
import outilsJson from "../contenu/outils.json";
import type { NomIcone } from "./icones";
import type { CataloguePrive, Cours, Document, Niveau, Programme, Rubrique, Statut, TypeDoc } from "./types";

/** Les documents visibles : les publics, plus ceux que la phrase et la vue choisie montrent. */
export const cours: Cours[] = [];
export const documents: Document[] = [];
export const zoneProtegee = catalogue.protege;

/** Vrai dans la vue de l'enseignant : les crans s'affichent. Faux en aperçu, comme pour les étudiants. */
export let statutsVisibles = false;
let ressourcesPrivees: Record<string, string> = {};

export function composer(prives: CataloguePrive[] = [], avecStatuts = false): void {
  statutsVisibles = avecStatuts;
  ressourcesPrivees = Object.assign({}, ...prives.map((p) => p.ressources));
  cours.splice(0, Infinity, ...[catalogue, ...prives].flatMap((c) => c.cours));

  const tous = [catalogue, ...prives].flatMap((c) => c.documents);
  const rang = new Map(tous.map((d, i) => [d.fichier, i]));
  const types = Object.keys(TYPES);
  // Par type ; un corrigé vient juste après son énoncé.
  const cle = (d: Document) => {
    const enonce = rang.get(d.fichier.replace("-corrige.pdf", ".pdf")) ?? rang.get(d.fichier)!;
    return [types.indexOf(typeDe(d)), enonce, Number(estCorrige(d))];
  };
  const cles = new Map(tous.map((d) => [d, cle(d)]));
  tous.sort((a, b) => {
    const [x, y] = [cles.get(a)!, cles.get(b)!];
    return x[0]! - y[0]! || x[1]! - y[1]! || x[2]! - y[2]!;
  });
  documents.splice(0, Infinity, ...tous);
}

export const outils: { miseAJour: string; rubriques: Rubrique[] } = outilsJson;
export const officiel: {
  miseAJour: string;
  programmes: Programme[];
  calendrier: { titre: string; url: string };
  rubriques: Rubrique[];
} = officielJson;

/** Une couleur par famille, définie dans style.css. */
type Famille = "cours" | "activite" | "situation" | "documentation" | "professeur";

/** Dans l'ordre d'affichage. */
export const TYPES: Record<TypeDoc, { nom: string; pluriel: string; icone: NomIcone; famille: Famille }> = {
  CM: { nom: "Carte mentale", pluriel: "Cartes mentales", icone: "carte", famille: "cours" },
  CR: { nom: "Fiche de cours", pluriel: "Fiches de cours", icone: "fiche", famille: "cours" },
  ED: { nom: "Enjeu didactique", pluriel: "Enjeux didactiques", icone: "enjeu", famille: "cours" },
  SC: { nom: "Situation de classe", pluriel: "Situations de classe", icone: "situation", famille: "situation" },
  TD: { nom: "Activité étudiants", pluriel: "Activités étudiants", icone: "exercice", famille: "activite" },
  TP: { nom: "Travaux pratiques", pluriel: "Travaux pratiques", icone: "groupe", famille: "activite" },
  DOC: { nom: "Documentation", pluriel: "Documentation", icone: "documentation", famille: "documentation" },
  PROF: { nom: "Document maître", pluriel: "Documents maîtres", icone: "cours", famille: "professeur" },
};

export const NIVEAUX: Record<Niveau, string> = { L1: "Licence 1", M1: "Master 1" };

export const STATUTS: Record<Statut, { nom: string; pluriel: string; qui: string; icone: NomIcone }> = {
  public: { nom: "Public", pluriel: "publics", qui: "Tout le monde", icone: "public" },
  pret: { nom: "Prêt à publier", pluriel: "prêts à publier", qui: "Votre phrase et celle de l’aperçu", icone: "voir" },
  prive: { nom: "Non public", pluriel: "non publics", qui: "Votre phrase seulement", icone: "verrou" },
};

export const estCorrige = (d: Document) => d.fichier.endsWith("-corrige.pdf");
/** Le corrigé est signalé par l’étiquette du type : le titre affiché ne le répète pas. */
export const titreCourt = (d: Document) => d.titre.replace(/\s*:\s*corrigé$/, "");
export const niveauDe = (d: Document) => d.fichier.split("-")[0] as Niveau;
export const typeDe = (d: Document) => d.fichier.split("-")[1] as TypeDoc;
export const adressePdf = (d: Document) => `documents/${d.fichier}`;

const textes = import.meta.glob<string>("../contenu/ressources-*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});
export const ressourcesDe = (id: string) => textes[`../contenu/ressources-${id}.md`] ?? ressourcesPrivees[id] ?? "";

composer();
