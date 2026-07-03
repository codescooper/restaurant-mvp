-- État de table manuel : une table peut être marquée occupée à la main (clients installés
-- sans commande). La libération manuelle est gérée côté service (garde : rien de non encaissé).

ALTER TABLE "tables" ADD COLUMN "manually_occupied" BOOLEAN NOT NULL DEFAULT false;
