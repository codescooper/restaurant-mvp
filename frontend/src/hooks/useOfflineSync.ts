import { useCallback, useEffect, useState } from 'react';
import { getQueuedOrders, clearQueuedOrder, countQueuedOrders, isSyncResultCleared } from '../services/offline';
import { syncApi } from '../services/endpoints';

// Detecte l'etat reseau et rejoue les commandes hors-ligne a la reconnexion (§13 offline).
// Scopé au restaurant actif : seules ses commandes en file sont comptées et rejouées, car la synchro
// crée les commandes dans le tenant du token courant. Sans restaurant actif : rien à synchroniser.
export function useOfflineSync(restaurantId: number | null) {
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [queuedCount, setQueuedCount] = useState(0);

  const refreshCount = useCallback(async () => {
    if (restaurantId == null) return setQueuedCount(0);
    setQueuedCount(await countQueuedOrders(restaurantId));
  }, [restaurantId]);

  const flush = useCallback(async () => {
    if (restaurantId == null) return;
    const queued = await getQueuedOrders(restaurantId);
    if (!queued.length) return;
    try {
      const res = await syncApi.push(queued);
      for (const r of res.results ?? []) {
        if (r.clientId && isSyncResultCleared(r.status)) await clearQueuedOrder(r.clientId);
      }
    } catch {
      // on reste hors-ligne, on retentera plus tard
    }
    await refreshCount();
  }, [restaurantId, refreshCount]);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      void flush();
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    void refreshCount();
    if (navigator.onLine) void flush();
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [flush, refreshCount]);

  return { online, queuedCount, flush, refreshCount };
}
