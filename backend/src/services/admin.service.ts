import { basePrisma } from '../config/prisma';
import { AppError } from '../utils/errors';
import { slugify } from '../utils/slug';

export type RestaurantStatus = 'pending' | 'active' | 'suspended' | 'rejected';

export async function listRestaurants(filter?: { status?: RestaurantStatus }) {
  return basePrisma.restaurant.findMany({
    where: filter?.status ? { status: filter.status } : undefined,
    orderBy: { createdAt: 'desc' },
    include: {
      _count: { select: { dishes: true, tables: true, memberships: true, invitations: true } },
      memberships: {
        where: { role: 'propriétaire' },
        take: 1,
        include: { user: { select: { email: true, displayName: true } } },
      },
    },
  });
}

export async function renewRestaurantSubscription(id: number, months: number) {
  const restaurant = await basePrisma.restaurant.findUnique({ where: { id } });
  if (!restaurant) throw new AppError(404, 'ADMIN_001');

  const now = new Date();
  const candidates = [restaurant.trialEndsAt, restaurant.subscriptionEndsAt]
    .filter((date): date is Date => Boolean(date && date > now));
  const startsAt = candidates.length
    ? new Date(Math.max(...candidates.map((date) => date.getTime())))
    : now;
  const subscriptionEndsAt = new Date(startsAt);
  subscriptionEndsAt.setUTCMonth(subscriptionEndsAt.getUTCMonth() + months);

  return basePrisma.restaurant.update({
    where: { id },
    data: {
      status: 'active',
      activatedAt: restaurant.activatedAt ?? now,
      subscriptionEndsAt,
      suspendedAt: null,
      suspendedReason: null,
      rejectedAt: null,
      rejectedReason: null,
    },
  });
}

export async function activateRestaurant(id: number) {
  const resto = await basePrisma.restaurant.findUnique({ where: { id } });
  if (!resto) throw new AppError(404, 'ADMIN_001');
  if (resto.status !== 'pending') {
    throw new AppError(400, 'ADMIN_002', "Seul un restaurant en attente peut être activé");
  }
  const counts = await basePrisma.$transaction(async (tx) => {
    // Guard atomique : re-vérifie le statut à l'intérieur de la transaction pour éviter
    // la double-activation concurrente (deux requêtes simultanées passeraient toutes deux
    // le guard externe mais l'une doit échouer proprement plutôt que de re-supprimer + réécrire).
    const fresh = await tx.restaurant.findUnique({ where: { id } });
    if (!fresh || fresh.status !== 'pending') {
      throw new AppError(409, 'ADMIN_002', 'Restaurant déjà traité');
    }
    const counts = {
      orders: await tx.order.count({ where: { restaurantId: id } }),
      stockMovements: await tx.stockMovement.count({ where: { restaurantId: id } }),
      cashSessions: await tx.cashSession.count({ where: { restaurantId: id } }),
      reservations: await tx.reservation.count({ where: { restaurantId: id } }),
      notifications: await tx.notification.count({ where: { restaurantId: id } }),
      auditLogs: await tx.auditLog.count({ where: { restaurantId: id } }),
      expenses: await tx.expense.count({ where: { restaurantId: id } }),
      purchases: await tx.purchase.count({ where: { restaurantId: id } }),
      inventories: await tx.inventory.count({ where: { restaurantId: id } }),
    };
    await tx.notificationRead.deleteMany({ where: { notification: { restaurantId: id } } });
    await tx.notification.deleteMany({ where: { restaurantId: id } });
    await tx.stockMovement.deleteMany({ where: { restaurantId: id } });
    await tx.order.deleteMany({ where: { restaurantId: id } }); // cascade OrderItem
    await tx.cashSession.deleteMany({ where: { restaurantId: id } });
    await tx.reservation.deleteMany({ where: { restaurantId: id } }); // cascade ReservationItem
    await tx.auditLog.deleteMany({ where: { restaurantId: id } });
    // Tables opérationnelles supplémentaires (simulation)
    await tx.inventory.deleteMany({ where: { restaurantId: id } }); // cascade InventoryLine
    await tx.purchase.deleteMany({ where: { restaurantId: id } });
    await tx.expense.deleteMany({ where: { restaurantId: id } });
    await tx.$executeRaw`
      UPDATE stock_items
      SET quantity = COALESCE(baseline_quantity, quantity), baseline_quantity = NULL
      WHERE restaurant_id = ${id}
    `;
    await tx.restaurant.update({
      where: { id },
      data: {
        status: 'active',
        activatedAt: new Date(),
        rejectedAt: null,
        rejectedReason: null,
        suspendedAt: null,
        suspendedReason: null,
      },
    });
    return counts;
  }, { timeout: 30_000 });
  return { status: 'active', deletedCounts: counts };
}

export async function suspendRestaurant(id: number, reason?: string) {
  const resto = await basePrisma.restaurant.findUnique({ where: { id } });
  if (!resto) throw new AppError(404, 'ADMIN_001');
  if (resto.status !== 'active')
    throw new AppError(400, 'ADMIN_003', 'Seul un restaurant actif peut être suspendu');
  return basePrisma.restaurant.update({
    where: { id },
    data: { status: 'suspended', suspendedAt: new Date(), suspendedReason: reason?.trim() || null },
  });
}

export async function reactivateRestaurant(id: number) {
  const resto = await basePrisma.restaurant.findUnique({ where: { id } });
  if (!resto) throw new AppError(404, 'ADMIN_001');
  if (resto.status !== 'suspended' && resto.status !== 'rejected') {
    throw new AppError(400, 'ADMIN_004', 'Statut non éligible à la réactivation');
  }
  return basePrisma.restaurant.update({
    where: { id },
    data: {
      status: 'active',
      suspendedAt: null,
      suspendedReason: null,
      rejectedAt: null,
      rejectedReason: null,
    },
  });
}

export async function rejectRestaurant(id: number, reason?: string) {
  const resto = await basePrisma.restaurant.findUnique({ where: { id } });
  if (!resto) throw new AppError(404, 'ADMIN_001');
  if (resto.status !== 'pending')
    throw new AppError(400, 'ADMIN_005', 'Seul un restaurant en attente peut être refusé');
  return basePrisma.restaurant.update({
    where: { id },
    data: { status: 'rejected', rejectedAt: new Date(), rejectedReason: reason?.trim() || null },
  });
}

// Trouve un slug libre en suffixant si nécessaire (base, base-2, base-3…), borné à 140 car.
async function uniqueSlug(base: string): Promise<string> {
  const root = (slugify(base) || 'resto').slice(0, 130);
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? root : `${root}-${n}`;
    const clash = await basePrisma.restaurant.findUnique({ where: { slug: candidate } });
    if (!clash) return candidate;
  }
}

// Duplique un restaurant en environnement de test : clone le CATALOGUE et la CONFIGURATION
// (plats + recettes + variantes, stock, tables, paramètres, fournisseurs, promotions, équipe)
// dans un nouveau restaurant `pending`. Aucune donnée opérationnelle n'est copiée (commandes,
// caisses, réservations, mouvements, audit, dépenses restent vides) : le test part propre.
export async function duplicateRestaurant(sourceId: number) {
  const source = await basePrisma.restaurant.findUnique({ where: { id: sourceId } });
  if (!source) throw new AppError(404, 'ADMIN_001');

  const newName = `${source.name} (Test)`.slice(0, 120);
  const slug = await uniqueSlug(`${source.name}-test`);

  const created = await basePrisma.$transaction(async (tx) => {
    const clone = await tx.restaurant.create({
      data: { name: newName, slug, status: 'pending' },
    });

    // 1) Stock — création individuelle pour récupérer le mapping old→new (référencé par les recettes).
    const stockItems = await tx.stockItem.findMany({ where: { restaurantId: sourceId } });
    const stockIdMap = new Map<number, number>();
    for (const s of stockItems) {
      const ns = await tx.stockItem.create({
        data: {
          name: s.name,
          quantity: s.quantity,
          baselineQuantity: null,
          unit: s.unit,
          unitCost: s.unitCost,
          alertThreshold: s.alertThreshold,
          budgetCategory: s.budgetCategory,
          restaurantId: clone.id,
        },
      });
      stockIdMap.set(s.id, ns.id);
    }

    // 2) Plats + recettes (dish ingredients) + variantes + recettes de variantes.
    const dishes = await tx.dish.findMany({
      where: { restaurantId: sourceId },
      include: { ingredients: true, variants: { include: { ingredients: true } } },
    });
    for (const d of dishes) {
      const nd = await tx.dish.create({
        data: {
          name: d.name,
          description: d.description,
          price: d.price,
          priceType: d.priceType,
          priceMin: d.priceMin,
          priceMax: d.priceMax,
          imageUrl: d.imageUrl,
          isActive: d.isActive,
          category: d.category,
          preparationTime: d.preparationTime,
          restaurantId: clone.id,
        },
      });
      // Recette du plat (remap stockItemId ; ignore un ingrédient dont le stock n'a pas été cloné).
      const dishIngs = d.ingredients
        .filter((ing) => stockIdMap.has(ing.stockItemId))
        .map((ing) => ({ dishId: nd.id, stockItemId: stockIdMap.get(ing.stockItemId)!, quantityNeeded: ing.quantityNeeded }));
      if (dishIngs.length) await tx.dishIngredient.createMany({ data: dishIngs });

      // Variantes + leurs recettes.
      for (const v of d.variants) {
        const nv = await tx.dishVariant.create({
          data: { dishId: nd.id, name: v.name, price: v.price, isActive: v.isActive, sortOrder: v.sortOrder },
        });
        const varIngs = v.ingredients
          .filter((ing) => stockIdMap.has(ing.stockItemId))
          .map((ing) => ({ variantId: nv.id, stockItemId: stockIdMap.get(ing.stockItemId)!, quantityNeeded: ing.quantityNeeded }));
        if (varIngs.length) await tx.variantIngredient.createMany({ data: varIngs });
      }
    }

    // 3) Tables.
    const tables = await tx.table.findMany({ where: { restaurantId: sourceId } });
    if (tables.length) {
      await tx.table.createMany({
        data: tables.map((t) => ({ name: t.name, capacity: t.capacity, restaurantId: clone.id })),
      });
    }

    // 4) Paramètres (branding, format ticket, plafond de remise, PIN manager…).
    const settings = await tx.appSetting.findMany({ where: { restaurantId: sourceId } });
    if (settings.length) {
      await tx.appSetting.createMany({
        data: settings.map((s) => ({
          settingKey: s.settingKey,
          settingValue: s.settingValue,
          description: s.description,
          restaurantId: clone.id,
        })),
      });
    }

    // 5) Fournisseurs.
    const suppliers = await tx.supplier.findMany({ where: { restaurantId: sourceId } });
    if (suppliers.length) {
      await tx.supplier.createMany({
        data: suppliers.map((s) => ({ name: s.name, phone: s.phone, contact: s.contact, note: s.note, restaurantId: clone.id })),
      });
    }

    // 6) Promotions (compteur d'utilisation remis à zéro).
    const promotions = await tx.promotion.findMany({ where: { restaurantId: sourceId } });
    if (promotions.length) {
      await tx.promotion.createMany({
        data: promotions.map((p) => ({
          name: p.name,
          kind: p.kind,
          discountType: p.discountType,
          discountValue: p.discountValue,
          isActive: p.isActive,
          startHour: p.startHour,
          endHour: p.endHour,
          days: p.days,
          code: p.code,
          maxUses: p.maxUses,
          usedCount: 0,
          restaurantId: clone.id,
        })),
      });
    }

    // 7) Équipe : on recopie les memberships pour que le propriétaire (et l'équipe) accède au test.
    const memberships = await tx.membership.findMany({ where: { restaurantId: sourceId } });
    if (memberships.length) {
      await tx.membership.createMany({
        data: memberships.map((m) => ({ userId: m.userId, restaurantId: clone.id, role: m.role, isActive: m.isActive })),
      });
    }

    return clone;
  }, { timeout: 60_000 });

  return {
    id: created.id,
    name: created.name,
    slug: created.slug,
    status: created.status,
    sourceId,
  };
}
