# STATUS - Restoflow

Dernière mise à jour : 3 décembre 2026.

## État

- Branche de travail : `feat/essai-abonnement` (part de `main` local, qui contient `ce2a7b5`).
- `ce2a7b5 feat: ajouter les commandes publiques avec livraison` : toujours absent de `origin/main`, sauvegardé sur `sauvegarde/ce2a7b5-commandes-publiques`.
- Essai gratuit 30 jours + abonnement 10 000 FCFA/mois + SEO (travail du 14/11) : relu le 03/12, deux trous corrigés, commité sur `feat/essai-abonnement`.
- Vérifié le 03/12 en local (base PGlite) : types OK, 95 tests unitaires backend, 53 frontend, 113 tests d'intégration, parcours navigateur (connexion, caisse, page d'expiration).
- Limites connues : build PWA local cassé par l'apostrophe du chemin `La table d'or` ; ESLint jamais installé.

## Point de décision avant production

La migration `20261114000000_restaurant_trial_subscription` donne **30 jours d'essai à partir du déploiement à tous les restaurants existants**, y compris le client réel. Sans renouvellement par le super-admin, leur accès sera bloqué à J+30. À trancher avant tout déploiement.

## Prochaine action unique

Relire et valider la pull request `feat/essai-abonnement` → `main`, trancher le point ci-dessus, puis seulement fusionner et surveiller CI, migration Railway et Vercel.
