/** Bouton cadenas, fenêtre de saisie et ouverture des documents protégés. */
import { accesOuvert, adresseClaire, documentProtege, enApercu, ouvrirPhrase, verrouiller, voirApercu } from "./acces";
import { toast } from "./composants";
import { documents } from "./donnees";
import { icone } from "./icones";
import { pluriel } from "./texte";
import { oublierAttente } from "./statuts";
import type { Statut } from "./types";

const nombreDe = (s: Statut) => documents.filter((d) => d.statut === s).length;

const ouApercu = () => {
  const n = nombreDe("pret");
  return `${pluriel(n, "document")} prêt${n > 1 ? "s" : ""} à publier`;
};

/** Outils de l'enseignant et bandeau d'aperçu, selon la vue. */
export function afficherVue(outils: HTMLElement, bandeau: HTMLElement): void {
  const enseignant = accesOuvert() === "enseignant";
  outils.innerHTML =
    enseignant && !enApercu()
      ? `<a class="outil" href="#/statuts" data-page="statuts" aria-label="Statuts" title="Statuts">${icone("statuts")}<span>Statuts</span></a>
         <button type="button" class="outil" data-apercu="oui" aria-label="Voir comme les étudiants" title="Voir comme les étudiants">${icone("voir")}</button>`
      : "";
  bandeau.hidden = !enApercu();
  bandeau.innerHTML = enApercu()
    ? `${icone("voir")}<p>Aperçu de ce que verront les étudiants, avec ${ouApercu()}.</p>
       <button type="button" class="bouton" data-apercu="non">Revenir à ma vue</button>`
    : "";
}

export function installerVerrou(bouton: HTMLButtonElement, surChangement: () => void): void {
  const fenetre = document.createElement("dialog");
  fenetre.className = "modale";
  fenetre.setAttribute("aria-labelledby", "modale-titre");
  document.body.append(fenetre);

  const actualiser = () => {
    const ouvert = accesOuvert();
    const nom = ouvert === "enseignant" ? "Accès enseignant ouvert" : ouvert ? "Accès collègues ouvert" : "Accès protégé";
    bouton.innerHTML = icone(ouvert ? "ouvert" : "verrou");
    bouton.classList.toggle("actif", ouvert !== null);
    bouton.setAttribute("aria-label", nom);
    bouton.title = nom;
  };

  const tete = (titre: string) => `<div class="panneau-tete">
      <h2 id="modale-titre">${titre}</h2>
      <button type="button" class="bouton-icone" data-fermer aria-label="Fermer">${icone("fermer")}</button>
    </div>`;

  const formulaire = () => {
    fenetre.innerHTML = `${tete("Accès protégé")}
      <form class="modale-corps">
        <label for="phrase">Votre phrase secrète</label>
        <div class="champ-phrase">
          <input id="phrase" type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" required aria-describedby="phrase-erreur">
          <button type="button" class="bouton-icone" id="voir-phrase" aria-pressed="false" aria-label="Afficher la phrase">${icone("voir")}</button>
        </div>
        <p id="phrase-erreur" class="erreur" role="alert"></p>
        <label class="option">
          <input type="checkbox" id="memoriser">
          <span class="case">${icone("coche")}</span>
          <span class="option-nom">Rester connecté sur cet appareil</span>
        </label>
        <button class="bouton plein">Ouvrir</button>
      </form>`;
    const form = fenetre.querySelector("form")!;
    const champ = fenetre.querySelector<HTMLInputElement>("#phrase")!;
    const erreur = fenetre.querySelector<HTMLElement>("#phrase-erreur")!;
    const envoyer = form.querySelector<HTMLButtonElement>(".plein")!;
    const voir = fenetre.querySelector<HTMLButtonElement>("#voir-phrase")!;

    voir.addEventListener("click", () => {
      const visible = champ.type === "password";
      champ.type = visible ? "text" : "password";
      voir.innerHTML = icone(visible ? "masquer" : "voir");
      voir.setAttribute("aria-pressed", String(visible));
      champ.focus();
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (envoyer.disabled) return;
      erreur.textContent = "";
      envoyer.disabled = true;
      envoyer.textContent = "Vérification…";
      try {
        if (await ouvrirPhrase(champ.value, fenetre.querySelector<HTMLInputElement>("#memoriser")!.checked)) {
          fenetre.close();
          actualiser();
          surChangement();
          toast(`${pluriel(documents.length - nombreDe("public"), "document")} en plus`);
          return;
        }
        erreur.textContent = "Cette phrase n’ouvre rien. Vérifiez chaque mot.";
        champ.select();
      } catch {
        erreur.textContent = "Lecture impossible. Vérifiez la connexion, puis réessayez.";
      } finally {
        envoyer.disabled = false;
        envoyer.textContent = "Ouvrir";
      }
    });
  };

  const etatOuvert = () => {
    fenetre.innerHTML = `${tete(accesOuvert() === "enseignant" ? "Accès enseignant" : "Accès collègues")}
      <div class="modale-corps">
        <p>Vous voyez ${pluriel(documents.length - nombreDe("public"), "document")} de plus que les étudiants.${accesOuvert() === "collegue" ? " Ils portent la mention « Non publié » : merci de ne pas les diffuser." : ""}</p>
        <button type="button" class="bouton plein" id="verrouiller">${icone("verrou")}Verrouiller</button>
      </div>`;
    fenetre.querySelector("#verrouiller")!.addEventListener("click", async () => {
      oublierAttente();
      await verrouiller();
      fenetre.close();
      actualiser();
      surChangement();
      toast("Accès verrouillé");
    });
  };

  document.addEventListener("click", (e) => {
    const vue = (e.target as Element).closest<HTMLElement>("[data-apercu]")?.dataset.apercu;
    if (!vue) return;
    voirApercu(vue === "oui");
    surChangement();
  });
  bouton.addEventListener("click", () => {
    if (accesOuvert()) etatOuvert();
    else formulaire();
    fenetre.showModal();
    fenetre.querySelector<HTMLElement>("#phrase")?.focus();
  });
  fenetre.addEventListener("click", (e) => {
    const cible = e.target as Element;
    if (cible === fenetre || cible.closest("[data-fermer]")) fenetre.close();
  });
  // La phrase saisie ne reste pas dans la page.
  fenetre.addEventListener("close", () => fenetre.replaceChildren());
  actualiser();
}

const ECHEC = "Ouverture impossible. Rechargez la page : le site a peut-être changé.";

export async function ouvrirDocument(fichier: string): Promise<void> {
  // L'onglet s'ouvre tout de suite, sinon le navigateur le prend pour une publicité.
  const onglet = window.open("", "_blank");
  try {
    const adresse = await adresseClaire(documentProtege(fichier).chiffre!, "application/pdf");
    if (onglet) onglet.location.replace(adresse);
    else location.assign(adresse);
  } catch {
    onglet?.close();
    toast(ECHEC, true);
  }
}

export async function telechargerDocument(fichier: string): Promise<void> {
  try {
    const lien = document.createElement("a");
    lien.href = await adresseClaire(documentProtege(fichier).chiffre!, "application/pdf");
    lien.download = fichier;
    lien.click();
  } catch {
    toast(ECHEC, true);
  }
}

const IMAGE = "image/webp";

/** Télécharge les cartes mentales l'une après l'autre, pour qu'elles soient là à l'ouverture d'un cours. */
export async function prechargerCartes(): Promise<void> {
  for (const d of documents.filter((x) => x.image)) {
    // L'accès a changé entre-temps : un autre appel prend la suite.
    if (!documents.includes(d)) return;
    try {
      if (d.chiffre) await adresseClaire(d.image!, IMAGE);
      else await fetch(`images/${d.image}`);
    } catch {
      // Sans gravité : la carte sera redemandée à l'ouverture du cours.
    }
  }
}

export function chargerImages(zone: HTMLElement): void {
  zone.querySelectorAll<HTMLImageElement>("img[data-chiffre]").forEach(async (img) => {
    try {
      img.src = await adresseClaire(img.dataset.chiffre!, IMAGE);
    } catch {
      toast(ECHEC, true);
    }
  });
}
