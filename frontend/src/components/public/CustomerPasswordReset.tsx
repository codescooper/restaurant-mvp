import { FormEvent, useState } from 'react';
import { CheckCircle2, KeyRound, MessageCircle, X } from 'lucide-react';
import { customerApi, PublicCustomer } from '../../services/endpoints';
import { getApiError } from '../../services/api';

// Mot de passe oublié : pas d'e-mail ni de SMS. La demande apparaît chez l'équipe du
// restaurant, qui envoie un lien à usage unique sur le WhatsApp du numéro du compte.

export function ForgotPasswordForm({ slug, onBack }: { slug: string; onBack: () => void }) {
  const [identifier, setIdentifier] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { await customerApi.requestPasswordReset(slug, identifier); setSent(true); }
    catch (err) { setError(getApiError(err, 'Demande impossible pour le moment')); }
    finally { setBusy(false); }
  }

  if (sent) {
    return <div className="space-y-4 text-sm">
      <div className="flex items-start gap-3 border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-200">
        <MessageCircle className="mt-0.5 h-5 w-5 shrink-0" />
        <p>Demande transmise au restaurant. Si un compte correspond, vous recevrez un lien sur <strong>WhatsApp</strong>, au numéro de votre compte. Le lien est valable 24 heures.</p>
      </div>
      <button type="button" onClick={onBack} className="w-full border border-neutral-700 py-3 font-semibold text-neutral-200">Retour à la connexion</button>
    </div>;
  }

  return <form onSubmit={submit} className="space-y-3">
    <p className="text-sm text-neutral-400">Indiquez l’email ou le téléphone de votre compte. Le restaurant vous enverra un lien pour choisir un nouveau mot de passe.</p>
    <input required minLength={3} placeholder="Email ou téléphone" value={identifier} onChange={(e) => setIdentifier(e.target.value)} className="public-input" autoComplete="username" />
    {error && <p className="text-sm text-red-400">{error}</p>}
    <button disabled={busy} className="w-full bg-gold-400 py-3 font-bold text-black disabled:opacity-50">{busy ? 'Patientez…' : 'Demander un lien'}</button>
    <button type="button" onClick={onBack} className="w-full py-2 text-sm text-neutral-400">Retour à la connexion</button>
  </form>;
}

export function ResetPasswordDialog({ slug, token, onDone, onClose }: {
  slug: string; token: string; onDone: (customer: PublicCustomer) => void; onClose: () => void;
}) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<PublicCustomer | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault(); setError('');
    if (password !== confirm) { setError('Les deux mots de passe ne correspondent pas.'); return; }
    setBusy(true);
    try {
      const result = await customerApi.resetPassword(slug, { token, password });
      localStorage.setItem(customerApi.tokenKey(slug), result.token);
      setDone(result.customer);
    } catch (err) { setError(getApiError(err, 'Lien invalide ou expiré')); }
    finally { setBusy(false); }
  }

  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="reset-title">
    <div className="w-full max-w-md border border-neutral-800 bg-neutral-950 p-6">
      <div className="mb-5 flex items-center justify-between">
        <h2 id="reset-title" className="flex items-center gap-2 text-lg font-bold text-white"><KeyRound className="h-5 w-5 text-gold-400" />Nouveau mot de passe</h2>
        <button type="button" onClick={onClose} aria-label="Fermer" className="text-neutral-500 hover:text-white"><X className="h-5 w-5" /></button>
      </div>
      {done ? <div className="space-y-4">
        <p className="flex items-start gap-3 text-sm text-emerald-200"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />Mot de passe modifié. Vous êtes connecté, {done.displayName}. Vos autres appareils ont été déconnectés.</p>
        <button type="button" onClick={() => onDone(done)} className="w-full bg-gold-400 py-3 font-bold text-black">Continuer</button>
      </div> : <form onSubmit={submit} className="space-y-3">
        <input required minLength={6} maxLength={100} type="password" placeholder="Nouveau mot de passe (6 caractères min.)" value={password} onChange={(e) => setPassword(e.target.value)} className="public-input" autoComplete="new-password" autoFocus />
        <input required minLength={6} maxLength={100} type="password" placeholder="Confirmez le mot de passe" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="public-input" autoComplete="new-password" />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button disabled={busy} className="w-full bg-gold-400 py-3 font-bold text-black disabled:opacity-50">{busy ? 'Patientez…' : 'Enregistrer'}</button>
      </form>}
    </div>
  </div>;
}
