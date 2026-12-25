import { NIVEAUX, TYPES, cours, documents, niveauDe, typeDe } from "./donnees";
import type { Carte, Document } from "./types";

export const FACETTES = ["niveau", "cours", "type", "statut"] as const;
export type Facette = (typeof FACETTES)[number];

export interface Etat {
  q: string;
  niveau: Set<string>;
  cours: Set<string>;
  type: Set<string>;
  statut: Set<string>;
}

export const normaliser = (s: string) =>
  s
    .toLowerCase()
    .replaceAll("œ", "oe")
    .replaceAll("×", "x")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const MOTS_VIDES = new Set("a au aux d de des du en et l la le les ou par pour sur un une".split(" "));

/** Chaque mot doit commencer un mot du texte ; le pluriel ne compte pas. */
function motsDe(q: string): string[] {
  const mots = normaliser(q).split(" ").filter(Boolean);
  const utiles = mots.filter((m, i) => !MOTS_VIDES.has(m) || i === mots.length - 1);
  return utiles.map((m) => (m.length > 3 ? m.replace(/[sx]$/, "") : m));
}

const contient = (index: string, mots: string[]) => mots.every((m) => index.includes(" " + m));

const index = new WeakMap<Document, string>();
function indexDe(d: Document): string {
  let texte = index.get(d);
  if (!texte) {
    const c = cours.find((x) => x.id === d.cours)!;
    const type = TYPES[typeDe(d)];
    const niveau = niveauDe(d);
    const champs = [d.titre, d.detail, d.motsCles, c.titre, type.nom, typeDe(d), niveau, NIVEAUX[niveau]];
    texte = " " + normaliser(champs.join(" "));
    index.set(d, texte);
  }
  return texte;
}

const valeur = (d: Document, f: Facette): string =>
  f === "niveau" ? niveauDe(d) : f === "type" ? typeDe(d) : f === "statut" ? d.statut : d.cours;

export function chercher(etat: Etat, sauf?: Facette): Document[] {
  const mots = motsDe(etat.q);
  return documents.filter(
    (d) =>
      contient(indexDe(d), mots) &&
      FACETTES.every((f) => f === sauf || !etat[f].size || etat[f].has(valeur(d, f))),
  );
}

/** Nombre de documents par valeur, compte tenu des autres filtres. */
export function compter(etat: Etat, f: Facette): Map<string, number> {
  const total = new Map<string, number>();
  for (const d of chercher(etat, f)) {
    const v = valeur(d, f);
    total.set(v, (total.get(v) ?? 0) + 1);
  }
  return total;
}

export function chercherCartes(cartes: Carte[], q: string): Carte[] {
  const mots = motsDe(q);
  if (!mots.length) return [];
  return cartes.filter((c) => contient(" " + normaliser(`${c.titre} ${c.detail}`), mots));
}

export const nombreFiltres = (e: Etat) => FACETTES.reduce((n, f) => n + e[f].size, 0);

export function lireEtat(p: URLSearchParams): Etat {
  const liste = (f: Facette) => new Set((p.get(f) ?? "").split(",").filter(Boolean));
  return { q: p.get("q") ?? "", niveau: liste("niveau"), cours: liste("cours"), type: liste("type"), statut: liste("statut") };
}

export function ecrireEtat(e: Etat): string {
  const morceaux = FACETTES.filter((f) => e[f].size).map((f) => `${f}=${[...e[f]].join(",")}`);
  if (e.q.trim()) morceaux.push(`q=${encodeURIComponent(e.q.trim())}`);
  return "#/documents" + (morceaux.length ? "?" + morceaux.join("&") : "");
}
