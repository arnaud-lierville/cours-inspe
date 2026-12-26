/** Zone protégée : ouvrir les coffres avec une phrase, puis lire les fichiers chiffrés. */
import {
  cleAes,
  clePhrase,
  deBase64,
  dechiffrer,
  deriver,
  type FichierAcces,
  type Ouverture,
} from "./chiffrement";
import { composer, documents, zoneProtegee } from "./donnees";
import type { Acces, CataloguePrive, Document, Statut } from "./types";

let acces: Acces | null = null;
let prives: { statut: Statut; contenu: CataloguePrive }[] = [];
let apercu = false;
/** Clé de déchiffrement de chaque fichier de prive/. */
const cles = new Map<string, CryptoKey>();
const adresses = new Map<string, Promise<string>>();

export const accesOuvert = () => acces;
export const enApercu = () => apercu;

/** Aperçu de l'enseignant : les documents publics et ceux prêts à publier, présentés comme aux étudiants. */
export function voirApercu(oui: boolean): void {
  apercu = oui;
  const montres = oui ? prives.filter((p) => p.statut === "pret") : prives;
  composer(
    montres.map((p) => p.contenu),
    oui ? "etudiant" : acces!,
  );
}

const texte = (o: ArrayBuffer) => new TextDecoder().decode(o);

async function lire(adresse: string, cache: RequestCache = "default") {
  const r = await fetch(adresse, { cache });
  if (!r.ok) throw new Error(`${r.status}`);
  return r;
}

async function lirePrive(nom: string, cle: CryptoKey): Promise<ArrayBuffer> {
  const r = await lire(`prive/${nom}`);
  return dechiffrer(cle, nom, new Uint8Array(await r.arrayBuffer()));
}

/** Rend faux si la clé n'ouvre aucun coffre. */
async function ouvrirAvec(cle: CryptoKey): Promise<boolean> {
  const { iterations, coffres }: FichierAcces = await (await lire("prive/acces.json", "no-cache")).json();
  const essais = await Promise.all(
    coffres.map(async ({ sel, contenu }) => {
      const derivee = await deriver(cle, deBase64(sel), iterations);
      return dechiffrer(derivee, "coffre", deBase64(contenu)).catch(() => null);
    }),
  );
  const trouve = essais.find((e) => e !== null);
  if (!trouve) return false;

  const ouverture: Ouverture = JSON.parse(texte(trouve));
  prives = await Promise.all(
    ouverture.niveaux.map(async (n) => {
      const cleNiveau = await cleAes(deBase64(n.cle));
      const contenu: CataloguePrive = JSON.parse(texte(await lirePrive(n.catalogue, cleNiveau)));
      for (const d of contenu.documents) {
        cles.set(d.chiffre!, cleNiveau);
        if (d.image) cles.set(d.image, cleNiveau);
        for (const p of d.bd?.pages ?? []) cles.set(p.image, cleNiveau);
      }
      for (const c of contenu.cours) c.rappel = ouverture.rappels?.[c.id];
      return { statut: n.statut, contenu };
    }),
  );
  acces = ouverture.acces;
  voirApercu(false);
  return true;
}

export async function ouvrirPhrase(phrase: string, memoriser: boolean): Promise<boolean> {
  const cle = await clePhrase(phrase);
  if (!(await ouvrirAvec(cle))) return false;
  if (memoriser) await memoire((m) => m.put(cle, "cle")).catch(() => undefined);
  return true;
}

/** Au chargement : rouvre avec la clé gardée sur cet appareil, s'il y en a une. */
export async function reprendre(): Promise<void> {
  if (!zoneProtegee) return;
  try {
    const cle = await memoire<CryptoKey | undefined>((m) => m.get("cle"));
    // La phrase a changé : la clé gardée ne sert plus.
    if (cle && !(await ouvrirAvec(cle))) await oublier();
  } catch {
    // Hors ligne ou stockage refusé : le site public reste utilisable.
  }
}

export async function verrouiller(): Promise<void> {
  acces = null;
  prives = [];
  apercu = false;
  cles.clear();
  adresses.forEach((a) => void a.then(URL.revokeObjectURL, () => undefined));
  adresses.clear();
  composer();
  await oublier();
}

const oublier = () => memoire((m) => m.delete("cle")).then(() => undefined, () => undefined);

/** Adresse locale d'un fichier déchiffré, valable jusqu'au verrouillage. */
export function adresseClaire(nom: string, type: string): Promise<string> {
  const connue = adresses.get(nom);
  if (connue) return connue;
  const adresse = lirePrive(nom, cles.get(nom)!).then((clair) => URL.createObjectURL(new Blob([clair], { type })));
  adresses.set(nom, adresse);
  // Un échec n'est pas gardé : la prochaine demande réessaie.
  adresse.catch(() => adresses.delete(nom));
  return adresse;
}

export const documentProtege = (fichier: string): Document => documents.find((d) => d.fichier === fichier)!;

/**
 * Garde la clé dans IndexedDB plutôt que la phrase dans localStorage :
 * elle est non extractible, donc la phrase n'y est pas lisible.
 */
function memoire<T>(action: (m: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resoudre, rejeter) => {
    const base = indexedDB.open("cours-inspe", 1);
    base.onupgradeneeded = () => base.result.createObjectStore("acces");
    base.onerror = () => rejeter(base.error);
    base.onsuccess = () => {
      const requete = action(base.result.transaction("acces", "readwrite").objectStore("acces"));
      requete.onsuccess = () => resoudre(requete.result);
      requete.onerror = () => rejeter(requete.error);
      requete.transaction!.oncomplete = () => base.result.close();
    };
  });
}
