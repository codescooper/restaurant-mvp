import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { Role } from '../constants';

export interface AccessPayload {
  userId: number;
  isSuperAdmin: boolean;
  // Contexte restaurant actif (absent tant qu'aucun restaurant n'est sélectionné, ex. super-admin).
  restaurantId?: number;
  role?: Role;
  // Version de token (révocation). Absente sur les tokens émis avant cette fonctionnalité → 0.
  tokenVersion?: number;
}

export interface RefreshPayload {
  userId: number;
  tokenVersion?: number;
}

export function signAccessToken(payload: AccessPayload): string {
  const options: SignOptions = { expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'] };
  return jwt.sign(payload, env.jwtSecret, options);
}

export function signRefreshToken(payload: RefreshPayload): string {
  const options: SignOptions = { expiresIn: env.jwtRefreshExpiresIn as SignOptions['expiresIn'] };
  return jwt.sign(payload, env.jwtRefreshSecret, options);
}

export function verifyAccessToken(token: string): AccessPayload {
  return jwt.verify(token, env.jwtSecret) as AccessPayload;
}

export function verifyRefreshToken(token: string): RefreshPayload {
  return jwt.verify(token, env.jwtRefreshSecret) as RefreshPayload;
}
