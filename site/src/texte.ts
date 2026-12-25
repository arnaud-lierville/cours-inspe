const NBSP = "\u00a0";

/** Échappe le HTML et pose les espaces insécables du français. */
export const t = (s: string): string =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "’")
    .replace(/ ([:;?!»%])/g, NBSP + "$1")
    .replace(/« /g, "«" + NBSP)
    .replace(/\b(p\.|n°) (?=\d)/g, "$1" + NBSP);

export const url = (s: string): string => s.replaceAll("&", "&amp;").replaceAll('"', "%22");

export const lienExterne = (adresse: string, contenu: string): string =>
  `<a href="${url(adresse)}" target="_blank" rel="noopener">${contenu}</a>`;

/** Le peu de Markdown utile aux ressources : titres, listes, liens et italique. */
export function markdown(source: string): string {
  const ligne = (s: string) => {
    let sortie = "";
    let fin = 0;
    for (const m of s.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)|_([^_]+)_/g)) {
      sortie += t(s.slice(fin, m.index));
      sortie += m[2] ? lienExterne(m[2], t(m[1]!)) : `<em>${t(m[3]!)}</em>`;
      fin = m.index + m[0].length;
    }
    return sortie + t(s.slice(fin));
  };
  return source
    .trim()
    .split(/\n{2,}/)
    .map((bloc) => {
      if (bloc.startsWith("## ")) return `<h3>${ligne(bloc.slice(3))}</h3>`;
      if (bloc.startsWith("- "))
        return `<ul>${bloc.split("\n").map((l) => `<li>${ligne(l.slice(2))}</li>`).join("")}</ul>`;
      return `<p>${ligne(bloc)}</p>`;
    })
    .join("");
}

export const poids = (octets: number): string =>
  octets >= 1e6
    ? `${(octets / 1e6).toFixed(1).replace(".", ",")}${NBSP}Mo`
    : `${Math.round(octets / 1e3)}${NBSP}ko`;

export const pluriel = (n: number, mot: string): string => `${n}${NBSP}${mot}${n > 1 ? "s" : ""}`;
