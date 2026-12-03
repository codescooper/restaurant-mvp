# Reprise et vérification sans IA

## 1. Retrouver l'état exact

```powershell
cd "C:\Users\BEJ technologie\Documents\AwemA\La table d'or\restoflow\restaurant-mvp"
git status --short --branch
git log -2 --oneline
```

Résultat attendu avant push : `main...origin/main [ahead 1]` et `ce2a7b5` en tête.

## 2. Installer les dépendances

```powershell
cd backend
npm ci
npx prisma generate
cd ..\frontend
npm ci
```

Ne jamais copier un `.env` dans Git. Utiliser les fichiers `.env.example` comme liste de variables, puis fournir localement des valeurs propres à l'environnement.

## 3. Vérifier le backend

```powershell
cd backend
npm run type-check
npm run build
npm test
```

Pour les tests d'intégration, utiliser une base PostgreSQL jetable. La configuration de référence attend une base dédiée via `backend/.env.test` :

```powershell
npm run test:integration:setup
npm run test:integration
```

Résultats observés dans la session du 19 octobre 2026 : `91/91` tests unitaires et `110/110` tests d'intégration.

## 4. Vérifier le frontend

```powershell
cd frontend
npm run type-check
npm test
```

Résultat observé : `53/53` tests.

Sur cette machine, `npm run build` peut échouer dans Workbox lorsque le chemin absolu contient l'apostrophe de `La table d'or`. Le diagnostic est un chemin Windows mal analysé, pas une erreur TypeScript. Le build doit être confirmé par Vercel ou depuis un chemin sans apostrophe avant validation finale.

## 5. Pousser et surveiller

```powershell
git push origin main
gh run list --repo codescooper/restaurant-mvp --branch main --limit 5
```

Le backend Railway exécute `npx prisma migrate deploy && npm start`. La migration doit donc apparaître comme appliquée avant que l'API ne soit considérée prête.

Contrôles après déploiement :

```powershell
Invoke-WebRequest -UseBasicParsing "https://restaurant-mvp-production-6228.up.railway.app/api/health"
Invoke-WebRequest -UseBasicParsing "https://restaurant-mvp-tau.vercel.app"
```

Attendre HTTP 200 sur les deux services.

## 6. Recette manuelle minimale

1. ouvrir `/r/<slug-du-restaurant>` ;
2. créer un compte client de test sans utiliser une adresse réelle ;
3. sélectionner un plat avec variante ;
4. créer une livraison ;
5. vérifier la réception en Cuisine ;
6. avancer vers `prête` ;
7. dans Service, démarrer la livraison puis la marquer livrée ;
8. vérifier que la page client suit chaque changement ;
9. vérifier qu'un jeton du restaurant A ne lit aucune commande du restaurant B.

Ne pas utiliser les données d'une cliente réelle pour cette recette.

