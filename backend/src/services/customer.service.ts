import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import { basePrisma } from '../config/prisma';
import { runWithTenant } from '../config/tenant-context';
import { hashCustomerToken } from '../middlewares/customer-auth';
import { AppError } from '../utils/errors';
import { createOrder, OrderItemInput } from './order.service';
import { hasRestaurantAccess } from '../utils/restaurant-access';

type AddressInput = { label?: string; address: string; city?: string; instructions?: string };

async function activeRestaurant(slug: string) {
  const restaurant = await basePrisma.restaurant.findUnique({ where: { slug } });
  if (!restaurant || restaurant.status !== 'active' || !hasRestaurantAccess(restaurant)) {
    throw new AppError(404, 'PUBLIC_001');
  }
  return restaurant;
}

async function createSession(customerId: number) {
  const token = randomBytes(32).toString('hex');
  await basePrisma.customerSession.create({
    data: {
      customerId,
      tokenHash: hashCustomerToken(token),
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });
  return token;
}

const publicCustomer = (customer: {
  id: number; displayName: string; email: string; phone: string;
  addresses: { id: number; label: string; address: string; city: string | null; instructions: string | null; isDefault: boolean }[];
}) => ({
  id: customer.id,
  displayName: customer.displayName,
  email: customer.email,
  phone: customer.phone,
  addresses: customer.addresses,
});

export async function registerCustomer(slug: string, input: {
  displayName: string; email: string; phone: string; password: string; address?: AddressInput;
}) {
  const restaurant = await activeRestaurant(slug);
  const email = input.email.trim().toLowerCase();
  const existing = await basePrisma.customer.findUnique({
    where: { restaurantId_email: { restaurantId: restaurant.id, email } },
  });
  if (existing) throw new AppError(409, 'CUSTOMER_002');

  const customer = await basePrisma.customer.create({
    data: {
      restaurantId: restaurant.id,
      displayName: input.displayName.trim(),
      email,
      phone: input.phone.trim(),
      passwordHash: await bcrypt.hash(input.password, 10),
      addresses: input.address ? { create: { ...input.address, label: input.address.label ?? 'Livraison', isDefault: true } } : undefined,
    },
    include: { addresses: true },
  });
  return { token: await createSession(customer.id), customer: publicCustomer(customer) };
}

export async function loginCustomer(slug: string, emailInput: string, password: string) {
  const restaurant = await activeRestaurant(slug);
  const customer = await basePrisma.customer.findUnique({
    where: { restaurantId_email: { restaurantId: restaurant.id, email: emailInput.trim().toLowerCase() } },
    include: { addresses: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] } },
  });
  if (!customer?.isActive || !(await bcrypt.compare(password, customer.passwordHash))) {
    throw new AppError(401, 'AUTH_001');
  }
  await basePrisma.customer.update({ where: { id: customer.id }, data: { lastLogin: new Date() } });
  return { token: await createSession(customer.id), customer: publicCustomer(customer) };
}

export async function getCustomer(customerId: number) {
  const customer = await basePrisma.customer.findUnique({
    where: { id: customerId },
    include: { addresses: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] } },
  });
  if (!customer) throw new AppError(404, 'CUSTOMER_001');
  return publicCustomer(customer);
}

export async function addAddress(customerId: number, input: AddressInput) {
  const count = await basePrisma.customerAddress.count({ where: { customerId } });
  return basePrisma.customerAddress.create({
    data: { customerId, ...input, label: input.label ?? 'Livraison', isDefault: count === 0 },
  });
}

export async function createDeliveryOrder(customer: NonNullable<Express.Request['customer']>, input: {
  items: OrderItemInput[]; addressId?: number; address?: AddressInput; saveAddress?: boolean; couponCode?: string; notes?: string;
}) {
  // Une session client (30 jours) peut survivre à l'expiration de l'abonnement :
  // on revérifie l'accès du restaurant avant d'accepter une nouvelle commande.
  const restaurant = await basePrisma.restaurant.findUnique({ where: { id: customer.restaurantId } });
  if (!restaurant || restaurant.status !== 'active' || !hasRestaurantAccess(restaurant)) {
    throw new AppError(404, 'PUBLIC_001');
  }

  let address: AddressInput;
  if (input.addressId) {
    const saved = await basePrisma.customerAddress.findFirst({ where: { id: input.addressId, customerId: customer.id } });
    if (!saved) throw new AppError(400, 'VALIDATION_001', 'Adresse enregistrée introuvable');
    address = { label: saved.label, address: saved.address, city: saved.city ?? undefined, instructions: saved.instructions ?? undefined };
  } else if (input.address) {
    address = input.address;
    if (input.saveAddress) await addAddress(customer.id, input.address);
  } else {
    throw new AppError(400, 'VALIDATION_001', 'Adresse de livraison requise');
  }

  return runWithTenant(customer.restaurantId, () => createOrder({
    items: input.items,
    couponCode: input.couponCode,
    channel: 'livraison',
    deliveryPlatform: 'autre',
    customerName: customer.displayName,
    customerPhone: customer.phone,
    customerAccountId: customer.id,
    deliveryAddress: address.address,
    deliveryCity: address.city,
    deliveryInstructions: [address.instructions, input.notes].filter(Boolean).join(' - ') || undefined,
    clientId: `web-${randomBytes(16).toString('hex')}`,
  }));
}

const orderSelect = {
  id: true, orderNumber: true, status: true, total: true, finalTotal: true, isPaid: true,
  createdAt: true, preparedAt: true, readyAt: true, deliveryStartedAt: true, deliveredAt: true,
  deliveryAddress: true, deliveryCity: true, deliveryInstructions: true,
  items: { select: { id: true, dishName: true, variantName: true, quantity: true, subtotal: true, notes: true } },
} as const;

export async function listCustomerOrders(customerId: number, restaurantId: number) {
  return basePrisma.order.findMany({
    where: { customerAccountId: customerId, restaurantId },
    select: orderSelect,
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
}

export async function getCustomerOrder(customerId: number, restaurantId: number, orderId: number) {
  const order = await basePrisma.order.findFirst({
    where: { id: orderId, customerAccountId: customerId, restaurantId },
    select: orderSelect,
  });
  if (!order) throw new AppError(404, 'ORDER_001');
  return order;
}

// ─── Sessions (appareils connectés) ──────────────────────────────────────────

/** Déconnexion de cet appareil : la session est supprimée côté serveur, pas seulement oubliée. */
export async function logoutCustomer(sessionId: number) {
  await basePrisma.customerSession.deleteMany({ where: { id: sessionId } });
  return { loggedOut: true };
}

/** Déconnecte tous les autres appareils du client ; la session en cours reste ouverte. */
export async function revokeOtherSessions(customerId: number, currentSessionId: number) {
  const { count } = await basePrisma.customerSession.deleteMany({
    where: { customerId, id: { not: currentSessionId } },
  });
  return { revoked: count };
}

/** Nombre d'autres appareils encore connectés (sessions non expirées). */
export async function countOtherSessions(customerId: number, currentSessionId: number) {
  const others = await basePrisma.customerSession.count({
    where: { customerId, id: { not: currentSessionId }, expiresAt: { gt: new Date() } },
  });
  return { others };
}

// ─── Suppression du compte ───────────────────────────────────────────────────

const FINISHED_ORDER_STATUSES = ['livrée', 'servie', 'annulée'];

/**
 * Supprime le compte du client (adresses et sessions partent en cascade).
 * Les commandes restent pour la comptabilité du restaurant, mais sans données
 * personnelles : nom remplacé, téléphone et adresse de livraison effacés.
 */
export async function deleteCustomerAccount(customerId: number, restaurantId: number, password: string) {
  const customer = await basePrisma.customer.findFirst({ where: { id: customerId, restaurantId } });
  if (!customer) throw new AppError(404, 'CUSTOMER_001');
  if (!(await bcrypt.compare(password, customer.passwordHash))) throw new AppError(400, 'CUSTOMER_006');

  // Le restaurant a besoin du téléphone et de l'adresse pour livrer une commande en cours.
  const inProgress = await basePrisma.order.count({
    where: { customerAccountId: customerId, restaurantId, status: { notIn: FINISHED_ORDER_STATUSES } },
  });
  if (inProgress > 0) throw new AppError(409, 'CUSTOMER_007');

  await basePrisma.$transaction([
    basePrisma.order.updateMany({
      where: { customerAccountId: customerId, restaurantId },
      data: {
        customerName: 'Client supprimé', customerPhone: null,
        deliveryAddress: null, deliveryCity: null, deliveryInstructions: null,
        customerAccountId: null,
      },
    }),
    basePrisma.customer.delete({ where: { id: customerId } }),
  ]);
  return { deleted: true };
}

// ─── Réinitialisation du mot de passe (relayée par le restaurant) ────────────
// Pas d'e-mail ni de SMS : le client demande, l'équipe voit la demande et envoie
// un lien à usage unique sur le WhatsApp du numéro enregistré dans le compte.

const RESET_LINK_TTL_MS = 24 * 60 * 60 * 1000;

/** Toujours la même réponse, que le compte existe ou non (pas d'énumération de comptes). */
export async function requestPasswordReset(slug: string, identifier: string) {
  const restaurant = await activeRestaurant(slug);
  const value = identifier.trim();
  const byEmail = value.includes('@');
  const digits = value.replace(/\D/g, '');
  const candidates = byEmail
    ? await basePrisma.customer.findMany({
      where: { restaurantId: restaurant.id, email: value.toLowerCase(), isActive: true },
      select: { id: true },
    })
    : digits.length >= 6
      ? (await basePrisma.customer.findMany({
        where: { restaurantId: restaurant.id, isActive: true },
        select: { id: true, phone: true },
      })).filter((c) => samePhone(c.phone, digits))
      : [];
  // Un numéro partagé par plusieurs comptes : on ne devine pas, l'équipe tranchera par e-mail.
  if (candidates.length === 1) {
    await basePrisma.customer.update({
      where: { id: candidates[0].id },
      data: { passwordResetRequestedAt: new Date() },
    });
  }
  return { requested: true };
}

/** Compare deux numéros en ignorant espaces, « + » et indicatif ivoirien (225). */
function samePhone(stored: string, digits: string) {
  const norm = (d: string) => d.replace(/\D/g, '').replace(/^00/, '').replace(/^225(?=\d{10}$)/, '');
  return norm(stored) === norm(digits);
}

export async function listPasswordResetRequests(restaurantId: number) {
  return basePrisma.customer.findMany({
    where: { restaurantId, passwordResetRequestedAt: { not: null } },
    orderBy: { passwordResetRequestedAt: 'asc' },
    select: {
      id: true, displayName: true, email: true, phone: true,
      passwordResetRequestedAt: true, passwordResetLinkSentAt: true, passwordResetExpiresAt: true,
    },
  });
}

/** Génère (ou régénère) le lien : l'ancien lien éventuel devient invalide. Le jeton n'est renvoyé qu'ici. */
export async function issuePasswordResetLink(restaurantId: number, customerId: number) {
  const customer = await basePrisma.customer.findFirst({
    where: { id: customerId, restaurantId, passwordResetRequestedAt: { not: null } },
    include: { restaurant: { select: { slug: true } } },
  });
  if (!customer) throw new AppError(404, 'CUSTOMER_005');
  const token = randomBytes(32).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + RESET_LINK_TTL_MS);
  await basePrisma.customer.update({
    where: { id: customer.id },
    data: { passwordResetTokenHash: hashCustomerToken(token), passwordResetExpiresAt: expiresAt, passwordResetLinkSentAt: now },
  });
  return {
    token,
    expiresAt,
    slug: customer.restaurant.slug,
    customer: { id: customer.id, displayName: customer.displayName, phone: customer.phone },
  };
}

export async function dismissPasswordResetRequest(restaurantId: number, customerId: number) {
  const { count } = await basePrisma.customer.updateMany({
    where: { id: customerId, restaurantId },
    data: clearReset,
  });
  if (!count) throw new AppError(404, 'CUSTOMER_001');
  return { dismissed: true };
}

const clearReset = {
  passwordResetRequestedAt: null,
  passwordResetTokenHash: null,
  passwordResetExpiresAt: null,
  passwordResetLinkSentAt: null,
};

/** Applique le nouveau mot de passe, révoque toutes les sessions et ouvre une session neuve. */
export async function resetPassword(slug: string, token: string, password: string) {
  const restaurant = await activeRestaurant(slug);
  const customer = await basePrisma.customer.findUnique({
    where: { passwordResetTokenHash: hashCustomerToken(token) },
    include: { addresses: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] } },
  });
  if (
    !customer
    || customer.restaurantId !== restaurant.id
    || !customer.isActive
    || !customer.passwordResetExpiresAt
    || customer.passwordResetExpiresAt <= new Date()
  ) {
    throw new AppError(400, 'CUSTOMER_004');
  }
  const passwordHash = await bcrypt.hash(password, 10);
  await basePrisma.$transaction([
    basePrisma.customer.update({ where: { id: customer.id }, data: { passwordHash, ...clearReset, lastLogin: new Date() } }),
    basePrisma.customerSession.deleteMany({ where: { customerId: customer.id } }),
  ]);
  return { token: await createSession(customer.id), customer: publicCustomer(customer) };
}
