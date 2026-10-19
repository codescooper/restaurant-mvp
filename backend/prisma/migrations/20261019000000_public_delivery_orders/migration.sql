CREATE TABLE "customers" (
    "id" SERIAL NOT NULL,
    "restaurant_id" INTEGER NOT NULL,
    "email" VARCHAR(190) NOT NULL,
    "phone" VARCHAR(30) NOT NULL,
    "display_name" VARCHAR(100) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_login" TIMESTAMP(3),
    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "customer_addresses" (
    "id" SERIAL NOT NULL,
    "customer_id" INTEGER NOT NULL,
    "label" VARCHAR(50) NOT NULL DEFAULT 'Livraison',
    "address" VARCHAR(300) NOT NULL,
    "city" VARCHAR(100),
    "instructions" VARCHAR(500),
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "customer_addresses_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "customer_sessions" (
    "id" SERIAL NOT NULL,
    "customer_id" INTEGER NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "customer_sessions_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "orders"
  ADD COLUMN "customer_account_id" INTEGER,
  ADD COLUMN "delivery_address" VARCHAR(300),
  ADD COLUMN "delivery_city" VARCHAR(100),
  ADD COLUMN "delivery_instructions" VARCHAR(500),
  ADD COLUMN "delivery_started_at" TIMESTAMP(3),
  ADD COLUMN "delivered_at" TIMESTAMP(3);

CREATE UNIQUE INDEX "customers_restaurant_id_email_key" ON "customers"("restaurant_id", "email");
CREATE INDEX "idx_customers_restaurant_phone" ON "customers"("restaurant_id", "phone");
CREATE INDEX "idx_customer_addresses_customer" ON "customer_addresses"("customer_id");
CREATE UNIQUE INDEX "customer_sessions_token_hash_key" ON "customer_sessions"("token_hash");
CREATE INDEX "idx_customer_sessions_customer" ON "customer_sessions"("customer_id");
CREATE INDEX "idx_customer_sessions_expiry" ON "customer_sessions"("expires_at");
CREATE INDEX "idx_orders_customer_account" ON "orders"("customer_account_id");

ALTER TABLE "customers" ADD CONSTRAINT "customers_restaurant_id_fkey"
  FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "customer_addresses" ADD CONSTRAINT "customer_addresses_customer_id_fkey"
  FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "customer_sessions" ADD CONSTRAINT "customer_sessions_customer_id_fkey"
  FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_account_id_fkey"
  FOREIGN KEY ("customer_account_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
