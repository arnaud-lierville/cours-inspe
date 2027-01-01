/**
 * Greffon Vite : assemble le site à partir du dépôt privé (DOSSIER_PRIVE).
 *
 * catalogue.json y donne le statut de chaque document : « public » est copié tel quel,
 * « pret » et « prive » sont publiés seulement chiffrés. PHRASE_ENSEIGNANT et
 * PHRASE_ETUDIANTS (celle des collègues, malgré son nom) les ouvrent tous.
 *
 * Les journaux de publication sont publics : une erreur sur un document donne son rang,
 * jamais son nom.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, extname, resolve } from "node:path";
import sharp from "sharp";
import type { Plugin } from "vite";
import {
  ITERATIONS,
  alea,
  chiffrer,
  cleAes,
  clePhrase,
  deriver,
  enBase64,
  enOctets,
  normaliserPhrase,
  type Coffre,
  type FichierAcces,
  type Ouverture,
} from "./src/chiffrement.ts";
import type { Acces, Bd, Catalogue, CataloguePrive, Cours, Document, Statut } from "./src/types";

type DocumentSource = Omit<Document, "octets" | "chiffre"> & {
  /** À mettre à true seulement quand Arnaud demande de publier ce corrigé ou ce document PROF. */
  publicationDemandee?: boolean;
};
interface Source {
  cours: Cours[];
  documents: DocumentSource[];
}

const CONTENU = resolve(import.meta.dirname, "contenu");
const NOM = /^(L1|M1)-(CM|CR|ED|SC|TD|TP|DOC|PROF)-[A-Za-z0-9-]+\.pdf$/;
const STATUTS: Statut[] = ["public", "pret", "prive"];
const LONGUEUR_PHRASE = 20;
const TYPES_MIME: Record<string, string> = { ".pdf": "application/pdf", ".png": "image/png", ".webp": "image/webp" };

const lire = (chemin: string) => JSON.parse(readFileSync(chemin, "utf8"));
const octets = (chemin: string) => new Uint8Array(readFileSync(chemin));

/** Les cartes mentales, des PNG au dépôt privé, sont publiées en WebP : mêmes pixels, trois fois moins lourd. */
const nomCarte = (image: string) => image.replace(/\.png$/, ".webp");
const carteWebp = async (dossier: string, image: string) =>
  new Uint8Array(await sharp(resolve(dossier, "images", image)).webp({ lossless: true, effort: 6 }).toBuffer());

/** Le dépôt privé, ou une erreur : sans lui, rien ne doit être publié. */
function trouverOriginaux(): string {
  const dossier = process.env.DOSSIER_PRIVE;
  if (!dossier) throw new Error("DOSSIER_PRIVE absent : indiquer le dossier du dépôt privé des documents");
  if (!existsSync(resolve(dossier, "catalogue.json")))
    throw new Error("DOSSIER_PRIVE ne contient pas catalogue.json : le dépôt privé n'a pas été lu");
  return resolve(dossier);
}

function defautBd(dossier: string, bd: Bd, pages: number, fichiers: Set<string>): string | undefined {
  if (!bd.titre || !bd.classe || !bd.resume) return "titre, classe ou résumé absent";
  if (bd.pages?.length !== pages) return "une image par page attendue";
  if (bd.pages.some((p) => !p.image.endsWith(".webp") || !existsSync(resolve(dossier, "images", p.image))))
    return "image introuvable";
  if (bd.pages.some((p) => !p.cases.length)) return "page sans case";
  if (!bd.pages[bd.vignette[0] - 1]?.cases[bd.vignette[1] - 1]) return "vignette inconnue";
  if (bd.situation && !fichiers.has(bd.situation)) return "situation inconnue";
}

function chargerSource(dossier: string): Source {
  const source: Source = lire(resolve(dossier, "catalogue.json"));
  const idsCours = new Set(source.cours.map((c) => c.id));
  const vus = new Set<string>();

  const fichiers = new Set(source.documents.map((d) => d.fichier));

  source.documents.forEach((d, i) => {
    const refuser = (raison: string): never => {
      throw new Error(`Document n° ${i + 1} du catalogue : ${raison}`);
    };
    if (!NOM.test(d.fichier)) refuser("nom attendu : NIVEAU-TYPE-Titre.pdf");
    if (!idsCours.has(d.cours)) refuser("cours inconnu");
    if (vus.has(d.fichier)) refuser("présent deux fois");
    if (!STATUTS.includes(d.statut)) refuser("statut attendu : public, pret ou prive");
    if (d.statut === "public" && /-corrige|-PROF-/i.test(d.fichier) && !d.publicationDemandee)
      refuser("corrigé ou document maître public, publication non demandée");
    if (d.image && !existsSync(resolve(dossier, "images", d.image))) refuser("image introuvable");
    if (!existsSync(resolve(dossier, "documents", d.fichier))) refuser("PDF introuvable");
    if (d.bd) {
      const raison = defautBd(dossier, d.bd, d.pages, fichiers);
      if (raison) refuser(`BD, ${raison}`);
    }
    vus.add(d.fichier);
  });
  if (!source.documents.some((d) => d.statut === "public"))
    throw new Error("Aucun document public dans le catalogue : le site serait vide");
  return source;
}

/** Un cours suit le plus ouvert de ses documents. */
function statutCours(source: Source, id: string): Statut {
  const siens = source.documents.filter((d) => d.cours === id).map((d) => d.statut);
  return STATUTS.find((s) => siens.includes(s)) ?? "prive";
}

/** Les cours d'un cran, avec leur dessin, et leurs ressources. */
function coursDuCran(dossier: string, source: Source, statut: Statut) {
  const cours = source.cours
    .filter((c) => statutCours(source, c.id) === statut)
    .map(({ rappel, ...c }): Cours => {
      const dessin = resolve(dossier, "contenu", `visuel-${c.id}.svg`);
      return existsSync(dessin) ? { ...c, visuel: readFileSync(dessin, "utf8") } : c;
    });
  const ressources: Record<string, string> = {};
  for (const { id } of cours) {
    const chemin = resolve(dossier, "contenu", `ressources-${id}.md`);
    if (existsSync(chemin)) ressources[id] = readFileSync(chemin, "utf8");
  }
  return { cours, ressources };
}

/** Ce qui part en clair sur le site. */
function cataloguePublic(dossier: string, source: Source): Omit<Catalogue, "protege"> {
  const { cours, ressources } = coursDuCran(dossier, source, "public");
  const publics = source.documents.filter((d) => d.statut === "public");
  // Une BD publique ne nomme pas une situation qui ne l'est pas.
  const bdPublique = (bd: Bd): Bd =>
    publics.some((d) => d.fichier === bd.situation) ? bd : { ...bd, situation: undefined };
  return {
    cours,
    ressources,
    documents: publics.map(({ publicationDemandee, ...d }) => ({
      ...d,
      ...(d.image && { image: nomCarte(d.image) }),
      ...(d.bd && { bd: bdPublique(d.bd) }),
      octets: statSync(resolve(dossier, "documents", d.fichier)).size,
    })),
  };
}

function phrase(nom: string): string {
  const p = normaliserPhrase(process.env[nom] ?? "");
  if (p.length < LONGUEUR_PHRASE)
    throw new Error(`${nom} : phrase absente ou trop courte (${LONGUEUR_PHRASE} caractères au moins)`);
  return p;
}

/** Chiffre les documents « pret » et « prive ». Rend les fichiers à publier dans prive/. */
async function chiffrerPrives(dossier: string, source: Source): Promise<Map<string, Uint8Array>> {
  const phrases: Record<Acces, string> = {
    enseignant: phrase("PHRASE_ENSEIGNANT"),
    collegue: phrase("PHRASE_ETUDIANTS"),
  };
  if (phrases.enseignant === phrases.collegue) throw new Error("Les deux phrases doivent être différentes");

  const sortie = new Map<string, Uint8Array>();
  const nomAleatoire = () => `${Buffer.from(alea(16)).toString("hex")}.bin`;
  const deposer = async (cle: CryptoKey, clair: Uint8Array<ArrayBuffer>): Promise<string> => {
    const nom = nomAleatoire();
    sortie.set(nom, await chiffrer(cle, nom, clair));
    return nom;
  };

  const niveau = async (statut: Statut): Promise<Ouverture["niveaux"][number]> => {
    const brute = alea(32);
    const cle = await cleAes(brute);
    const { cours, ressources } = coursDuCran(dossier, source, statut);
    const prive: CataloguePrive = { cours: cours.map((c) => ({ ...c, prive: true })), documents: [], ressources };
    for (const d of source.documents.filter((x) => x.statut === statut)) {
      const pdf = octets(resolve(dossier, "documents", d.fichier));
      const deposerImage = (nom: string) => deposer(cle, octets(resolve(dossier, "images", nom)));
      const image = d.image && (await deposer(cle, await carteWebp(dossier, d.image)));
      const bd = d.bd && {
        ...d.bd,
        pages: await Promise.all(d.bd.pages.map(async (p) => ({ ...p, image: await deposerImage(p.image) }))),
      };
      prive.documents.push({ ...d, image, bd, octets: pdf.length, chiffre: await deposer(cle, pdf) });
    }
    return { statut, cle: enBase64(brute), catalogue: await deposer(cle, enOctets(JSON.stringify(prive))) };
  };

  const niveaux = [await niveau("pret"), await niveau("prive")];
  const rappels = Object.fromEntries(source.cours.flatMap((c) => (c.rappel ? [[c.id, c.rappel]] : [])));
  const coffre = async (acces: Acces, rappels?: Record<string, string>): Promise<Coffre> => {
    const sel = alea(16);
    const cle = await deriver(await clePhrase(phrases[acces]), sel, ITERATIONS);
    const contenu = await chiffrer(cle, "coffre", enOctets(JSON.stringify({ acces, niveaux, rappels } satisfies Ouverture)));
    return { sel: enBase64(sel), contenu: enBase64(contenu) };
  };
  const fichier: FichierAcces = {
    iterations: ITERATIONS,
    coffres: [await coffre("enseignant", rappels), await coffre("collegue")],
  };
  sortie.set("acces.json", enOctets(JSON.stringify(fichier)));
  return sortie;
}

/** Les images des pages « Outils » et « Ressources officielles », dans contenu/images/. */
function imagesDesPages(): string[] {
  return ["outils.json", "officiel.json"]
    .flatMap((nom) => lire(resolve(CONTENU, nom)).rubriques)
    .flatMap((r: { cartes: { image: string }[] }) => r.cartes.map((c) => c.image));
}

export function catalogue(): Plugin {
  const ID = "virtual:catalogue";
  const dossier = trouverOriginaux();
  // La zone protégée n'existe que dans le site construit, pas avec « npm run dev ».
  let protege = false;
  return {
    name: "catalogue",
    configResolved(config) {
      protege = config.command === "build";
    },
    resolveId: (id) => (id === ID ? "\0" + ID : undefined),
    load(id) {
      if (id !== "\0" + ID) return;
      this.addWatchFile(resolve(dossier, "catalogue.json"));
      const contenu: Catalogue = { ...cataloguePublic(dossier, chargerSource(dossier)), protege };
      return `export default ${JSON.stringify(contenu)}`;
    },
    async generateBundle() {
      const source = chargerSource(dossier);
      const deposer = (fileName: string, contenu: Uint8Array) =>
        this.emitFile({ type: "asset", fileName, source: contenu });
      for (const d of source.documents.filter((x) => x.statut === "public")) {
        deposer(`documents/${d.fichier}`, octets(resolve(dossier, "documents", d.fichier)));
        if (d.image) deposer(`images/${nomCarte(d.image)}`, await carteWebp(dossier, d.image));
        for (const { image } of d.bd?.pages ?? []) deposer(`images/${image}`, octets(resolve(dossier, "images", image)));
      }
      for (const nom of imagesDesPages()) deposer(`images/${nom}`, octets(resolve(CONTENU, "images", nom)));
      for (const [nom, contenu] of await chiffrerPrives(dossier, source)) deposer(`prive/${nom}`, contenu);
    },
    configureServer(serveur) {
      serveur.middlewares.use((req, res, suite) => {
        const m = /^\/(documents|images)\/([^/?]+)/.exec(req.url ?? "");
        if (!m) return suite();
        const nom = basename(decodeURIComponent(m[2]!));
        const chemin = [nom, nom.replace(/\.webp$/, ".png")]
          .flatMap((n) => [resolve(dossier, m[1]!, n), resolve(CONTENU, m[1]!, n)])
          .find((c) => existsSync(c));
        if (!chemin) return suite();
        res.setHeader("Content-Type", TYPES_MIME[extname(chemin)] ?? "application/octet-stream");
        res.end(readFileSync(chemin));
      });
    },
  };
}
