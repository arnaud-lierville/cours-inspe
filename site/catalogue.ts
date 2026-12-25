/**
 * Greffon Vite : assemble le site à partir des catalogues.
 *
 * - contenu/catalogue.json : documents publics, copiés tels quels.
 * - DOSSIER_PRIVE/catalogue.json, s'il est fourni : documents « pret » ou « prive »,
 *   publiés seulement chiffrés. PHRASE_ENSEIGNANT ouvre tout, PHRASE_ETUDIANTS
 *   (l'aperçu) ouvre ce qui est prêt à publier.
 *
 * Les journaux de publication sont publics : une erreur sur un document protégé
 * donne son rang, jamais son nom.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, resolve } from "node:path";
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
import type { Acces, CataloguePrive, Cours, Document, Statut } from "./src/types";

type DocumentSource = Omit<Document, "octets" | "statut"> & {
  /** À mettre à true seulement quand Arnaud demande de publier ce corrigé ou ce document PROF. */
  publicationDemandee?: boolean;
};
type DocumentPrive = Omit<Document, "octets" | "chiffre">;

const ICI = import.meta.dirname;
const FICHIERS = resolve(ICI, "../multiplication/.gitbook/assets");
const CONTENU = resolve(ICI, "contenu");
const NOM = /^(L1|M1)-(CM|CR|ED|SC|TD|TP|DOC|PROF)-[A-Za-z0-9-]+\.pdf$/;
const LONGUEUR_PHRASE = 20;

const lire = (chemin: string) => JSON.parse(readFileSync(chemin, "utf8"));
const octets = (chemin: string) => new Uint8Array(readFileSync(chemin));

function chargerCatalogue(): { cours: Cours[]; documents: Document[] } {
  const source: { cours: Cours[]; documents: DocumentSource[] } = lire(resolve(CONTENU, "catalogue.json"));
  const idsCours = new Set(source.cours.map((c) => c.id));
  const vus = new Set<string>();

  const documents = source.documents.map(({ publicationDemandee, ...doc }): Document => {
    const refuser = (raison: string): never => {
      throw new Error(`Catalogue, ${doc.fichier} : ${raison}`);
    };
    if (!NOM.test(doc.fichier)) refuser("nom attendu : NIVEAU-TYPE-Titre.pdf");
    if (!idsCours.has(doc.cours)) refuser(`cours inconnu « ${doc.cours} »`);
    if (vus.has(doc.fichier)) refuser("présent deux fois");
    if (/-corrige|-PROF-/i.test(doc.fichier) && !publicationDemandee)
      refuser("corrigé ou document maître, publication non demandée");
    const chemin = resolve(FICHIERS, doc.fichier);
    if (!existsSync(chemin)) refuser("PDF introuvable");
    vus.add(doc.fichier);
    return { ...doc, statut: "public", octets: statSync(chemin).size };
  });

  const cours = source.cours.filter((c) => documents.some((d) => d.cours === c.id));
  return { cours, documents };
}

function phrase(nom: string): string {
  const p = normaliserPhrase(process.env[nom] ?? "");
  if (p.length < LONGUEUR_PHRASE)
    throw new Error(`${nom} : phrase absente ou trop courte (${LONGUEUR_PHRASE} caractères au moins)`);
  return p;
}

/** Chiffre la zone protégée. Rend les fichiers à publier dans prive/. */
async function chiffrerPrives(dossier: string): Promise<Map<string, Uint8Array>> {
  const phrases: Record<Acces, string> = {
    enseignant: phrase("PHRASE_ENSEIGNANT"),
    apercu: phrase("PHRASE_ETUDIANTS"),
  };
  if (phrases.enseignant === phrases.apercu) throw new Error("Les deux phrases doivent être différentes");

  const publics = chargerCatalogue();
  const source: { cours: Cours[]; documents: DocumentPrive[] } = lire(resolve(dossier, "catalogue.json"));
  const publies = new Set(publics.cours.map((c) => c.id));
  const connus = new Set([...publies, ...source.cours.map((c) => c.id)]);
  const vus = new Set(publics.documents.map((d) => d.fichier));

  source.cours.forEach((c, i) => {
    if (publies.has(c.id)) throw new Error(`Cours protégé n° ${i + 1} : déjà publié`);
  });
  source.documents.forEach((d, i) => {
    const refuser = (raison: string): never => {
      throw new Error(`Document protégé n° ${i + 1} : ${raison}`);
    };
    if (!NOM.test(d.fichier)) refuser("nom attendu : NIVEAU-TYPE-Titre.pdf");
    if (!connus.has(d.cours)) refuser("cours inconnu");
    if (vus.has(d.fichier)) refuser("présent deux fois, ou déjà public");
    if (d.statut !== "pret" && d.statut !== "prive") refuser("statut attendu : pret ou prive");
    if (d.image && !existsSync(resolve(dossier, "images", d.image))) refuser("image introuvable");
    if (!existsSync(resolve(dossier, "documents", d.fichier))) refuser("PDF introuvable");
    vus.add(d.fichier);
  });

  const sortie = new Map<string, Uint8Array>();
  const nomAleatoire = () => `${Buffer.from(alea(16)).toString("hex")}.bin`;
  const deposer = async (cle: CryptoKey, clair: Uint8Array<ArrayBuffer>): Promise<string> => {
    const nom = nomAleatoire();
    sortie.set(nom, await chiffrer(cle, nom, clair));
    return nom;
  };

  /** Un cours non publié suit le plus ouvert de ses documents. */
  const statutCours = (c: Cours): Statut =>
    source.documents.some((d) => d.cours === c.id && d.statut === "pret") ? "pret" : "prive";

  const niveau = async (statut: Statut): Promise<Ouverture["niveaux"][number]> => {
    const brute = alea(32);
    const cle = await cleAes(brute);
    const prive: CataloguePrive = { cours: [], documents: [], ressources: {} };
    for (const c of source.cours.filter((x) => statutCours(x) === statut)) {
      prive.cours.push({ ...c, prive: true });
      const ressources = resolve(dossier, "contenu", `ressources-${c.id}.md`);
      if (existsSync(ressources)) prive.ressources[c.id] = readFileSync(ressources, "utf8");
    }
    for (const d of source.documents.filter((x) => x.statut === statut)) {
      const pdf = octets(resolve(dossier, "documents", d.fichier));
      const image = d.image && (await deposer(cle, octets(resolve(dossier, "images", d.image))));
      prive.documents.push({ ...d, image, octets: pdf.length, chiffre: await deposer(cle, pdf) });
    }
    return { statut, cle: enBase64(brute), catalogue: await deposer(cle, enOctets(JSON.stringify(prive))) };
  };

  const pret = await niveau("pret");
  const prive = await niveau("prive");
  const coffre = async (acces: Acces, niveaux: Ouverture["niveaux"]): Promise<Coffre> => {
    const sel = alea(16);
    const cle = await deriver(await clePhrase(phrases[acces]), sel, ITERATIONS);
    const contenu = await chiffrer(cle, "coffre", enOctets(JSON.stringify({ acces, niveaux } satisfies Ouverture)));
    return { sel: enBase64(sel), contenu: enBase64(contenu) };
  };
  const fichier: FichierAcces = {
    iterations: ITERATIONS,
    coffres: [await coffre("enseignant", [pret, prive]), await coffre("apercu", [pret])],
  };
  sortie.set("acces.json", enOctets(JSON.stringify(fichier)));
  return sortie;
}

function imagesUtilisees(documents: Document[]): string[] {
  const cartes = ["outils.json", "officiel.json"]
    .flatMap((nom) => lire(resolve(CONTENU, nom)).rubriques)
    .flatMap((r: { cartes: { image: string }[] }) => r.cartes.map((c) => c.image));
  return [...documents.flatMap((d) => d.image ?? []), ...cartes];
}

export function catalogue(): Plugin {
  const ID = "virtual:catalogue";
  const dossierPrive = process.env.DOSSIER_PRIVE ? resolve(process.env.DOSSIER_PRIVE) : null;
  let protege = false;
  return {
    name: "catalogue",
    configResolved(config) {
      // La zone protégée n'existe que dans le site construit, pas avec « npm run dev ».
      protege = dossierPrive !== null && config.command === "build";
    },
    resolveId: (id) => (id === ID ? "\0" + ID : undefined),
    load(id) {
      if (id !== "\0" + ID) return;
      this.addWatchFile(resolve(CONTENU, "catalogue.json"));
      return `export default ${JSON.stringify({ ...chargerCatalogue(), protege })}`;
    },
    async generateBundle() {
      const { documents } = chargerCatalogue();
      const deposer = (fileName: string, source: Uint8Array) => this.emitFile({ type: "asset", fileName, source });
      documents.forEach((d) => deposer(`documents/${d.fichier}`, octets(resolve(FICHIERS, d.fichier))));
      imagesUtilisees(documents).forEach((nom) => deposer(`images/${nom}`, octets(resolve(FICHIERS, nom))));
      if (protege) for (const [nom, contenu] of await chiffrerPrives(dossierPrive!)) deposer(`prive/${nom}`, contenu);
    },
    configureServer(serveur) {
      serveur.middlewares.use((req, res, suite) => {
        const m = /^\/(documents|images)\/([^/?]+)/.exec(req.url ?? "");
        const chemin = m && resolve(FICHIERS, basename(decodeURIComponent(m[2]!)));
        if (!chemin || !existsSync(chemin)) return suite();
        res.setHeader("Content-Type", chemin.endsWith(".pdf") ? "application/pdf" : "image/png");
        res.end(readFileSync(chemin));
      });
    },
  };
}
