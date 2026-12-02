export interface RestaurantAccessDates {
  trialEndsAt: Date | null;
  subscriptionEndsAt: Date | null;
}

export function getRestaurantAccessEndsAt(restaurant: RestaurantAccessDates): Date | null {
  const dates = [restaurant.trialEndsAt, restaurant.subscriptionEndsAt]
    .filter((date): date is Date => Boolean(date));
  return dates.length ? new Date(Math.max(...dates.map((date) => date.getTime()))) : null;
}

export function hasRestaurantAccess(restaurant: RestaurantAccessDates, now = new Date()): boolean {
  const endsAt = getRestaurantAccessEndsAt(restaurant);
  // Les anciennes lignes restent accessibles jusqu'à l'exécution de la migration de backfill.
  return !endsAt || endsAt.getTime() > now.getTime();
}
