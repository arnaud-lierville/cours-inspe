# Site des cours

Application web statique (Vite, TypeScript, CSS), publiée avec GitHub Pages par `.github/workflows/site.yml`.

- `contenu/catalogue.json` : les cours et les documents. Le niveau et le type viennent du nom du PDF.
- `contenu/ressources-<cours>.md` : les ressources de chaque cours.
- `contenu/outils.json` et `contenu/officiel.json` : les deux autres pages. Changer `miseAJour` à chaque modification.
- Les PDF et les images sont lus dans `multiplication/.gitbook/assets/`, l'ancien dossier de GitBook : ne pas le supprimer.

## Trois crans

| Cran | Où est l'original | Qui le voit |
|---|---|---|
| Public | ce dépôt, `contenu/catalogue.json` | tout le monde |
| Prêt à publier (`pret`) | dépôt privé `cours-inspe-prive` | phrase de l'aperçu et phrase enseignant |
| Non public (`prive`) | dépôt privé `cours-inspe-prive` | phrase enseignant |

- La page « Statuts » (vue enseignant) prépare une commande à coller dans le projet Claude : `Changer les statuts :`, puis une ligne `- fichier.pdf : statut actuel → nouveau statut` par document. Avant de l'appliquer, vérifier que le statut actuel est toujours le bon.
- Le `rappel` d'un cours, dans le catalogue privé, s'affiche avant de rendre public un de ses documents. Ne pas le recopier ici.
- Entre `pret` et `prive` : changer `statut` dans le catalogue privé, puis relancer « Publier le site » dans Actions.
- Vers public : retirer le document du dépôt privé et pousser, puis ajouter ici le PDF et son entrée, sans `statut`. Un cours passe dans ce catalogue avec son premier document public, et `ressources-<cours>.md` avec lui. Une carte mentale emporte son `image`.
- Retirer du public : copier le PDF (et son `image`) au dépôt privé et pousser, puis ôter l'entrée ici. Supprimer aussi le PDF de `.gitbook/assets` ; il reste lisible dans l'historique de ce dépôt.

La construction s'arrête si un PDF manque, si un nom ne suit pas `NIVEAU-TYPE-Titre.pdf`, si un document est dans les deux catalogues, ou si un corrigé ou un document PROF est public sans `"publicationDemandee": true`.

## Chiffrement

GitHub chiffre les documents des deux derniers crans à la publication (AES-256-GCM, clés tirées au hasard à chaque fois, clé de chaque phrase dérivée par PBKDF2) et ne met en ligne que des fichiers `prive/<hasard>.bin`.

Trois secrets, à saisir dans Settings, Secrets and variables, Actions : `JETON_PRIVE` (jeton limité au dépôt privé, « Contents » en lecture), `PHRASE_ENSEIGNANT` et `PHRASE_ETUDIANTS` (l'aperçu), de 20 caractères au moins. Pour changer une phrase : modifier le secret, puis relancer « Publier le site ».

Le nombre et la taille des fichiers chiffrés restent visibles, pas leurs titres. Ne jamais écrire ici le titre d'un document protégé : ce dépôt et ses journaux sont publics.

## Travailler en local

    npm ci
    npm run dev
    npm run build
