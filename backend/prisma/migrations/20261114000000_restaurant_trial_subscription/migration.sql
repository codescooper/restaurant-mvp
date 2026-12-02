ALTER TABLE "restaurants"
  ADD COLUMN "trial_ends_at" TIMESTAMP(3),
  ADD COLUMN "subscription_ends_at" TIMESTAMP(3);

-- Les restaurants déjà présents bénéficient eux aussi de 30 jours à partir du déploiement.
UPDATE "restaurants"
SET "trial_ends_at" = NOW() + INTERVAL '30 days'
WHERE "trial_ends_at" IS NULL
  AND "status" IN ('active', 'pending');
