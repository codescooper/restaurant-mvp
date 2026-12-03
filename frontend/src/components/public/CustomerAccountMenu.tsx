import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, LogOut, MonitorSmartphone, UserRound } from 'lucide-react';
import { customerApi, PublicCustomer } from '../../services/endpoints';
import { getApiError } from '../../services/api';

// Menu du compte client : appareils connectés et déconnexion.
export function CustomerAccountMenu({ slug, customer, onLogout }: {
  slug: string; customer: PublicCustomer; onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [others, setOthers] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setMessage(''); setError(''); setOthers(null);
    customerApi.otherSessions(slug).then((r) => setOthers(r.others)).catch(() => setOthers(null));
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open, slug]);

  async function revokeOthers() {
    if (!window.confirm('Déconnecter tous vos autres appareils ? Vous resterez connecté ici.')) return;
    setBusy(true); setError('');
    try {
      const { revoked } = await customerApi.revokeOtherSessions(slug);
      setOthers(0);
      setMessage(revoked > 0 ? `${revoked} appareil${revoked > 1 ? 's' : ''} déconnecté${revoked > 1 ? 's' : ''}.` : 'Aucun autre appareil n’était connecté.');
    } catch (err) { setError(getApiError(err, 'Action impossible pour le moment')); }
    finally { setBusy(false); }
  }

  async function logout() {
    setBusy(true);
    // La session est supprimée côté serveur ; en cas d'échec réseau on déconnecte quand même localement.
    try { await customerApi.logout(slug); } catch { /* session déjà expirée ou hors ligne */ }
    setBusy(false); setOpen(false); onLogout();
  }

  return <div ref={ref} className="relative">
    <button onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} className="flex items-center gap-2 text-sm text-neutral-400 hover:text-white">
      <span className="hidden sm:inline">{customer.displayName}</span><UserRound className="h-4 w-4" />
    </button>
    {open && <div role="menu" className="absolute right-0 top-full z-40 mt-2 w-72 border border-neutral-800 bg-neutral-950 p-4 shadow-2xl">
      <p className="font-semibold text-white">{customer.displayName}</p>
      <p className="mb-4 truncate text-xs text-neutral-500">{customer.email}</p>
      <div className="mb-3 border-t border-neutral-800 pt-3">
        <p className="mb-2 flex items-center gap-2 text-sm text-neutral-300"><MonitorSmartphone className="h-4 w-4 text-gold-400" />
          {others === null ? 'Appareils connectés…' : others === 0 ? 'Connecté sur cet appareil uniquement' : `${others} autre${others > 1 ? 's' : ''} appareil${others > 1 ? 's' : ''} connecté${others > 1 ? 's' : ''}`}
        </p>
        {message && <p className="mb-2 flex items-start gap-2 text-xs text-emerald-300"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />{message}</p>}
        {error && <p className="mb-2 text-xs text-red-400">{error}</p>}
        <button role="menuitem" disabled={busy || others === 0} onClick={revokeOthers} className="w-full border border-neutral-700 py-2 text-sm text-neutral-200 disabled:opacity-40">Déconnecter les autres appareils</button>
      </div>
      <button role="menuitem" disabled={busy} onClick={logout} className="flex w-full items-center justify-center gap-2 py-2 text-sm text-neutral-400 hover:text-white disabled:opacity-50"><LogOut className="h-4 w-4" />Se déconnecter</button>
    </div>}
  </div>;
}
