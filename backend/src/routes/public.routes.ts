import { Router } from 'express';
import { validate } from '../middlewares/validate';
import {
  acceptInvitationSchema,
  publicArticleQuerySchema,
  customerRegisterSchema,
  customerLoginSchema,
  customerPasswordResetRequestSchema,
  customerPasswordResetSchema,
  customerDeleteAccountSchema,
  customerAddressCreateSchema,
  publicOrderSchema,
} from '../validators/schemas';
import {
  peekInvitationController,
  acceptInvitationController,
} from '../controllers/invitation.controller';
import { acceptInviteLimiter, publicReadLimiter, publicWriteLimiter } from '../middlewares/rateLimit';
import { getPublicRestaurantController } from '../controllers/public-restaurant.controller';
import { authenticateCustomer } from '../middlewares/customer-auth';
import {
  registerCustomerController,
  loginCustomerController,
  getCustomerController,
  addCustomerAddressController,
  createPublicOrderController,
  listCustomerOrdersController,
  getCustomerOrderController,
  requestPasswordResetController,
  resetPasswordController,
  logoutCustomerController,
  listOtherSessionsController,
  revokeOtherSessionsController,
  deleteCustomerAccountController,
} from '../controllers/customer.controller';
import {
  listPublicController,
  getPublicBySlugController,
  sitemapController,
} from '../controllers/article.controller';

const router = Router();

// Pas d'auth, pas de tenant context — ces routes sont accessibles à tout le monde.
router.get('/invitations/:token', publicReadLimiter, peekInvitationController);
router.post('/invitations/:token/accept', acceptInviteLimiter, validate(acceptInvitationSchema), acceptInvitationController);

// Page publique restaurant (P2c) — menu + branding, réservé aux restos actifs.
router.get('/restaurants/:slug', publicReadLimiter, getPublicRestaurantController);
router.post('/restaurants/:slug/customers/register', publicWriteLimiter, validate(customerRegisterSchema), registerCustomerController);
router.post('/restaurants/:slug/customers/login', publicWriteLimiter, validate(customerLoginSchema), loginCustomerController);
// Mot de passe oublié : demande relayée par le restaurant, puis lien à usage unique.
router.post('/restaurants/:slug/customers/password-reset-request', publicWriteLimiter, validate(customerPasswordResetRequestSchema), requestPasswordResetController);
router.post('/restaurants/:slug/customers/password-reset', publicWriteLimiter, validate(customerPasswordResetSchema), resetPasswordController);
router.get('/restaurants/:slug/customers/me', publicReadLimiter, authenticateCustomer, getCustomerController);
router.delete('/restaurants/:slug/customers/me', publicWriteLimiter, authenticateCustomer, validate(customerDeleteAccountSchema), deleteCustomerAccountController);
router.post('/restaurants/:slug/customers/logout', publicWriteLimiter, authenticateCustomer, logoutCustomerController);
router.get('/restaurants/:slug/customers/sessions/others', publicReadLimiter, authenticateCustomer, listOtherSessionsController);
router.delete('/restaurants/:slug/customers/sessions/others', publicWriteLimiter, authenticateCustomer, revokeOtherSessionsController);
router.post('/restaurants/:slug/customers/addresses', publicWriteLimiter, authenticateCustomer, validate(customerAddressCreateSchema), addCustomerAddressController);
router.post('/restaurants/:slug/orders', publicWriteLimiter, authenticateCustomer, validate(publicOrderSchema), createPublicOrderController);
router.get('/restaurants/:slug/orders', publicReadLimiter, authenticateCustomer, listCustomerOrdersController);
router.get('/restaurants/:slug/orders/:orderId', publicReadLimiter, authenticateCustomer, getCustomerOrderController);

// Blog & success stories — contenu plateforme public.
router.get('/articles', publicReadLimiter, validate(publicArticleQuerySchema, 'query'), listPublicController);
router.get('/articles/:slug', publicReadLimiter, getPublicBySlugController);
// Sitemap (servi sur le domaine du site par une réécriture Vercel de /sitemap.xml).
router.get('/sitemap.xml', publicReadLimiter, sitemapController);

export default router;
