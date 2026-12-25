export type Niveau = "L1" | "M1";
export type TypeDoc = "CM" | "CR" | "ED" | "SC" | "TD" | "TP" | "DOC" | "PROF";

/** Les trois crans d’un document. */
export type Statut = "public" | "pret" | "prive";

/** Ce qu’ouvre une phrase : les documents prêts à publier, ou tout. */
export type Acces = "apercu" | "enseignant";

export interface Cours {
  id: string;
  niveau: Niveau;
  titre: string;
  sousTitre: string;
  /** Dessin SVG de la carte du cours, sur la page d’accueil. */
  visuel?: string;
  /** Vrai si aucun document du cours n’est public. */
  prive?: boolean;
  /** Rappelé avant de rendre public le premier document du cours. Jamais publié en clair. */
  rappel?: string;
}

export interface Document {
  /** NIVEAU-TYPE-Titre.pdf : le niveau et le type en sont déduits. */
  fichier: string;
  cours: string;
  titre: string;
  detail: string;
  motsCles: string;
  pages: number;
  octets: number;
  statut: Statut;
  /** Image d’une carte mentale, affichée sur la page du cours ; chiffrée comme le document. */
  image?: string;
  imageAlt?: string;
  /** Nom du fichier chiffré, dans prive/. */
  chiffre?: string;
}

export interface Catalogue {
  cours: Cours[];
  documents: Document[];
  ressources: Record<string, string>;
  /** Vrai si le site publié contient une zone protégée. */
  protege: boolean;
}

/** Contenu chiffré d’un cran. */
export interface CataloguePrive {
  cours: Cours[];
  documents: Document[];
  ressources: Record<string, string>;
}

export interface Carte {
  titre: string;
  detail: string;
  url: string;
  image: string;
}

export interface Rubrique {
  rubrique: string;
  note?: string;
  cartes: Carte[];
}

export interface Programme {
  titre: string;
  url: string;
  parution: string;
  parutionUrl: string;
  application: string;
}
