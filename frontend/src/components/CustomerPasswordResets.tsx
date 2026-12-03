import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, MessageCircle, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { customerResetApi, CustomerPasswordResetRequest } from '../services/endpoints';
import { getApiError } from '../services/api';
import { customerResetUrl, whatsAppLink } from '../utils/phone';

// Demandes « mot de passe oublié » des clients de la page publique.
// L'équipe envoie un lien à usage unique (24 h) sur le WhatsApp du numéro du compte.
const ALLOWED_ROLES = ['propriétaire', 'administrateur', 'caissier'];

function since(date: string): string {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60_000));
  if (minutes < 1) return 'à l’instant';
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  return `il y a ${days} jour${days > 1 ? 's' : ''}`;
}

export function CustomerPasswordResets() {
  const { currentRole, currentRestaurant } = useAuth();
  const allowed = ALLOWED_ROLES.includes(currentRole ?? '');
  const [requests, setRequests] = useState<CustomerPasswordResetRequest[]>([]);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    customerResetApi.list().then(setRequests).catch(() => {});
  }, []);

  useEffect(() => {
    if (!allowed) return;
    load();
    const timer = window.setInterval(load, 30_000);
    return () => window.clearInterval(timer);
  }, [allowed, load]);

  if (!allowed || requests.length === 0) return null;

  async function issue(request: CustomerPasswordResetRequest, via: 'whatsapp' | 'copy') {
    setBusyId(request.id); setError('');
    // Fenêtre ouverte tout de suite (clic utilisateur) pour éviter le blocage des pop-ups.
    const tab = via === 'whatsapp' ? window.open('', '_blank') : null;
    try {
      const link = await customerResetApi.issueLink(request.id);
      const url = customerResetUrl(window.location.origin, link.slug, link.token);
      if (via === 'whatsapp') {
        const message = `Bonjour ${link.customer.displayName}, voici votre lien pour choisir un nouveau mot de passe ${currentRestaurant?.name ? `chez ${currentRestaurant.name}` : ''} (valable 24 h, utilisable une seule fois) : ${url}`;
        const wa = whatsAppLink(link.customer.phone, message.replace(/\s+/g, ' '));
        if (tab) tab.location.href = wa; else window.open(wa, '_blank', 'noopener');
      } else {
        await navigator.clipboard.writeText(url);
        setCopiedId(request.id);
        window.setTimeout(() => setCopiedId(null), 2500);
      }
      load();
    } catch (err) {
      tab?.close();
      setError(getApiError(err, 'Impossible de générer le lien'));
    } finally { setBusyId(null); }
  }

  async function dismiss(request: CustomerPasswordResetRequest) {
    if (!window.confirm(`Classer la demande de ${request.displayName} sans envoyer de lien ?`)) return;
    setBusyId(request.id); setError('');
    try { await customerResetApi.dismiss(request.id); load(); }
    catch (err) { setError(getApiError(err, 'Action impossible')); }
    finally { setBusyId(null); }
  }

  return (
    <section className="mb-4 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4" aria-labelledby="pwd-resets-title">
      <h2 id="pwd-resets-title" className="mb-1 flex items-center gap-2 font-bold text-amber-200">
        <KeyRound className="h-5 w-5" /> Mots de passe oubliés ({requests.length})
      </h2>
      <p className="mb-3 text-xs text-neutral-400">Envoyez le lien uniquement au numéro enregistré dans le compte du client. Le lien expire après 24 h.</p>
      {error && <p className="mb-2 text-sm text-red-400">{error}</p>}
      <ul className="space-y-2">
        {requests.map((r) => (
          <li key={r.id} className="flex flex-col gap-3 rounded-xl border border-neutral-800 bg-neutral-950 p-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-white">{r.displayName}</p>
              <p className="truncate text-sm text-neutral-400">{r.phone} · {r.email}</p>
              <p className="text-xs text-neutral-500">
                Demandé {since(r.passwordResetRequestedAt)}
                {r.passwordResetLinkSentAt && ` · lien généré ${since(r.passwordResetLinkSentAt)}`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button disabled={busyId === r.id} onClick={() => issue(r, 'whatsapp')} className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-sm font-semibold text-black disabled:opacity-50">
                <MessageCircle className="h-4 w-4" /> {r.passwordResetLinkSentAt ? 'Renvoyer' : 'Envoyer'} sur WhatsApp
              </button>
              <button disabled={busyId === r.id} onClick={() => issue(r, 'copy')} title="Génère un nouveau lien et le copie" className="flex items-center gap-1.5 rounded-lg border border-neutral-700 px-3 py-2 text-sm text-neutral-200 disabled:opacity-50">
                {copiedId === r.id ? <><Check className="h-4 w-4 text-emerald-400" /> Copié</> : <><Copy className="h-4 w-4" /> Copier le lien</>}
              </button>
              <button disabled={busyId === r.id} onClick={() => dismiss(r)} title="Classer sans envoyer" aria-label={`Classer la demande de ${r.displayName}`} className="rounded-lg border border-neutral-800 px-2 py-2 text-neutral-500 hover:text-neutral-200 disabled:opacity-50">
                <X className="h-4 w-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
