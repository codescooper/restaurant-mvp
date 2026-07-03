import Dexie, { Table } from 'dexie';
import { MenuDish } from '../types';
import { CreateOrderPayload } from './endpoints';

// Chaque commande en file porte le restaurant auquel elle appartient : un utilisateur multi-restaurants
// peut mettre une commande en file pour le resto A, changer de resto, puis se reconnecter — la synchro
// ne doit rejouer QUE les commandes du restaurant actif, sinon elles seraient créées dans le mauvais tenant.
export interface QueuedOrder extends CreateOrderPayload {
  clientId: string;
  restaurantId: number;
  createdAt: string;
}

interface CachedMenu {
  // Clé = restaurantId : un menu en cache par restaurant (plus de singleton partagé entre tenants).
  id: number;
  dishes: MenuDish[];
  updatedAt: string;
}

class OfflineDB extends Dexie {
  menu!: Table<CachedMenu, number>;
  queue!: Table<QueuedOrder, string>;

  constructor() {
    super('restaurant_offline');
    // v1 : file non scopée (héritage). v2 : ajout de l'index restaurantId pour filtrer par tenant.
    this.version(1).stores({ menu: 'id', queue: 'clientId' });
    this.version(2).stores({ menu: 'id', queue: 'clientId, restaurantId' });
  }
}

export const offlineDb = new OfflineDB();

export async function cacheMenu(restaurantId: number, dishes: MenuDish[]): Promise<void> {
  await offlineDb.menu.put({ id: restaurantId, dishes, updatedAt: new Date().toISOString() });
}

export async function getCachedMenu(restaurantId: number): Promise<MenuDish[]> {
  const cached = await offlineDb.menu.get(restaurantId);
  return cached?.dishes ?? [];
}

export async function queueOrder(restaurantId: number, order: CreateOrderPayload): Promise<QueuedOrder> {
  const queued: QueuedOrder = {
    ...order,
    restaurantId,
    clientId:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    createdAt: new Date().toISOString(),
  };
  await offlineDb.queue.add(queued);
  return queued;
}

// Commandes en file pour CE restaurant uniquement (jamais celles d'un autre tenant).
export async function getQueuedOrders(restaurantId: number): Promise<QueuedOrder[]> {
  return offlineDb.queue.where('restaurantId').equals(restaurantId).toArray();
}

export async function clearQueuedOrder(clientId: string): Promise<void> {
  await offlineDb.queue.delete(clientId);
}

/**
 * Décide si une commande peut être retirée de la file après sync.
 * - 'synced'    : créée côté serveur → retirer.
 * - 'duplicate' : déjà créée lors d'un envoi précédent (réponse perdue) → retirer pour ne pas
 *   boucler indéfiniment (idempotence garantie côté serveur par la clé clientId).
 * - autre ('error', ...) : conserver pour retenter.
 */
export function isSyncResultCleared(status: string): boolean {
  return status === 'synced' || status === 'duplicate';
}

export async function countQueuedOrders(restaurantId: number): Promise<number> {
  return offlineDb.queue.where('restaurantId').equals(restaurantId).count();
}
