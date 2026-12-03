import { Clock3 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function TrialBanner() {
  const { currentRestaurant, currentRole } = useAuth();
  if (!currentRestaurant || !['propriétaire', 'administrateur'].includes(currentRole ?? '')) return null;

  const trialEnd = currentRestaurant.trialEndsAt ? new Date(currentRestaurant.trialEndsAt) : null;
  const paidEnd = currentRestaurant.subscriptionEndsAt ? new Date(currentRestaurant.subscriptionEndsAt) : null;
  const endsAt = [trialEnd, paidEnd]
    .filter((date): date is Date => Boolean(date))
    .sort((a, b) => b.getTime() - a.getTime())[0];
  if (!endsAt) return null;

  const days = Math.max(0, Math.ceil((endsAt.getTime() - Date.now()) / 86_400_000));
  if (days > 7) return null;
  return (
    <div className="flex items-center justify-center gap-2 bg-amber-400 px-4 py-2 text-center text-sm font-semibold text-black">
      <Clock3 className="h-4 w-4 shrink-0" />
      {days > 0 ? `Accès valable encore ${days} jour${days > 1 ? 's' : ''}.` : 'Votre accès arrive à échéance aujourd’hui.'}
      <span className="font-normal">Renouvellement : 10 000 FCFA/mois.</span>
    </div>
  );
}
