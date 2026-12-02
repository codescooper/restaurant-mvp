import { CalendarX2, Mail, MessageCircle, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { AWEMA_CONTACT } from '../utils/contact';

export default function SubscriptionExpiredPage() {
  const { currentRestaurant, logout } = useAuth();
  const navigate = useNavigate();
  const restaurant = currentRestaurant?.name ?? 'Mon restaurant';
  const message = `Bonjour, je souhaite renouveler l'abonnement Restoflow de « ${restaurant} » pour 10 000 FCFA par mois.`;
  const signOut = () => { logout(); navigate('/', { replace: true }); };

  return (
    <main className="min-h-screen bg-black px-4 py-12 text-neutral-100 flex items-center justify-center">
      <section className="w-full max-w-lg border border-neutral-800 bg-neutral-950 p-7 sm:p-9 shadow-2xl">
        <div className="mb-5 flex h-14 w-14 items-center justify-center bg-amber-400/10 text-amber-300">
          <CalendarX2 className="h-7 w-7" />
        </div>
        <p className="mb-2 text-sm font-semibold text-amber-300">Essai gratuit terminé</p>
        <h1 className="text-2xl font-bold">Renouvelez l’accès à {restaurant}</h1>
        <p className="mt-3 text-sm leading-6 text-neutral-400">
          Vos données sont conservées. Le renouvellement coûte <strong className="text-neutral-100">10 000 FCFA par mois</strong>.
          Contactez CodeScooper ou Orgaflow pour faire réactiver immédiatement votre accès.
        </p>
        <div className="mt-7 grid gap-3">
          <a href={AWEMA_CONTACT.whatsappUrl(message)} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 bg-emerald-500 px-4 py-3 font-bold text-black">
            <MessageCircle className="h-5 w-5" /> CodeScooper : {AWEMA_CONTACT.whatsappPhone}
          </a>
          <a href={AWEMA_CONTACT.orgaflowWhatsappUrl(message)} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 font-semibold text-emerald-300">
            <MessageCircle className="h-5 w-5" /> Orgaflow : {AWEMA_CONTACT.orgaflowPhone}
          </a>
          <a href={AWEMA_CONTACT.mailtoUrl(`Renouvellement Restoflow - ${restaurant}`)} className="flex items-center justify-center gap-2 border border-neutral-700 px-4 py-3 font-semibold text-neutral-200">
            <Mail className="h-5 w-5" /> {AWEMA_CONTACT.email}
          </a>
        </div>
        <button onClick={signOut} className="mx-auto mt-7 flex items-center gap-2 text-sm text-neutral-500 hover:text-neutral-200">
          <LogOut className="h-4 w-4" /> Se déconnecter
        </button>
      </section>
    </main>
  );
}
