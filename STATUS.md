# STATUS - Restoflow

Dernière mise à jour : 3 décembre 2026.

## État

- Branche de travail : `feat/essai-abonnement` (part de `main` local, qui contient `ce2a7b5`).
- `ce2a7b5 feat: ajouter les commandes publiques avec livraison` : toujours absent de `origin/main`, sauvegardé sur `sauvegarde/ce2a7b5-commandes-publiques`.
- Essai gratuit 30 jours + abonnement 10 000 FCFA/mois + SEO (travail du 14/11) : relu le 03/12, deux trous corrigés, commité sur `feat/essai-abonnement`.
- Vérifié le 03/12 en local (base PGlite) : types OK, 95 tests unitaires backend, 53 frontend, 113 tests d'intégration, parcours navigateur (connexion, caisse, page d'expiration).
- Limites connues : build PWA local cassé par l'apostrophe du chemin `La table d'or` ; ESLint jamais installé.

## Décision du 03/12/2026

La migration `20261114000000_restaurant_trial_subscription` donne **30 jours d'essai à partir du déploiement à tous les restaurants existants**, client réel compris : **choix confirmé par l'utilisateur**. Conséquence : penser à renouveler l'accès du client réel depuis la console super-admin avant J+30, sinon son accès sera bloqué (données conservées).

## Prochaine action unique

Relire et valider la pull request `feat/essai-abonnement` → `main`, puis seulement fusionner et surveiller CI, migration Railway et Vercel.
