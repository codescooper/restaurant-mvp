# STATUS - Restoflow

Dernière mise à jour : 4 décembre 2026.

## Production

- **Auto-hébergée sur le VPS kvm4** depuis le 04/12/2026 : https://restoflow.awema.cloud (site, API `/api`, temps réel, sitemap sur le même domaine). Procédure : `deploy/kvm4/README.md`.
- Railway et Vercel abandonnés (l'API Railway était hors ligne depuis le 27/11) ; GitHub sert uniquement à versionner.
- En service : `main` @ `1d950bc` (PR #1 : essai 30 jours, SEO/sitemap, ESLint/PWA, comptes clients ; PR #2 : déploiement kvm4).
- Base **neuve** (décision du 04/12) : les données de l'ancienne base Railway ne sont pas reprises. Super-admin `admin@restoflow.awema.cloud`, mot de passe dans `/opt/restoflow/superadmin.txt` (root).
- Mise en production : fusionner sur `main`, puis `sudo systemctl start restoflow-deploy.service` sur le kvm4 (sauvegarde de la base avant chaque déploiement, `/opt/restoflow/backups`).

## Décisions

- 03/12 : 30 jours d'essai pour les restaurants existants (sans objet depuis la base neuve : chaque restaurant créé démarre son propre essai).
- 03/12 : mot de passe client oublié relayé par le restaurant (lien WhatsApp), jamais par e-mail ni SMS.
- 04/12 : kvm4, base neuve, déploiement manuel, retrait de Railway/Vercel.

## Prochaine action unique

Créer l'enregistrement DNS `A restoflow.awema.cloud → 187.124.167.106`, puis recréer le restaurant du client (La table d'or) depuis la console super-admin.
