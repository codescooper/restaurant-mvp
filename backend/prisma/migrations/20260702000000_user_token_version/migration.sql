-- Révocation de session : version de token portée par les access/refresh tokens.
-- Incrémentée à la déconnexion (route /auth/logout) et sur désactivation/reset de compte ;
-- un mismatch entre la version du token et celle de l'utilisateur invalide le token.
-- Colonne NOT NULL avec défaut 0 : migration non destructive, sûre en production.

ALTER TABLE "users" ADD COLUMN "token_version" INTEGER NOT NULL DEFAULT 0;
