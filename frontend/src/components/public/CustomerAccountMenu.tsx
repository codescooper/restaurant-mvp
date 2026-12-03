import { FormEvent, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, LogOut, MonitorSmartphone, Trash2, UserRound, X } from 'lucide-react';
import { customerApi, PublicCustomer } from '../../services/endpoints';
import { getApiError } from '../../services/api';

// Menu du compte client : appareils connectés et déconnexion.
export function CustomerAccountMenu({ slug, customer, onLogout }: {
  slug: string; customer: PublicCustomer; onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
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
      <button role="menuitem" disabled={busy} onClick={() => { setOpen(false); setDeleting(true); }} className="mt-1 flex w-full items-center justify-center gap-2 py-2 text-xs text-red-400/80 hover:text-red-300 disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" />Supprimer mon compte</button>
    </div>}
    {deleting && <DeleteAccountDialog slug={slug} onClose={() => setDeleting(false)} onDeleted={() => { setDeleting(false); onLogout(); }} />}
  </div>;
}

function DeleteAccountDialog({ slug, onClose, onDeleted }: { slug: string; onClose: () => void; onDeleted: () => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { await customerApi.deleteAccount(slug, password); setDone(true); }
    catch (err) { setError(getApiError(err, 'Suppression impossible pour le moment')); }
    finally { setBusy(false); }
  }

  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="delete-account-title">
    <div className="w-full max-w-md border border-neutral-800 bg-neutral-950 p-6">
      <div className="mb-5 flex items-center justify-between">
        <h2 id="delete-account-title" className="flex items-center gap-2 text-lg font-bold text-white"><Trash2 className="h-5 w-5 text-red-400" />Supprimer mon compte</h2>
        {!done && <button type="button" onClick={onClose} aria-label="Fermer" className="text-neutral-500 hover:text-white"><X className="h-5 w-5" /></button>}
      </div>
      {done ? <div className="space-y-4">
        <p className="flex items-start gap-3 text-sm text-emerald-200"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />Votre compte a été supprimé. Vos commandes passées restent chez le restaurant, sans vos coordonnées.</p>
        <button type="button" onClick={onDeleted} className="w-full bg-gold-400 py-3 font-bold text-black">Terminer</button>
      </div> : <form onSubmit={submit} className="space-y-3">
        <div className="flex items-start gap-3 border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>Cette action est définitive. Vos adresses et vos connexions sont effacées et vous ne pourrez plus suivre vos commandes. Le restaurant garde l’historique de ses ventes, sans votre nom, votre téléphone ni votre adresse.</p>
        </div>
        <input required type="password" placeholder="Votre mot de passe pour confirmer" value={password} onChange={(e) => setPassword(e.target.value)} className="public-input" autoComplete="current-password" autoFocus />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button disabled={busy} className="w-full bg-red-500 py-3 font-bold text-white disabled:opacity-50">{busy ? 'Patientez…' : 'Supprimer définitivement'}</button>
        <button type="button" onClick={onClose} className="w-full py-2 text-sm text-neutral-400">Annuler</button>
      </form>}
    </div>
  </div>;
}
