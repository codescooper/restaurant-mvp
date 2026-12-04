# Restoflow sur le kvm4

Production : **https://restoflow.awema.cloud** — un seul domaine : le site, l'API (`/api`),
le temps réel (`/socket.io`) et le sitemap (`/sitemap.xml`) passent par le conteneur `web` (nginx).

| Conteneur | Rôle |
|---|---|
| `restoflow-web` | nginx : fichiers du site + relais vers l'API. Seul exposé (Traefik/Coolify, HTTPS Let's Encrypt). |
| `restoflow-api` | API Express + Prisma. Applique les migrations au démarrage. |
| `restoflow-db` | PostgreSQL 17, données dans `/opt/restoflow/data/postgres`. |

GitHub sert uniquement à versionner : il n'y a plus de Railway ni de Vercel.

## Mettre en production

1. Fusionner sur `main` (CI verte).
2. Sur le serveur :

   ```bash
   sudo systemctl start restoflow-deploy.service
   journalctl -u restoflow-deploy.service -n 50 --no-pager
   ```

Le script `/usr/local/sbin/restoflow-update` (copie de `deploy/kvm4/restoflow-update`) :
récupère `main` → construit les images → **sauvegarde la base** (`/opt/restoflow/backups`, 14 dernières)
→ démarre (migrations) → vérifie `/api/health` via le site → sinon revient aux images précédentes.
Pour reconstruire le même commit : `sudo RESTOFLOW_FORCE=1 /usr/local/sbin/restoflow-update`.

Si le script ou le compose changent dans le dépôt, recopier le script :
`sudo install -m 750 /opt/restoflow/repository/deploy/kvm4/restoflow-update /usr/local/sbin/`.

## Fichiers privés (hors dépôt, `chmod 600`, root)

- `/opt/restoflow/db.env` : `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`.
- `/opt/restoflow/production.env` : `NODE_ENV=production`, `DATABASE_URL` (hôte `db`),
  `JWT_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGIN` et `APP_BASE_URL` = `https://restoflow.awema.cloud`,
  `TRUST_PROXY_HOPS=2` (Traefik + nginx). Facultatif : `ANTHROPIC_API_KEY` (budget assisté par IA).
- `/opt/restoflow/deploy.env` : images en service (écrit par le script).
- `/opt/restoflow/superadmin.txt` : identifiants du super-admin créé à l'installation.

## Installation initiale (faite le 04/12/2026)

```bash
sudo mkdir -p /opt/restoflow/{data/postgres,backups}
sudo git clone https://github.com/codescooper/restaurant-mvp.git /opt/restoflow/repository
# écrire db.env et production.env (secrets générés avec openssl rand -hex 32)
sudo install -m 750 /opt/restoflow/repository/deploy/kvm4/restoflow-update /usr/local/sbin/
sudo install -m 644 /opt/restoflow/repository/deploy/kvm4/restoflow-deploy.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl start restoflow-deploy.service
# super-admin (idempotent) :
sudo docker compose -p restoflow -f /opt/restoflow/repository/deploy/kvm4/compose.yaml \
  --env-file /opt/restoflow/deploy.env run --rm -e SUPERADMIN_EMAIL=... -e SUPERADMIN_PASSWORD=... \
  api ./node_modules/.bin/tsx prisma/create-superadmin.ts
```

DNS : enregistrement `A restoflow.awema.cloud → 187.124.167.106`.

## Restaurer une sauvegarde

```bash
gunzip -c /opt/restoflow/backups/<fichier>.sql.gz | \
  sudo docker exec -i restoflow-db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```
(à faire sur une base vidée, API arrêtée : `docker stop restoflow-api`).
