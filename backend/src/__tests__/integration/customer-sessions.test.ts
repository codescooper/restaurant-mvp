import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app';
import { basePrisma } from '../../config/prisma';
import { resetAndSeedTwoRestaurants } from './helpers';

// Fichier séparé : le limiteur des routes publiques (15 écritures/min) est propre à chaque fichier.
const app = createApp();

beforeAll(async () => {
  await resetAndSeedTwoRestaurants();
  await request(app).post('/api/public/restaurants/resto-a/customers/register').send({
    displayName: 'Awa Client', email: 'awa2@example.test', phone: '0700000003', password: 'secret123',
  });
});
afterAll(async () => { await basePrisma.$disconnect(); });

describe('Appareils connectés du client', () => {
  const base = '/api/public/restaurants/resto-a/customers';

  it('déconnecte les autres appareils sans fermer la session en cours, puis se déconnecte', async () => {
    const reg = await request(app).post(`${base}/register`).send({
      displayName: 'Moussa Client', email: 'moussa@example.test', phone: '0700000002', password: 'secret123',
    });
    expect(reg.status).toBe(201);
    const phone = reg.body.data.token as string;
    const login = () => request(app).post(`${base}/login`).send({ email: 'moussa@example.test', password: 'secret123' });
    const laptop = (await login()).body.data.token as string;
    const tablet = (await login()).body.data.token as string;

    const others = await request(app).get(`${base}/sessions/others`).set('x-customer-token', phone);
    expect(others.status).toBe(200);
    expect(others.body.data).toEqual({ others: 2 });

    // Un autre client du même restaurant n'est pas touché.
    const awa = (await request(app).post(`${base}/login`).send({ email: 'awa2@example.test', password: 'secret123' })).body.data.token as string;

    const revoked = await request(app).delete(`${base}/sessions/others`).set('x-customer-token', phone);
    expect(revoked.status).toBe(200);
    expect(revoked.body.data).toEqual({ revoked: 2 });

    for (const token of [laptop, tablet]) {
      const res = await request(app).get(`${base}/me`).set('x-customer-token', token);
      expect(res.status).toBe(401);
    }
    expect((await request(app).get(`${base}/me`).set('x-customer-token', phone)).status).toBe(200);
    expect((await request(app).get(`${base}/me`).set('x-customer-token', awa)).status).toBe(200);
    expect((await request(app).get(`${base}/sessions/others`).set('x-customer-token', phone)).body.data).toEqual({ others: 0 });

    // Déconnexion : la session est supprimée côté serveur.
    const out = await request(app).post(`${base}/logout`).set('x-customer-token', phone);
    expect(out.status).toBe(200);
    expect((await request(app).get(`${base}/me`).set('x-customer-token', phone)).status).toBe(401);
  });

  it('exige une session client valide', async () => {
    const res = await request(app).delete(`${base}/sessions/others`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('CUSTOMER_003');
  });
});
