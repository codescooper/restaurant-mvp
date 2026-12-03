# Restoflow - Commande publique et livraison

Transmission datée du 13 novembre 2026 pour le clone :

`C:\Users\BEJ technologie\Documents\AwemA\La table d'or\restoflow\restaurant-mvp`

## Lire dans cet ordre

1. [Architecture et décisions](01-ARCHITECTURE-ET-DECISIONS.md)
2. [Reprise et vérification sans IA](02-REPRISE-SANS-IA.md)
3. [Preuves, incidents et limites](03-PREUVES-INCIDENTS-LIMITES.md)

## Situation vérifiée

- Dépôt Git sur `main`, propre, en avance d'un commit sur `origin/main`.
- Commit local préparé : `ce2a7b5 feat: ajouter les commandes publiques avec livraison`.
- Le commit n'est pas poussé au moment de cette capitalisation.
- La production historique est répartie entre Vercel (frontend), Railway (API) et PostgreSQL Railway ; ce clone n'est pas un déploiement VPS.
- La fonctionnalité ajoute des comptes clients séparés des employés, des adresses réutilisables, des commandes publiques de livraison et leur suivi.

## Demandes couvertes

- permettre au client de commander depuis la page publique du restaurant ;
- collecter son identité, téléphone, email et adresse ;
- créer un compte pour les commandes récurrentes ;
- suivre la commande jusqu'à la livraison ;
- permettre à l'équipe de démarrer et terminer la livraison ;
- rendre les nombreuses variantes de plats défilables.

## Décision importante

Les comptes publics utilisent les modèles `Customer`, `CustomerAddress` et `CustomerSession`. Ils ne réutilisent pas `User` et `Membership`, réservés aux employés. Cette séparation évite qu'un client puisse recevoir accidentellement un rôle interne.

Le paiement retenu dans cette livraison est le paiement à la livraison. Aucun prestataire Mobile Money ou paiement en ligne n'a été intégré.

## Prochaine action unique

Pousser `ce2a7b5` vers `origin/main`, puis surveiller la CI, l'application de la migration Railway et le déploiement Vercel avant toute recette client.

## Statut des preuves

- **Code lu le 13 novembre 2026** : historique Git, migration, scripts npm et fichiers du commit.
- **Tests exécutés dans la session le 19 octobre 2026** : 91 tests backend unitaires, 110 tests d'intégration et 53 tests frontend, tous réussis.
- **Vérifié le 13 novembre 2026** : dépôt propre et commit toujours local, `main` en avance d'un commit.
- **Non exécuté le 13 novembre 2026** : tests, push, CI distante, migration de production et recette navigateur complète.
- **Limite connue** : le build PWA local échoue depuis le chemin Windows contenant l'apostrophe de `La table d'or`; TypeScript et tests passent, et ce défaut de chemin n'est pas représentatif du build Linux/Vercel.

