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
