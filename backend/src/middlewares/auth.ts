import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { basePrisma } from '../config/prisma';
import { env } from '../config/env';
import { sendError } from '../utils/response';
import { hasRestaurantAccess } from '../utils/restaurant-access';
import { Role } from '../constants';
import { AccessPayload } from '../utils/jwt';

export async function authenticate(req: Request, res: Response, next: NextFunction) {
  try {
    // Uniquement via l'en-tête Authorization : jamais en query string (fuite dans les logs
    // proxy/serveur et l'historique navigateur). Les téléchargements passent par axios (blob) avec l'en-tête.
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    if (!token) return sendError(res, 401, 'AUTH_003', 'Token manquant');

    let decoded: AccessPayload;
    try {
      decoded = jwt.verify(token, env.jwtSecret) as AccessPayload;
    } catch (err) {
      const code = err instanceof jwt.TokenExpiredError ? 'AUTH_002' : 'AUTH_003';
      return sendError(res, 401, code);
    }

    const user = await basePrisma.user.findUnique({ where: { id: decoded.userId } });
    if (!user || !user.isActive) return sendError(res, 403, 'AUTH_004');
    // Révocation : un access token dont la version ne correspond plus est rejeté (déconnexion,
    // désactivation…). Tokens émis avant la fonctionnalité : pas de version → traités comme 0.
    if ((decoded.tokenVersion ?? 0) !== user.tokenVersion) return sendError(res, 401, 'AUTH_002');

    req.user = { id: user.id, isSuperAdmin: user.isSuperAdmin };

    // Contexte restaurant : vérifie que le membership est toujours actif.
    // Le filtre `restaurant.status === 'active'` est retiré intentionnellement : un propriétaire
    // d'un resto pending/suspended doit pouvoir s'authentifier pour appeler /auth/me et être routé
    // vers les écrans dédiés côté frontend (ProtectedRoute M5). Le routage par statut est géré
    // côté frontend, pas ici.
    if (decoded.restaurantId != null) {
      const membership = await basePrisma.membership.findFirst({
        where: { userId: user.id, restaurantId: decoded.restaurantId, isActive: true },
      });
      if (!membership) return sendError(res, 403, 'AUTH_005');
      req.restaurantId = decoded.restaurantId;
      req.membership = { restaurantId: decoded.restaurantId, role: membership.role, readOnly: membership.readOnly };
    }
    return next();
  } catch {
    return sendError(res, 500, 'INTERNAL_001');
  }
}

// Exige un restaurant sélectionné ET un rôle autorisé (rôle du membership courant).
export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.membership) return sendError(res, 403, 'AUTH_006', 'Aucun restaurant sélectionné');
    if (!roles.includes(req.membership.role as Role)) return sendError(res, 403, 'AUTH_005');
    return next();
  };
}

// Réservé au super-admin plateforme.
export function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user?.isSuperAdmin) return sendError(res, 403, 'AUTH_005');
  return next();
}

// Accès en lecture seule : refuse toute méthode d'écriture (POST/PUT/PATCH/DELETE).
// À monter sur les routeurs métier tenant, APRÈS authenticate. Les GET/HEAD passent.
// C'est la garde qui a les vraies dents : peu importe ce que fait le frontend, un membre
// en lecture seule ne peut rien muter côté serveur.
const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
export function blockWriteIfReadOnly(req: Request, res: Response, next: NextFunction) {
  if (req.membership?.readOnly && !READ_METHODS.has(req.method)) {
    return sendError(res, 403, 'AUTH_009', 'Accès en lecture seule : action non autorisée');
  }
  return next();
}

// Bloque les routes opérationnelles si le restaurant n'est pas actif.
// - active       : passage libre.
// - pending      : seul le propriétaire passe (mode préparation).
// - suspended/rejected/autres : refus.
export const requireActiveRestaurant = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.restaurantId) return sendError(res, 401, 'AUTH_003', 'Token sans contexte resto');
  const restaurant = await basePrisma.restaurant.findUnique({
    where: { id: req.restaurantId },
    select: { status: true, trialEndsAt: true, subscriptionEndsAt: true },
  });
  if (!restaurant) return sendError(res, 404, 'RESTAURANT_001', 'Restaurant introuvable');
  // Active : passage libre uniquement pendant l'essai ou une période renouvelée.
  if (restaurant.status === 'active') {
    if (hasRestaurantAccess(restaurant)) return next();
    return sendError(res, 403, 'AUTH_010', 'Abonnement expiré');
  }
  // Pending : seul le propriétaire passe (mode préparation).
  if (restaurant.status === 'pending' && req.membership?.role === 'propriétaire') return next();
  // Suspended/rejected/others : refus.
  return sendError(res, 403, 'AUTH_008', 'Restaurant non actif');
};
