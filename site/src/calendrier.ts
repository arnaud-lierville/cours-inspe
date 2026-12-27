/** Page « Calendrier », et ses rappels sur l'accueil et dans chaque cours. */
import seancesJson from "../contenu/calendrier.json";
import { NIVEAUX, cours, statutsVisibles } from "./donnees";
import { icone } from "./icones";
import { t } from "./texte";
import type { Cours, Niveau, Seance } from "./types";

const seances = (seancesJson as Seance[]).sort((a, b) => cle(a).localeCompare(cle(b)));

function cle(s: Seance): string {
  return `${s.date} ${s.debut}`;
}

/** « 2027-01-06 15:45 » à Paris, où que soit réglé l'appareil : se compare aux dates des séances. */
const maintenant = () => new Date().toLocaleString("sv-SE", { timeZone: "Europe/Paris" }).slice(0, 16);

const estPassee = (s: Seance) => `${s.date} ${s.fin}` <= maintenant();

/** La prochaine séance, avec l'autre groupe de TP du même jour s'il n'est pas déjà passé. */
function prochaine(liste: Seance[]): Seance[] {
  const reste = liste.filter((s) => !estPassee(s));
  return reste.filter((s) => s.date === reste[0]!.date && s.niveau === reste[0]!.niveau && s.theme === reste[0]!.theme);
}

const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T12:00Z`).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", ...options });
const jourMois = (s: Seance) => format(s.date, { day: "numeric", month: "long" }).replace(" ", "\u00a0");
const horaire = (s: Seance) => `${s.debut.replace(":", "h")}\u2060–\u2060${s.fin.replace(":", "h")}`;
const nature = (s: Seance) => (s.groupe ? `${s.type} gr.\u00a0${s.groupe}` : s.type);

/** Les cours de la séance que la vue courante laisse voir. */
const coursVisibles = (s: Seance) => cours.filter((c) => s.cours.includes(c.id));

function ligne(s: Seance, enAvant: boolean): string {
  const passee = estPassee(s);
  const liens = coursVisibles(s).map((c) => `<a href="#/cours/${c.id}">${icone("cours")}${t(c.titre)}</a>`);
  return `<li class="seance${passee ? " seance-passee" : ""}${enAvant ? " seance-prochaine" : ""}" data-niveau="${s.niveau}">
    <time datetime="${s.date}T${s.debut}">${format(s.date, { weekday: "short" })}<strong>${format(s.date, { day: "numeric" })}</strong>${format(s.date, { month: "short" })}</time>
    <p class="seance-horaire">${horaire(s)}</p>
    <p class="seance-type"><span class="niveau">${s.niveau}</span>${nature(s)}</p>
    <div>
      ${enAvant ? `<p class="seance-repere">Prochaine séance</p>` : ""}
      <h3>${t(s.theme)}</h3>
      ${passee ? `<p class="note">Séance passée</p>` : ""}
      ${liens.length ? `<p class="seance-cours">${liens.join("")}</p>` : ""}
    </div>
  </li>`;
}

/** Le total des heures, pour l'enseignant seulement. */
function heures(): string {
  const total = (niveau?: Niveau) => {
    const minutes = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
    const somme = seances
      .filter((s) => !niveau || s.niveau === niveau)
      .reduce((n, s) => n + minutes(s.fin) - minutes(s.debut), 0);
    return `${(somme / 60).toLocaleString("fr-FR")}\u00a0h`;
  };
  return `<p><strong>${total()}</strong>, dont ${total("M1")} en M1 et ${total("L1")} en L1.</p>`;
}

export function pageCalendrier(choix: string | null): string {
  const niveau = choix && choix in NIVEAUX ? (choix as Niveau) : null;
  const liste = seances.filter((s) => !niveau || s.niveau === niveau);
  const suivantes = prochaine(liste);
  const mois = [...new Set(liste.map((s) => s.date.slice(0, 7)))];
  const lien = (n: Niveau | null) =>
    `<a href="#/calendrier${n ? `?niveau=${n}` : ""}"${n ? ` data-niveau="${n}" aria-label="${NIVEAUX[n]}"` : ""}${n === niveau ? ' aria-current="true"' : ""}>${n ?? "Tout"}</a>`;
  return `<div class="page">
    <header class="page-tete">
      <h1 tabindex="-1">Calendrier</h1>
      <p>Les séances de Master 1 et de Licence 1.</p>
      ${statutsVisibles ? heures() : ""}
      <nav class="choix-niveau" aria-label="Choisir un niveau">${lien(null)}${lien("M1")}${lien("L1")}</nav>
    </header>
    ${mois
      .map((m) => {
        const nom = format(`${m}-01`, { month: "long", year: "numeric" });
        return `<section class="groupe"><h2>${nom[0]!.toUpperCase()}${nom.slice(1)}</h2>
          <ul class="seances">${liste
            .filter((s) => s.date.startsWith(m))
            .map((s) => ligne(s, suivantes.includes(s)))
            .join("")}</ul></section>`;
      })
      .join("")}
  </div>`;
}

/** Sur l'accueil : la prochaine séance de chaque niveau, tant qu'il en reste. */
export function prochainesSeances(niveaux: Niveau[]): string {
  const cartes = niveaux.flatMap((niveau) => {
    const suivantes = prochaine(seances.filter((s) => s.niveau === niveau));
    const s = suivantes[0];
    if (!s) return [];
    const quand = suivantes.map((x) => horaire(x) + (x.groupe ? `\u00a0(gr.\u00a0${x.groupe})` : "")).join(", ");
    return `<a class="prochaine" data-niveau="${niveau}" href="#/calendrier?niveau=${niveau}">
      ${icone("calendrier")}
      <span>
        <span class="prochaine-titre">Prochaine séance · ${niveau}</span>
        <strong>${format(s.date, { weekday: "long" })} ${jourMois(s)}, ${quand}</strong>
        <span>${s.type}\u00a0: ${t(s.theme)}</span>
      </span>
    </a>`;
  });
  return cartes.length ? `<section class="prochaines" aria-label="Prochaines séances">${cartes.join("")}</section>` : "";
}

/** Dans un cours : ses dates, une seule fois par jour. */
export function datesCours(c: Cours): string {
  const siennes = seances.filter((s) => s.cours.includes(c.id));
  const jours = siennes.filter((s) => siennes.findLast((x) => x.date === s.date) === s);
  if (!jours.length) return "";
  return `<div class="dates">
    <a href="#/calendrier?niveau=${c.niveau}">${icone("calendrier")}Séances</a>
    <ul>${jours
      .map((s) => `<li${estPassee(s) ? ' class="passee"' : ""}><time datetime="${s.date}">${jourMois(s)}</time> (${s.type})</li>`)
      .join("")}</ul>
  </div>`;
}
