# Preuves, incidents et limites

## Preuves techniques

| Élément | Statut | Preuve |
| --- | --- | --- |
| Commit fonctionnel | Vérifié le 13/11/2026 | `ce2a7b5`, 19 fichiers, 853 insertions et 684 suppressions |
| État Git | Vérifié le 13/11/2026 | `main` propre, en avance d'un commit |
| Migration neuve | Exécutée le 19/10/2026 | 32 migrations appliquées sur PostgreSQL jetable |
| Backend unitaire | Exécuté le 19/10/2026 | 91 tests réussis |
| Backend intégration | Exécuté le 19/10/2026 | 110 tests réussis dans 15 fichiers |
| Frontend | Exécuté le 19/10/2026 | 53 tests réussis dans 8 fichiers |
| TypeScript | Exécuté le 19/10/2026 | backend et frontend sans erreur |
| Build backend | Exécuté le 19/10/2026 | `tsc` réussi |
| Build frontend local complet | Non prouvé | blocage Workbox lié au chemin Windows avec apostrophe |
| Production après fonctionnalité | Non exécuté | commit non poussé |

## Essais ratés et causes

### PostgreSQL de test sur le port 5433

Le premier conteneur Docker a été publié sur `5433`, mais une instance PostgreSQL Windows écoutait déjà ce port. Prisma atteignait la mauvaise instance et rejetait les identifiants. Le conteneur a été recréé sur `55433`, les migrations et tests ont alors réussi, puis le conteneur temporaire a été supprimé.

Apprentissage : vérifier `Get-NetTCPConnection` avant de choisir un port de test et utiliser une base jetable explicitement isolée.

### Build PWA depuis le dossier du projet

Workbox a interprété l'apostrophe du chemin `La table d'or` comme une erreur de syntaxe lors de la génération du service worker. Une tentative avec un lecteur `subst` a encore résolu certains chemins vers le chemin physique et Rollup a refusé un nom d'asset absolu.

Apprentissage : confirmer le build sous Linux/Vercel ou déplacer temporairement une copie de travail vers un chemin simple ; ne pas modifier le produit pour masquer un défaut propre au chemin local.

### Prévisualisation locale contre l'API de production

La page locale a affiché `Network Error` car le CORS de production autorise le domaine Vercel, pas `localhost:5174`. Ce résultat ne prouve pas une panne de production.

## Risques avant production

- La migration ajoute des tables et colonnes : surveiller son application Railway.
- Le paiement est à la livraison uniquement ; le texte UI ne doit pas laisser croire à un paiement en ligne.
- Aucune procédure de réinitialisation de mot de passe client n'est incluse.
- Les sessions client durent trente jours et il n'existe pas encore de révocation distante déclenchée par un bouton de déconnexion.
- Le polling client est de dix secondes ; aucun WebSocket public n'a été ajouté.
- La recette visuelle mobile complète sur données locales n'est pas prouvée à cause du CORS et de l'absence d'un backend local actif lors de la prévisualisation.

## Inconnues

- frais de livraison, zones desservies et horaires ;
- attribution d'un livreur précis ;
- paiement Mobile Money et prestataire à utiliser ;
- politique commerciale de conservation des données clients ;
- mécanisme attendu de récupération de mot de passe.

