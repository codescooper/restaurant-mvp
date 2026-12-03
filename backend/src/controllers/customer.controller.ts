import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import * as customerService from '../services/customer.service';

const customerFrom = (req: Express.Request) => {
  if (!req.customer) throw new AppError(401, 'CUSTOMER_003');
  return req.customer;
};

export const registerCustomerController = asyncHandler(async (req, res) => {
  sendSuccess(res, await customerService.registerCustomer(req.params.slug, req.body), 201);
});

export const loginCustomerController = asyncHandler(async (req, res) => {
  sendSuccess(res, await customerService.loginCustomer(req.params.slug, req.body.email, req.body.password));
});

export const getCustomerController = asyncHandler(async (req, res) => {
  sendSuccess(res, await customerService.getCustomer(customerFrom(req).id));
});

export const addCustomerAddressController = asyncHandler(async (req, res) => {
  sendSuccess(res, await customerService.addAddress(customerFrom(req).id, req.body), 201);
});

export const createPublicOrderController = asyncHandler(async (req, res) => {
  const order = await customerService.createDeliveryOrder(customerFrom(req), req.body);
  sendSuccess(res, order, 201);
});

export const listCustomerOrdersController = asyncHandler(async (req, res) => {
  const customer = customerFrom(req);
  sendSuccess(res, await customerService.listCustomerOrders(customer.id, customer.restaurantId));
});

export const getCustomerOrderController = asyncHandler(async (req, res) => {
  const customer = customerFrom(req);
  sendSuccess(res, await customerService.getCustomerOrder(customer.id, customer.restaurantId, Number(req.params.orderId)));
});

export const logoutCustomerController = asyncHandler(async (req, res) => {
  sendSuccess(res, await customerService.logoutCustomer(customerFrom(req).sessionId));
});

export const listOtherSessionsController = asyncHandler(async (req, res) => {
  const customer = customerFrom(req);
  sendSuccess(res, await customerService.countOtherSessions(customer.id, customer.sessionId));
});

export const revokeOtherSessionsController = asyncHandler(async (req, res) => {
  const customer = customerFrom(req);
  sendSuccess(res, await customerService.revokeOtherSessions(customer.id, customer.sessionId));
});

export const deleteCustomerAccountController = asyncHandler(async (req, res) => {
  const customer = customerFrom(req);
  sendSuccess(res, await customerService.deleteCustomerAccount(customer.id, customer.restaurantId, req.body.password));
});

// ─── Mot de passe oublié ─────────────────────────────────────────────────────

export const requestPasswordResetController = asyncHandler(async (req, res) => {
  sendSuccess(res, await customerService.requestPasswordReset(req.params.slug, req.body.identifier), 202);
});

export const resetPasswordController = asyncHandler(async (req, res) => {
  sendSuccess(res, await customerService.resetPassword(req.params.slug, req.body.token, req.body.password));
});

// Côté équipe (tenant) : demandes en attente, génération du lien, abandon.
const tenantId = (req: Express.Request) => {
  if (!req.restaurantId) throw new AppError(401, 'AUTH_003');
  return req.restaurantId;
};

export const listPasswordResetRequestsController = asyncHandler(async (req, res) => {
  sendSuccess(res, await customerService.listPasswordResetRequests(tenantId(req)));
});

export const issuePasswordResetLinkController = asyncHandler(async (req, res) => {
  sendSuccess(res, await customerService.issuePasswordResetLink(tenantId(req), Number(req.params.id)));
});

export const dismissPasswordResetRequestController = asyncHandler(async (req, res) => {
  sendSuccess(res, await customerService.dismissPasswordResetRequest(tenantId(req), Number(req.params.id)));
});
