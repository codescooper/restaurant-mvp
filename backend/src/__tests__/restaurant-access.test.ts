import { describe, expect, it } from 'vitest';
import { getRestaurantAccessEndsAt, hasRestaurantAccess } from '../utils/restaurant-access';

describe('restaurant subscription access', () => {
  const now = new Date('2026-11-14T12:00:00.000Z');

  it('autorise un essai encore valide', () => {
    expect(hasRestaurantAccess({
      trialEndsAt: new Date('2026-11-15T12:00:00.000Z'),
      subscriptionEndsAt: null,
    }, now)).toBe(true);
  });

  it('refuse un essai expire sans renouvellement', () => {
    expect(hasRestaurantAccess({
      trialEndsAt: new Date('2026-11-13T12:00:00.000Z'),
      subscriptionEndsAt: null,
    }, now)).toBe(false);
  });

  it('utilise la date la plus tardive apres renouvellement', () => {
    const access = {
      trialEndsAt: new Date('2026-11-13T12:00:00.000Z'),
      subscriptionEndsAt: new Date('2026-12-14T12:00:00.000Z'),
    };
    expect(getRestaurantAccessEndsAt(access)).toEqual(access.subscriptionEndsAt);
    expect(hasRestaurantAccess(access, now)).toBe(true);
  });

  it('preserve la compatibilite des restaurants non migres', () => {
    expect(hasRestaurantAccess({ trialEndsAt: null, subscriptionEndsAt: null }, now)).toBe(true);
  });
});
