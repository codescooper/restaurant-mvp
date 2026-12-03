import { Router } from 'express';
import { requireRole } from '../middlewares/auth';
import {
  listPasswordResetRequestsController,
  issuePasswordResetLinkController,
  dismissPasswordResetRequestController,
} from '../controllers/customer.controller';

const router = Router();

// Comptes clients de la page publique, gérés par l'équipe du restaurant.
// Générer un lien de réinitialisation donne accès au compte : réservé aux rôles de confiance.
const canReset = requireRole('propriétaire', 'administrateur', 'caissier');

router.get('/password-resets', canReset, listPasswordResetRequestsController);
router.post('/:id/password-reset-link', canReset, issuePasswordResetLinkController);
router.delete('/:id/password-reset', canReset, dismissPasswordResetRequestController);

export default router;
