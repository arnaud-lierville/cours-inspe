/**
 * Lecture d'un PDF dans la page : ses pages se suivent et défilent avec le site.
 * pdf.js n'est chargé qu'à la première lecture. Un PDF protégé est lu une fois déchiffré.
 */
import type { PageViewport, PDFDocumentLoadingTask, PDFPageProxy, RenderTask } from "pdfjs-dist";
import adresseTravailleur from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import { adresseClaire } from "./acces";
import { lienDocument, lienPdf, repereStatut } from "./composants";
import { TYPES, adresseLecture, adressePdf, bdDe, adresseBd, corrigeDe, cours, enonceDe, estCorrige, niveauDe, titreCourt, typeDe } from "./donnees";
import { icone } from "./icones";
import { pluriel, poids, t, url } from "./texte";
import type { Document } from "./types";

const ZOOMS = [1, 1.25, 1.5, 2, 2.5, 3];
/** Au-delà, un téléphone manque de mémoire. */
const LARGEUR_MAX = 2800;

interface Page {
  pdf: PDFPageProxy;
  base: PageViewport;
  zone: HTMLElement;
  proche: boolean;
  /** Largeur du dessin en place, en pixels ; 0 si la page n'est pas dessinée. */
  dessinee: number;
  tache?: RenderTask;
}

export function pageDocument(d: Document): string {
  const c = cours.find((x) => x.id === d.cours);
  const type = TYPES[typeDe(d)];
  const corrige = corrigeDe(d);
  const enonce = enonceDe(d);
  const bd = bdDe(d);
  const telecharger = `${icone("telecharger")}Télécharger`;
  return `<div class="page" data-niveau="${niveauDe(d)}">
    <header class="page-tete">
      <nav class="fil" aria-label="Fil d’Ariane"><a href="#/">Cours</a>${icone("suite")}${c ? `<a href="#/cours/${c.id}" data-retour>${t(c.titre)}</a>${icone("suite")}` : ""}<span aria-current="page">${t(titreCourt(d))}</span></nav>
      <p class="surtitre">${type.nom}${estCorrige(d) ? " · corrigé" : ""}</p>
      <h1 tabindex="-1">${t(titreCourt(d))}</h1>
      <p>${t(d.detail)}</p>
      ${repereStatut(d)}
      <div class="actions">
        ${
          d.chiffre
            ? `<button type="button" class="bouton" data-telecharger="${t(d.fichier)}">${telecharger}</button>`
            : `<a class="bouton" href="${url(adressePdf(d))}" download>${telecharger}</a>`
        }
        ${lienPdf(d, `${icone("externe")}Ouvrir le PDF`, "bouton")}
        ${corrige ? lienDocument(corrige, `${icone("coche")}Le corrigé`, "bouton") : ""}
        ${enonce ? lienDocument(enonce, `${icone(type.icone)}L’énoncé`, "bouton") : ""}
        ${bd ? `<a class="bouton" href="${adresseBd(bd)}">${icone("bd")}Lire la BD</a>` : ""}
        ${d.chiffre ? "" : `<button type="button" class="bouton" data-copier="${adresseLecture(d)}">${icone("lien")}Copier le lien</button>`}
      </div>
      <p class="note">${pluriel(d.pages, "page")}, ${poids(d.octets)}</p>
    </header>
  </div>
  <section class="lecteur" tabindex="0" aria-label="Pages du document"><p class="lecteur-attente" role="status">Chargement du document…</p></section>
  <div class="zoom" role="group" aria-label="Zoom" hidden>
    <button type="button" class="bouton-icone" data-zoom="-1" aria-label="Réduire" title="Réduire">${icone("reduire")}</button>
    <output>100\u00a0%</output>
    <button type="button" class="bouton-icone" data-zoom="1" aria-label="Agrandir" title="Agrandir">${icone("agrandir")}</button>
  </div>`;
}

export const pageIntrouvable = (): string => `<div class="page">
  <header class="page-tete">
    <h1 tabindex="-1">Document introuvable</h1>
    <p>Il n’est pas, ou plus, en accès libre. Si vous avez une phrase secrète, saisissez-la avec le cadenas.</p>
    <a class="bouton" href="#/documents">${icone("loupe")}Chercher un document</a>
  </header>
</div>`;

/** Affiche les pages du document ; rend la fonction à appeler quand on quitte la page. */
export function lire(main: HTMLElement, d: Document): () => void {
  const zone = main.querySelector<HTMLElement>(".lecteur")!;
  const barre = main.querySelector<HTMLElement>(".zoom")!;
  const depart = new AbortController();
  let chargement: PDFDocumentLoadingTask | undefined;
  depart.signal.addEventListener("abort", () => void chargement?.destroy());

  const ouvrir = async () => {
    const adresse = d.chiffre ? await adresseClaire(d.chiffre, "application/pdf") : adressePdf(d);
    const [pdfjs, reponse] = await Promise.all([
      import("pdfjs-dist/legacy/build/pdf.mjs"),
      fetch(adresse, { signal: depart.signal }),
    ]);
    if (!reponse.ok) throw new Error(`${reponse.status}`);
    const data = new Uint8Array(await reponse.arrayBuffer());
    if (depart.signal.aborted) return;
    pdfjs.GlobalWorkerOptions.workerSrc = adresseTravailleur;
    chargement = pdfjs.getDocument({ data });
    const pdf = await chargement.promise;
    const pages = await Promise.all(Array.from({ length: pdf.numPages }, (_, i) => pdf.getPage(i + 1)));
    if (!depart.signal.aborted) installer(pdfjs, pages, zone, barre, depart.signal);
  };
  ouvrir().catch(() => {
    if (!depart.signal.aborted)
      zone.innerHTML = `<p class="lecteur-attente" role="alert">Ce document ne s’affiche pas ici. Utilisez «\u00a0Ouvrir le PDF\u00a0», ou rechargez la page.</p>`;
  });
  return () => depart.abort();
}

function installer(
  pdfjs: typeof import("pdfjs-dist"),
  pdfs: PDFPageProxy[],
  zone: HTMLElement,
  barre: HTMLElement,
  signal: AbortSignal,
): void {
  const pages = pdfs.map((pdf, i): Page => {
    const base = pdf.getViewport({ scale: 1 });
    const feuille = document.createElement("div");
    feuille.className = `feuille${base.width > base.height ? " feuille-paysage" : ""}`;
    feuille.style.aspectRatio = `${base.width} / ${base.height}`;
    feuille.setAttribute("role", "group");
    feuille.setAttribute("aria-label", `Page ${i + 1} sur ${pdfs.length}`);
    return { pdf, base, zone: feuille, proche: false, dessinee: 0 };
  });
  const de = new Map<Element, Page>(pages.map((p) => [p.zone, p]));

  const dessiner = async (p: Page) => {
    const largeur = Math.round(Math.min(p.zone.clientWidth * devicePixelRatio, LARGEUR_MAX));
    if (!largeur || largeur === p.dessinee) return;
    p.tache?.cancel();
    p.dessinee = largeur;
    const viewport = p.pdf.getViewport({ scale: largeur / p.base.width });
    const canvas = document.createElement("canvas");
    canvas.width = largeur;
    canvas.height = Math.round(viewport.height);
    canvas.setAttribute("aria-hidden", "true");
    const tache = (p.tache = p.pdf.render({ canvas, viewport }));
    try {
      await tache.promise;
      // L'ancien dessin reste en place jusque-là : agrandir ne fait pas clignoter la page.
      if (p.tache === tache && p.proche) {
        p.zone.querySelector("canvas")?.remove();
        p.zone.prepend(canvas);
      }
    } catch {
      if (p.tache === tache) p.dessinee = 0;
    }
  };

  /** Le texte, transparent par-dessus le dessin : on peut le sélectionner, et un lecteur d'écran le lit. */
  const poserTexte = async (p: Page) => {
    const couche = document.createElement("div");
    couche.className = "feuille-texte";
    const [source, notes] = await Promise.all([p.pdf.getTextContent(), p.pdf.getAnnotations()]);
    await new pdfjs.TextLayer({ textContentSource: source, container: couche, viewport: p.base }).render();
    p.zone.append(couche);
    for (const n of notes) {
      if (n.subtype !== "Link" || !/^https?:/.test(n.url ?? "")) continue;
      const [x1, y1] = p.base.convertToViewportPoint(n.rect[0], n.rect[1]) as [number, number];
      const [x2, y2] = p.base.convertToViewportPoint(n.rect[2], n.rect[3]) as [number, number];
      const lien = document.createElement("a");
      lien.href = n.url;
      lien.target = "_blank";
      lien.rel = "noopener";
      lien.className = "feuille-lien";
      lien.setAttribute("aria-label", n.url);
      const part = (v: number, total: number) => `${(100 * v) / total}%`;
      lien.style.left = part(Math.min(x1, x2), p.base.width);
      lien.style.top = part(Math.min(y1, y2), p.base.height);
      lien.style.width = part(Math.abs(x2 - x1), p.base.width);
      lien.style.height = part(Math.abs(y2 - y1), p.base.height);
      p.zone.append(lien);
    }
  };

  let minuteur = 0;
  const redessiner = () => {
    clearTimeout(minuteur);
    minuteur = window.setTimeout(() => pages.filter((p) => p.proche).forEach((p) => void dessiner(p)), 120);
  };
  const tailles = new ResizeObserver((entrees) => {
    for (const { target, contentRect } of entrees)
      (target as HTMLElement).style.setProperty("--total-scale-factor", String(contentRect.width / de.get(target)!.base.width));
    redessiner();
  });
  // Seules les pages proches de l'écran sont dessinées ; les autres rendent leur mémoire.
  const presence = new IntersectionObserver(
    (entrees) => {
      for (const { target, isIntersecting } of entrees) {
        const p = de.get(target)!;
        p.proche = isIntersecting;
        if (isIntersecting) void dessiner(p);
        else {
          p.tache?.cancel();
          p.tache = undefined;
          p.dessinee = 0;
          p.zone.querySelector("canvas")?.remove();
        }
      }
    },
    { rootMargin: "100% 0px" },
  );

  zone.replaceChildren(...pages.map((p) => p.zone));
  for (const p of pages) {
    tailles.observe(p.zone);
    presence.observe(p.zone);
    void poserTexte(p).catch(() => undefined);
  }
  signal.addEventListener("abort", () => {
    clearTimeout(minuteur);
    tailles.disconnect();
    presence.disconnect();
  });
  installerZoom(zone, barre, signal);
  installerPrise(zone);
}

/**
 * Zoom du document, avec les boutons ou en pinçant (doigts, pavé tactile, Ctrl et molette).
 * Pincer agrandirait sinon tout le site, et ferait sortir les commandes de l'écran.
 */
function installerZoom(zone: HTMLElement, barre: HTMLElement, signal: AbortSignal): void {
  const boutons = [...barre.querySelectorAll<HTMLButtonElement>("[data-zoom]")];
  const maximum = ZOOMS.at(-1)!;
  let zoom = 1;
  // Si tout le site est déjà agrandi, pincer doit pouvoir le réduire.
  const vue = window.visualViewport;
  const siteAgrandi = () => !!vue && vue.scale > 1.01;

  /** L'endroit du document qui se trouve à ce point de l'écran. */
  const reperer = (x: number, y: number) => {
    const feuilles = [...zone.querySelectorAll<HTMLElement>(".feuille")];
    const feuille = feuilles.find((f) => f.getBoundingClientRect().bottom > y) ?? feuilles.at(-1)!;
    const r = feuille.getBoundingClientRect();
    return { feuille, x: (x - r.left) / r.width, y: (y - r.top) / r.height };
  };
  /** Change le zoom en gardant l'endroit repéré sous le point (x, y). */
  const fixer = (valeur: number, x: number, y: number, repere = reperer(x, y)) => {
    zoom = Math.min(Math.max(valeur, 1), maximum);
    zone.style.setProperty("--zoom", String(zoom));
    barre.querySelector("output")!.textContent = `${Math.round(zoom * 100)}\u00a0%`;
    boutons[0]!.disabled = zoom === 1;
    boutons[1]!.disabled = zoom === maximum;
    const r = repere.feuille.getBoundingClientRect();
    zone.scrollLeft += r.left + repere.x * r.width - x;
    // En haut de la page, l'en-tête du document ne bouge pas.
    if (repere.y > 0) scrollBy({ top: r.top + repere.y * r.height - y, behavior: "instant" });
  };

  barre.addEventListener("click", (e) => {
    const sens = Number((e.target as Element).closest<HTMLElement>("[data-zoom]")?.dataset.zoom);
    if (!sens) return;
    const suivant = sens > 0 ? ZOOMS.find((z) => z > zoom + 0.01) : ZOOMS.findLast((z) => z < zoom - 0.01);
    fixer(suivant ?? zoom, innerWidth / 2, innerHeight / 2);
  });

  // Pavé tactile dans Chrome, Edge et Firefox : une molette avec Ctrl.
  zone.addEventListener(
    "wheel",
    (e) => {
      if (!e.ctrlKey || siteAgrandi()) return;
      e.preventDefault();
      const pas = Math.min(Math.max(e.deltaY, -30), 30);
      fixer(zoom * Math.exp(-pas / 100), e.clientX, e.clientY);
    },
    { passive: false },
  );

  // Pavé tactile dans Safari ; sur iPhone, ces évènements doublent ceux des doigts.
  if ("GestureEvent" in window && !navigator.maxTouchPoints) {
    type Geste = MouseEvent & { scale: number };
    let depart = 1;
    zone.addEventListener("gesturestart", (e) => {
      if (siteAgrandi()) return;
      e.preventDefault();
      depart = zoom;
    });
    zone.addEventListener("gesturechange", (e) => {
      if (siteAgrandi()) return;
      e.preventDefault();
      const { scale, clientX, clientY } = e as Geste;
      fixer(depart * scale, clientX, clientY);
    });
  }

  let pince: { ecart: number; zoom: number; repere: ReturnType<typeof reperer> } | undefined;
  const mesurer = ([a, b]: TouchList) => ({
    ecart: Math.hypot(a!.clientX - b!.clientX, a!.clientY - b!.clientY),
    x: (a!.clientX + b!.clientX) / 2,
    y: (a!.clientY + b!.clientY) / 2,
  });
  zone.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length !== 2 || siteAgrandi()) return;
      e.preventDefault();
      const { ecart, x, y } = mesurer(e.touches);
      pince = { ecart, zoom, repere: reperer(x, y) };
    },
    { passive: false },
  );
  zone.addEventListener(
    "touchmove",
    (e) => {
      if (!pince || e.touches.length !== 2) return;
      e.preventDefault();
      const { ecart, x, y } = mesurer(e.touches);
      fixer((pince.zoom * ecart) / pince.ecart, x, y, pince.repere);
    },
    { passive: false },
  );
  for (const nom of ["touchend", "touchcancel"] as const) zone.addEventListener(nom, () => (pince = undefined));

  // Si tout le site a été agrandi, en pinçant hors du document, les commandes suivent l'écran.
  const suivre = () => {
    zone.style.touchAction = siteAgrandi() ? "auto" : "";
    if (!vue || !siteAgrandi()) {
      barre.style.cssText = "";
      return;
    }
    const x = vue.offsetLeft + vue.width / 2;
    const y = vue.offsetTop + vue.height - 16 / vue.scale;
    barre.style.cssText = `left:0;top:0;bottom:auto;translate:none;transform-origin:0 0;transform:translate(${x}px,${y}px) scale(${1 / vue.scale}) translate(-50%,-100%)`;
  };
  vue?.addEventListener("resize", suivre, { signal });
  vue?.addEventListener("scroll", suivre, { signal });
  suivre();
  barre.hidden = false;
}

/** Une page plus large que l'écran se déplace à la souris, en la tirant ; au doigt, elle glisse déjà. */
function installerPrise(zone: HTMLElement): void {
  const deborde = () => zone.scrollWidth > zone.clientWidth + 1;
  new ResizeObserver(() => zone.classList.toggle("deborde", deborde())).observe(zone.firstElementChild!);
  zone.addEventListener("dragstart", (e) => e.preventDefault());
  zone.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || !deborde()) return;
    let [x, y] = [e.clientX, e.clientY];
    let tire = false;
    const fin = new AbortController();
    const options = { signal: fin.signal };
    zone.addEventListener(
      "pointermove",
      (m) => {
        if (!tire && Math.hypot(m.clientX - x, m.clientY - y) < 5) return;
        if (!tire) zone.setPointerCapture(e.pointerId);
        tire = true;
        zone.scrollLeft -= m.clientX - x;
        scrollBy({ top: y - m.clientY, behavior: "instant" });
        [x, y] = [m.clientX, m.clientY];
      },
      options,
    );
    for (const nom of ["pointerup", "pointercancel"] as const) addEventListener(nom, () => fin.abort(), options);
  });
}
