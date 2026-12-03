-- Réinitialisation du mot de passe client relayée par le restaurant.
ALTER TABLE "customers"
  ADD COLUMN "password_reset_requested_at" TIMESTAMP(3),
  ADD COLUMN "password_reset_token_hash" VARCHAR(64),
  ADD COLUMN "password_reset_expires_at" TIMESTAMP(3),
  ADD COLUMN "password_reset_link_sent_at" TIMESTAMP(3);

CREATE UNIQUE INDEX "customers_password_reset_token_hash_key" ON "customers"("password_reset_token_hash");
