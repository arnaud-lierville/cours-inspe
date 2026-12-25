/**
 * Chiffrement commun à la construction du site (Node) et au navigateur.
 *
 * Chaque publication tire deux clés au hasard, une par cran. Elles chiffrent les
 * documents, et sont elles-mêmes chiffrées avec une clé dérivée de chaque phrase.
 */
import type { Acces, Statut } from "./types";

export const ITERATIONS = 1_000_000;

type Octets = Uint8Array<ArrayBuffer>;

/** Une phrase ouvre un coffre, qui dit de quel accès il s'agit et donne les clés. */
export interface Coffre {
  sel: string;
  contenu: string;
}
export interface FichierAcces {
  iterations: number;
  coffres: Coffre[];
}
export interface Ouverture {
  acces: Acces;
  /** Pour chaque cran accessible : la clé et le nom du catalogue chiffré. */
  niveaux: { statut: Statut; cle: string; catalogue: string }[];
  /** Coffre de l'enseignant seulement : le rappel de chaque cours non publié. */
  rappels?: Record<string, string>;
}

export const enBase64 = (o: Uint8Array): string => btoa(Array.from(o, (n) => String.fromCharCode(n)).join(""));
export const deBase64 = (s: string): Octets => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const enOctets = (s: string): Octets => new TextEncoder().encode(s) as Octets;

export const alea = (n: number): Octets => crypto.getRandomValues(new Uint8Array(n));

/** Majuscules et espaces en trop ne comptent pas : les téléphones en ajoutent. */
export const normaliserPhrase = (s: string): string => s.normalize("NFC").toLowerCase().trim().replace(/\s+/g, " ");

export const clePhrase = (phrase: string): Promise<CryptoKey> =>
  crypto.subtle.importKey("raw", enOctets(normaliserPhrase(phrase)), "PBKDF2", false, ["deriveKey"]);

export const deriver = (cle: CryptoKey, sel: Octets, iterations: number): Promise<CryptoKey> =>
  crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: sel, iterations },
    cle,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );

export const cleAes = (brute: Octets): Promise<CryptoKey> =>
  crypto.subtle.importKey("raw", brute, "AES-GCM", false, ["encrypt", "decrypt"]);

/** `nom` est authentifié : un fichier chiffré ne peut pas être échangé contre un autre. */
export async function chiffrer(cle: CryptoKey, nom: string, clair: Octets): Promise<Octets> {
  const iv = alea(12);
  const chiffre = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enOctets(nom) }, cle, clair);
  const sortie = new Uint8Array(12 + chiffre.byteLength);
  sortie.set(iv);
  sortie.set(new Uint8Array(chiffre), 12);
  return sortie;
}

export const dechiffrer = (cle: CryptoKey, nom: string, donnees: Octets): Promise<ArrayBuffer> =>
  crypto.subtle.decrypt(
    { name: "AES-GCM", iv: donnees.subarray(0, 12), additionalData: enOctets(nom) },
    cle,
    donnees.subarray(12),
  );
