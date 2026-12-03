# Architecture et décisions

## Parcours client

La page publique reste accessible sous `/r/:slug`. Elle charge le menu public, permet de choisir un plat et une variante, puis ouvre un tunnel de commande :

1. création de compte ou connexion ;
2. choix d'une adresse enregistrée ou saisie d'une nouvelle adresse ;
3. confirmation de la commande ;
4. consultation de `Mes commandes` ;
5. actualisation automatique toutes les dix secondes.

Le cycle d'une livraison est :

`commandée -> en_cours -> prête -> en_livraison -> livrée`

Les commandes sur place conservent le cycle historique allant vers `servie`.

## Données ajoutées

La migration `backend/prisma/migrations/20261019000000_public_delivery_orders/migration.sql` crée :

- `customers` : identité, contact, hash du mot de passe et rattachement au restaurant ;
- `customer_addresses` : adresses réutilisables ;
- `customer_sessions` : sessions dont seul le hash du jeton est stocké ;
- six colonnes de livraison sur `orders`, dont l'adresse et les horodatages de départ/livraison.

L'unicité de l'email est définie par restaurant. Un même email peut donc commander auprès de plusieurs restaurants sans partager automatiquement son compte entre tenants.

## Isolation et sécurité

- Le jeton client est transmis dans `x-customer-token` et haché en SHA-256 en base.
- Le middleware vérifie la date d'expiration, l'activité du compte, l'état actif du restaurant et la correspondance du slug.
- Les lectures de commandes filtrent simultanément `customerAccountId` et `restaurantId`.
- Les mots de passe utilisent bcrypt.
- Les écritures publiques ont un rate-limit dédié.
- Le client Axios public est séparé du client Axios du personnel afin d'éviter le mélange des jetons et la redirection vers le login employé.

## Réutilisation du moteur métier

Une commande publique appelle le service `createOrder` existant dans un contexte tenant créé par `runWithTenant`. Le calcul des prix, la validation des variantes, le contrôle du stock, le décrément atomique, la numérotation et les notifications cuisine restent donc centralisés.

Le serveur ne fait jamais confiance au prix envoyé par le navigateur : les prix fixes et variantes sont relus en base ; un prix libre est contrôlé contre ses bornes.

## Interface interne

`frontend/src/pages/ServicePage.tsx` affiche les commandes `prête` et `en_livraison`. Pour une livraison, l'équipe voit le client, le téléphone, l'adresse et les instructions, puis utilise :

- `Démarrer la livraison` ;
- `Marquer livrée`.

Les événements WebSocket actualisent également les autres écrans Service ouverts.

## Fichiers pivots

- `backend/src/services/customer.service.ts`
- `backend/src/middlewares/customer-auth.ts`
- `backend/src/routes/public.routes.ts`
- `backend/src/services/order.service.ts`
- `frontend/src/pages/PublicRestaurantPage.tsx`
- `frontend/src/pages/ServicePage.tsx`
- `frontend/src/services/endpoints.ts`

