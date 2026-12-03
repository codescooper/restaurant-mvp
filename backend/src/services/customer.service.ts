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
