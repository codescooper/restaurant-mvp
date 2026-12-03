declare global {
  namespace Express {
    interface Request {
      user?: { id: number; isSuperAdmin: boolean };
      restaurantId?: number;
      membership?: { restaurantId: number; role: string; readOnly: boolean };
      customer?: { id: number; restaurantId: number; email: string; displayName: string; phone: string; sessionId: number };
    }
  }
}

export {};
