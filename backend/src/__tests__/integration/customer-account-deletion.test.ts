import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app';
import { basePrisma } from '../../config/prisma';
import { resetAndSeedTwoRestaurants } from './helpers';

// Fichier séparé : le limiteur des routes publiques (15 écritures/min) est propre à chaque fichier.
const app = createApp();
const base = '/api/public/restaurants/resto-a';
let dishId: number;

beforeAll(async () => {
  await resetAndSeedTwoRestaurants();
  const restoA = await basePrisma.restaurant.findUniqueOrThrow({ where: { slug: 'resto-a' } });
  dishId = (await basePrisma.dish.create({
    data: { name: 'Alloco', price: 1500, category: 'Plats', isActive: true, restaurantId: restoA.id },
  })).id;
});
afterAll(async () => { await basePrisma.$disconnect(); });

describe('Suppression du compte client', () => {
  it('refuse sans le bon mot de passe ou avec une commande en cours, puis supprime et anonymise', async () => {
    const reg = await request(app).post(`${base}/customers/register`).send({
      displayName: 'Fatou Client', email: 'fatou@example.test', phone: '0700000004', password: 'secret123',
      address: { address: 'Marcory Zone 4', city: 'Abidjan' },
    });
    expect(reg.status).toBe(201);
    const token = reg.body.data.token as string;
    const customerId = reg.body.data.customer.id as number;

    const order = await request(app).post(`${base}/orders`).set('x-customer-token', token)
      .send({ items: [{ dishId, quantity: 1 }], address: { address: 'Marcory Zone 4', city: 'Abidjan' } });
    expect(order.status).toBe(201);
    const orderId = order.body.data.id as number;

    const wrong = await request(app).delete(`${base}/customers/me`).set('x-customer-token', token).send({ password: 'mauvais' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.code).toBe('CUSTOMER_006');

    // Commande pas encore livrée : le restaurant a encore besoin des coordonnées.
    const busy = await request(app).delete(`${base}/customers/me`).set('x-customer-token', token).send({ password: 'secret123' });
    expect(busy.status).toBe(409);
    expect(busy.body.error.code).toBe('CUSTOMER_007');

    await basePrisma.order.update({ where: { id: orderId }, data: { status: 'livrée' } });
    const deleted = await request(app).delete(`${base}/customers/me`).set('x-customer-token', token).send({ password: 'secret123' });
    expect(deleted.status).toBe(200);
    expect(deleted.body.data).toEqual({ deleted: true });

    // Compte, adresses et sessions supprimés.
    expect(await basePrisma.customer.findUnique({ where: { id: customerId } })).toBeNull();
    expect(await basePrisma.customerAddress.count({ where: { customerId } })).toBe(0);
    expect(await basePrisma.customerSession.count({ where: { customerId } })).toBe(0);
    expect((await request(app).get(`${base}/customers/me`).set('x-customer-token', token)).status).toBe(401);

    // La commande reste (comptabilité du restaurant) mais sans données personnelles.
    const kept = await basePrisma.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(kept.finalTotal).toBeGreaterThan(0);
    expect(kept).toMatchObject({
      customerAccountId: null, customerName: 'Client supprimé', customerPhone: null,
      deliveryAddress: null, deliveryCity: null, deliveryInstructions: null,
    });

    // L'adresse e-mail est de nouveau libre.
    const again = await request(app).post(`${base}/customers/register`).send({
      displayName: 'Fatou Client', email: 'fatou@example.test', phone: '0700000004', password: 'secret456',
    });
    expect(again.status).toBe(201);
  });

  it('exige une session client valide', async () => {
    const res = await request(app).delete(`${base}/customers/me`).send({ password: 'secret123' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('CUSTOMER_003');
  });
});
