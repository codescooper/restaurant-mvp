-- Accès en lecture seule par membre : consultation autorisée, écritures refusées côté serveur.
ALTER TABLE "memberships" ADD COLUMN "read_only" BOOLEAN NOT NULL DEFAULT false;
