import { Router } from 'express';
import { authenticate, requireRole } from '../middlewares/auth';
import { dashboardController, exportController, reportController, productReportController, ordersExportController } from '../controllers/stats.controller';
import { validate } from '../middlewares/validate';
import { dashboardRangeSchema, exportRangeSchema } from '../validators/schemas';

const router = Router();
router.use(authenticate, requireRole('propriétaire', 'administrateur', 'caissier'));

router.get('/dashboard', validate(dashboardRangeSchema, 'query'), dashboardController);
// Téléchargements : POST (fetch + blob) et GET tous deux authentifiés par l'en-tête Bearer (axios).
router.post('/export', validate(exportRangeSchema), exportController);
router.get('/export', validate(exportRangeSchema, 'query'), exportController);

// Rapports (PDF/CSV) sur une plage de dates.
router.post('/report', reportController);
router.get('/report', reportController);
router.post('/product-report', productReportController);
router.get('/product-report', productReportController);

// Journal des commandes (une ligne par commande) sur une plage de dates — anciennes incluses.
router.post('/orders', ordersExportController);
router.get('/orders', ordersExportController);

export default router;
