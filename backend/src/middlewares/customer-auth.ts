import { createHash } from 'node:crypto';
import { RequestHandler } from 'express';
import { basePrisma } from '../config/prisma';
import { AppError } from '../utils/errors';
import { asyncHandler } from '../utils/asyncHandler';

export const hashCustomerToken = (token: string) => createHash('sha256').update(token).digest('hex');

export const authenticateCustomer: RequestHandler = asyncHandler(async (req, _res, next) => {
  const token = req.header('x-customer-token');
  if (!token) throw new AppError(401, 'CUSTOMER_003');

  const session = await basePrisma.customerSession.findUnique({
    where: { tokenHash: hashCustomerToken(token) },
    include: { customer: { include: { restaurant: true } } },
  });
  const customer = session?.customer;
  if (!session || session.expiresAt <= new Date() || !customer?.isActive || customer.restaurant.status !== 'active') {
    throw new AppError(401, 'CUSTOMER_003');
  }
  if (customer.restaurant.slug !== req.params.slug) throw new AppError(401, 'CUSTOMER_003');

  req.customer = {
    id: customer.id,
    restaurantId: customer.restaurantId,
    email: customer.email,
    displayName: customer.displayName,
    phone: customer.phone,
    sessionId: session.id,
  };
  next();
});
