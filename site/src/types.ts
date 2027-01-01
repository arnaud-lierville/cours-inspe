export type Niveau = "L1" | "M1";
export type TypeDoc = "CM" | "CR" | "ED" | "SC" | "TD" | "TP" | "DOC" | "PROF";

/** Les trois crans d’un document. */
export type Statut = "public" | "pret" | "prive";

/** Les deux phrases ouvrent tous les documents ; seul l’enseignant voit et change les statuts. */
export type Acces = "collegue" | "enseignant";

export interface Cours {
  id: string;
  niveau: Niveau;
  titre: string;
  sousTitre: string;
  /** Dessin SVG de la carte du cours, sur la page d’accueil. */
  visuel?: string;
  /** Vrai si aucun document du cours n’est public. */
  prive?: boolean;
  /** Rappelé avant de rendre public le premier document du cours. Coffre de l’enseignant seulement. */
  rappel?: string;
}

/** Position et taille d’une case, en % de la page : [gauche, haut, largeur, hauteur]. */
export type Case = [number, number, number, number];

export interface PageBd {
  /** Image webp de la page ; nom du fichier chiffré si le document l’est. */
  image: string;
  largeur: number;
  hauteur: number;
  cases: Case[];
}

/** Ce qu’il faut pour lire une bande dessinée en ligne. */
export interface Bd {
  titre: string;
  classe: string;
  resume: string;
  /** Fichier de la situation de classe racontée. */
  situation?: string;
  /** La case montrée sur la carte : numéro de page, puis de case. */
  vignette: [number, number];
  pages: PageBd[];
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
  bd?: Bd;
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

/** Une séance du calendrier ; deux groupes de TP font deux séances. */
export interface Seance {
  /** 2027-01-06 */
  date: string;
  /** 13:30 */
  debut: string;
  fin: string;
  niveau: Niveau;
  type: "TD" | "TP";
  groupe?: string;
  theme: string;
  /** Identifiants des cours traités ; vide tant que le cours n’est pas sur le site. */
  cours: string[];
}

export interface Carte {
  titre: string;
  detail: string;
  /** « Cycles 2 et 3 » : pour les outils. */
  cycles?: string;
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
