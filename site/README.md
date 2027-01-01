# Site des cours

Application web statique (Vite, TypeScript, CSS), publiée avec GitHub Pages par `.github/workflows/site.yml`.

- Les documents, leur catalogue, les ressources et le dessin d'accueil de chaque cours sont dans le dépôt privé `cours-inspe-prive`, lu au moment de publier. Aucun n'est ici.
- `contenu/outils.json` et `contenu/officiel.json` : les pages « Outils » et « Ressources officielles ». Changer `miseAJour` à chaque modification. Leurs images sont dans `contenu/images/`.

## Trois crans

Chaque document porte un `statut` dans `catalogue.json`, au dépôt privé.

| Cran | `statut` | Qui le voit |
|---|---|---|
| Public | `public` | tout le monde |
| Prêt à publier | `pret` | phrase des collègues et phrase enseignant |
| Non public | `prive` | phrase des collègues et phrase enseignant |

Les collègues voient tout, avec « Non publié » sur ce que les étudiants ne voient pas, mais ni les statuts ni la page « Statuts ». « Prêt à publier » se distingue de « non public » dans la vue enseignant : son bouton « Voir comme les étudiants » montre les documents publics et prêts à publier.

- **Changer un statut** : modifier `statut` dans le catalogue, pousser le dépôt privé, puis relancer « Publier le site » dans Actions. Aucun fichier ne change de place.
- Un corrigé ou un document PROF public demande aussi `"publicationDemandee": true`.
- Un cours devient visible de tous avec son premier document public. Son `rappel` s'affiche avant ; seule la phrase enseignant le donne à lire.
- La page « Statuts » (vue enseignant) prépare une commande à coller dans le projet Claude : `Changer les statuts :`, puis une ligne `- fichier.pdf : statut actuel → nouveau statut` par document. Avant de l'appliquer, vérifier que le statut actuel est toujours le bon.

La publication s'arrête, et le site en ligne reste comme il est, si le dépôt privé n'a pas pu être lu, si un PDF ou une image manque, si un nom ne suit pas `NIVEAU-TYPE-Titre.pdf`, si un document est présent deux fois, ou si aucun document n'est public.

## Calendrier

`contenu/calendrier.json` : une ligne par séance, deux lignes quand deux groupes de TP se suivent. `cours` liste les identifiants des cours traités : la séance y mène, et ses dates s'affichent dans le cours, si le visiteur voit ce cours. « Prochaine séance », sur l'accueil et la page, suit l'heure de Paris. Le total des heures, calculé, ne s'affiche que dans la vue enseignant.

## Lecture des documents

Un document s'ouvre dans le site (`#/doc/<nom sans .pdf>`) : pdf.js dessine ses pages à la suite, dans la page elle-même, sans cadre ni barre de défilement à part. Rien à préparer : déposer le PDF suffit. Un document protégé est déchiffré puis lu de la même façon. « Le corrigé » et « L'énoncé » se relient par le nom (`-corrige`), et n'apparaissent que si le visiteur y a accès. Dans les listes, la carte de l'énoncé est posée sur celle du corrigé, dont la bande qui dépasse s'ouvre à part ; un corrigé trouvé sans son énoncé garde sa carte. pdf.js (Mozilla, licence Apache 2.0) n'est chargé qu'à la première lecture.

## Cartes mentales

Au dépôt privé, l'image d'une carte mentale reste un PNG. La publication la convertit en WebP sans perte (`sharp`, dans `catalogue.ts`), trois fois moins lourd. Dès l'ouverture du site, les cartes que le visiteur peut voir se chargent en arrière-plan, l'une après l'autre (`prechargerCartes`), pour s'afficher sans attente dans les cours.

## Rubrique « BD »

Un document qui a un champ `bd` dans le catalogue paraît aussi dans la rubrique « BD » et se lit en ligne : page entière sur grand écran, case par case sur téléphone. Ses images suivent son statut, chiffrées comme son PDF. L'onglet ne s'affiche que si le visiteur peut voir au moins une BD. Pour en ajouter une, suivre le README du dépôt privé.

## Chiffrement

GitHub chiffre les documents des deux derniers crans à la publication (AES-256-GCM, clés tirées au hasard à chaque fois, clé de chaque phrase dérivée par PBKDF2) et ne met en ligne que des fichiers `prive/<hasard>.bin`.

Trois secrets, à saisir dans Settings, Secrets and variables, Actions : `JETON_PRIVE` (jeton limité au dépôt privé, « Contents » en lecture), `PHRASE_ENSEIGNANT` et `PHRASE_ETUDIANTS` (celle des collègues ; le nom est resté d'un premier usage), de 20 caractères au moins. Pour changer une phrase : modifier le secret, puis relancer « Publier le site ».

`JETON_PRIVE` expire : sans lui, le site reste en ligne mais ne se met plus à jour. Pour le renouveler, régénérer le jeton dans GitHub (Settings, Developer settings, Fine-grained tokens), coller la nouvelle valeur dans le secret, puis relancer « Publier le site ».

Le nombre et la taille des fichiers chiffrés restent visibles, pas leurs titres. Ne jamais écrire ici le titre d'un document protégé : ce dépôt et ses journaux sont publics.

## Travailler en local

`DOSSIER_PRIVE` indique une copie du dépôt privé. La construction demande aussi `PHRASE_ENSEIGNANT` et `PHRASE_ETUDIANTS` : des phrases d'essai suffisent.

    npm ci
    DOSSIER_PRIVE=../../cours-inspe-prive npm run dev
    DOSSIER_PRIVE=../../cours-inspe-prive npm run build
