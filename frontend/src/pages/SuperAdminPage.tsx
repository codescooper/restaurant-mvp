import { useEffect, useState } from 'react';
import { Shield, CheckCircle2, Pause, Play, XCircle, AlertCircle, Loader2, BookOpen, Globe, Copy, CalendarPlus } from 'lucide-react';
import { adminApi, adminCatalogApi } from '../services/endpoints';
import { AdminRestaurantRow, RestaurantStatus } from '../types';
import { getApiError } from '../services/api';
import ContentManager from './admin/ContentManager';
import AdminCatalogRequests from './admin/AdminCatalogRequests';

const STATUS_LABEL: Record<RestaurantStatus, string> = {
  pending: 'En attente', active: 'Actif', suspended: 'Suspendu', rejected: 'Refusé',
};
const STATUS_BADGE: Record<RestaurantStatus, string> = {
  pending: 'bg-amber-500/15 text-amber-300', active: 'bg-emerald-500/15 text-emerald-300',
  suspended: 'bg-rose-500/15 text-rose-300', rejected: 'bg-orange-500/15 text-orange-300',
};

type Tab = 'restaurants' | 'contenu' | 'annuaire';

export default function SuperAdminPage() {
  const [activeTab, setActiveTab] = useState<Tab>('restaurants');
  const [rows, setRows] = useState<AdminRestaurantRow[]>([]);
  const [filter, setFilter] = useState<RestaurantStatus | 'all'>('all');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ id: number; type: 'activate' | 'suspend' | 'reactivate' | 'reject'; restoName: string; counts?: AdminRestaurantRow['_count']; reason?: string } | null>(null);
  const [catalogPendingCount, setCatalogPendingCount] = useState(0);

  const load = () => adminApi.listRestaurants(filter === 'all' ? undefined : filter)
    .then(setRows).catch((e) => setError(getApiError(e)));
  useEffect(() => { load(); }, [filter]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load pending catalog requests count for the badge
  useEffect(() => {
    adminCatalogApi.list('pending')
      .then((data) => setCatalogPendingCount(data.length))
      .catch(() => { /* silent */ });
  }, []);

  const runAction = async () => {
    if (!confirmAction) return;
    const { id, type, reason } = confirmAction;
    setBusyId(id);
    try {
      if (type === 'activate') {
        const res = await adminApi.activate(id);
        alert(`✅ Restaurant activé. Données simulation supprimées :\n` +
          Object.entries(res.deletedCounts).map(([k, v]) => `  • ${k} : ${v}`).join('\n') +
          `\nStocks restaurés aux valeurs préparées.`);
      } else if (type === 'suspend') await adminApi.suspend(id, reason);
      else if (type === 'reactivate') await adminApi.reactivate(id);
      else if (type === 'reject') await adminApi.reject(id, reason);
      setConfirmAction(null);
      load();
    } catch (e) { setError(getApiError(e)); } finally { setBusyId(null); }
  };

  // Duplication en environnement de test : clone catalogue + config dans un nouveau resto « pending ».
  const handleDuplicate = async (id: number, name: string) => {
    if (!window.confirm(`Dupliquer « ${name} » en environnement de test ?\n\nUne copie (plats, stock, tables, paramètres, équipe) sera créée en statut « En attente », sans aucune donnée de ventes.`)) return;
    setBusyId(id);
    setError('');
    try {
      const res = await adminApi.duplicate(id);
      alert(`✅ Copie de test créée : « ${res.name} » (statut « En attente »).\nLe propriétaire y accède via le sélecteur de restaurant.`);
      setFilter('all');
      load();
    } catch (e) { setError(getApiError(e)); } finally { setBusyId(null); }
  };

  const handleRenew = async (id: number, name: string) => {
    const raw = window.prompt(`Nombre de mois à ajouter pour « ${name} » (10 000 FCFA/mois) :`, '1');
    if (raw == null) return;
    const months = Number(raw);
    if (!Number.isInteger(months) || months < 1 || months > 24) {
      setError('Saisissez un nombre de mois compris entre 1 et 24.');
      return;
    }
    setBusyId(id);
    setError('');
    try {
      const renewed = await adminApi.renew(id, months);
      alert(`Accès renouvelé jusqu'au ${new Date(renewed.subscriptionEndsAt!).toLocaleDateString('fr-FR')}.`);
      load();
    } catch (e) { setError(getApiError(e)); } finally { setBusyId(null); }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-black text-neutral-200 max-w-7xl mx-auto p-4">
      <div className="flex items-center gap-3 mb-5">
        <Shield className="w-8 h-8 text-gold-400" />
        <div>
          <h1 className="text-2xl font-bold text-neutral-100">Console super-admin</h1>
          <p className="text-xs text-neutral-400">Gestion globale de la plateforme</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-neutral-950 border border-neutral-800 rounded-xl p-1 w-fit">
        <button
          onClick={() => setActiveTab('restaurants')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition ${
            activeTab === 'restaurants'
              ? 'bg-gold-400 text-black'
              : 'text-neutral-400 hover:text-neutral-200'
          }`}
        >
          <Shield className="w-4 h-4" />
          Restaurants
        </button>
        <button
          onClick={() => setActiveTab('contenu')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition ${
            activeTab === 'contenu'
              ? 'bg-gold-400 text-black'
              : 'text-neutral-400 hover:text-neutral-200'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Contenu
        </button>
        <button
          onClick={() => setActiveTab('annuaire')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition ${
            activeTab === 'annuaire'
              ? 'bg-gold-400 text-black'
              : 'text-neutral-400 hover:text-neutral-200'
          }`}
        >
          <Globe className="w-4 h-4" />
          Demandes annuaire
          {catalogPendingCount > 0 && (
            <span className="ml-1 inline-flex items-center justify-center w-5 h-5 text-xs font-bold bg-amber-500 text-black rounded-full">
              {catalogPendingCount}
            </span>
          )}
        </button>
      </div>

      {/* Contenu tab */}
      {activeTab === 'contenu' && <ContentManager />}

      {/* Annuaire tab */}
      {activeTab === 'annuaire' && <AdminCatalogRequests />}

      {/* Restaurants tab */}
      {activeTab === 'restaurants' && (<>

      <div className="flex gap-2 mb-4 flex-wrap">
        {(['all','pending','active','suspended','rejected'] as const).map((s) => (
          <button key={s} onClick={() => setFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium ${filter === s ? 'bg-gold-400 text-black' : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800'}`}>
            {s === 'all' ? 'Tous' : STATUS_LABEL[s as RestaurantStatus]}
          </button>
        ))}
      </div>

      {error && <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-lg p-3 mb-3 text-sm flex items-center gap-2"><AlertCircle className="w-4 h-4" /> {error}</div>}

      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-neutral-400 border-b border-neutral-800">
            <tr>
              <th className="text-left p-3">Restaurant</th>
              <th className="text-left p-3">Propriétaire</th>
              <th className="text-left p-3">Statut</th>
              <th className="text-left p-3">Contenu</th>
              <th className="text-left p-3">Accès jusqu'au</th>
              <th className="text-right p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const owner = r.memberships[0]?.user;
              return (
                <tr key={r.id} className="border-b border-neutral-900">
                  <td className="p-3"><div className="font-medium text-neutral-100">{r.name}</div><div className="text-xs text-neutral-500">{r.slug}</div></td>
                  <td className="p-3 text-neutral-300">{owner?.displayName ?? owner?.email ?? '—'}<div className="text-xs text-neutral-500">{owner?.email}</div></td>
                  <td className="p-3"><span className={`text-xs px-2 py-1 rounded ${STATUS_BADGE[r.status]}`}>{STATUS_LABEL[r.status]}</span>{r.rejectedReason && <div className="text-xs text-neutral-500 mt-1">{r.rejectedReason}</div>}{r.suspendedReason && <div className="text-xs text-neutral-500 mt-1">{r.suspendedReason}</div>}</td>
                  <td className="p-3 text-xs text-neutral-400">{r._count.dishes} plats · {r._count.tables} tables · {r._count.memberships} membres</td>
                  <td className="p-3 text-xs text-neutral-400">{(() => {
                    const dates = [r.trialEndsAt, r.subscriptionEndsAt].filter((date): date is string => Boolean(date));
                    if (!dates.length) return 'Non limité';
                    return new Date(Math.max(...dates.map((date) => new Date(date).getTime()))).toLocaleDateString('fr-FR');
                  })()}</td>
                  <td className="p-3 text-right">
                    {r.status === 'pending' && (
                      <div className="flex gap-1 justify-end">
                        <button disabled={busyId === r.id} onClick={() => setConfirmAction({ id: r.id, type: 'activate', restoName: r.name, counts: r._count })} className="text-xs px-2 py-1 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25">{busyId === r.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <><CheckCircle2 className="w-3 h-3 inline" /> Activer</>}</button>
                        <button disabled={busyId === r.id} onClick={() => setConfirmAction({ id: r.id, type: 'reject', restoName: r.name })} className="text-xs px-2 py-1 rounded bg-orange-500/15 text-orange-300 border border-orange-500/30 hover:bg-orange-500/25"><XCircle className="w-3 h-3 inline" /> Refuser</button>
                      </div>
                    )}
                    {r.status === 'active' && (
                      <button disabled={busyId === r.id} onClick={() => setConfirmAction({ id: r.id, type: 'suspend', restoName: r.name })} className="text-xs px-2 py-1 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25"><Pause className="w-3 h-3 inline" /> Suspendre</button>
                    )}
                    {(r.status === 'suspended' || r.status === 'rejected') && (
                      <button disabled={busyId === r.id} onClick={() => setConfirmAction({ id: r.id, type: 'reactivate', restoName: r.name })} className="text-xs px-2 py-1 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25"><Play className="w-3 h-3 inline" /> Réactiver</button>
                    )}
                    <button disabled={busyId === r.id} onClick={() => handleDuplicate(r.id, r.name)} title="Dupliquer en environnement de test" className="ml-1 text-xs px-2 py-1 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 hover:bg-sky-500/25">{busyId === r.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <><Copy className="w-3 h-3 inline" /> Dupliquer</>}</button>
                    <button disabled={busyId === r.id} onClick={() => handleRenew(r.id, r.name)} title="Renouveler l'abonnement" className="ml-1 text-xs px-2 py-1 rounded bg-gold-400/15 text-gold-300 border border-gold-400/30 hover:bg-gold-400/25"><CalendarPlus className="w-3 h-3 inline" /> Renouveler</button>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={6} className="text-center text-neutral-500 p-6">Aucun restaurant dans ce filtre</td></tr>}
          </tbody>
        </table>
      </div>

      {confirmAction && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => setConfirmAction(null)}>
          <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-neutral-100 mb-2">
              {confirmAction.type === 'activate' && `Activer ${confirmAction.restoName} ?`}
              {confirmAction.type === 'suspend' && `Suspendre ${confirmAction.restoName} ?`}
              {confirmAction.type === 'reactivate' && `Réactiver ${confirmAction.restoName} ?`}
              {confirmAction.type === 'reject' && `Refuser ${confirmAction.restoName} ?`}
            </h3>
            {confirmAction.type === 'activate' && (
              <p className="text-sm text-neutral-400 mb-3">
                <b className="text-amber-300">Attention :</b> toutes les données de simulation seront supprimées (commandes test, sessions de caisse, mouvements de stock, notifications, audit). Les stocks seront restaurés aux valeurs préparées par le propriétaire. <b>Cette action est irréversible.</b>
              </p>
            )}
            {(confirmAction.type === 'suspend' || confirmAction.type === 'reject') && (
              <>
                <label className="block text-sm text-neutral-300 mb-1">Raison (optionnelle, visible par le propriétaire)</label>
                <textarea value={confirmAction.reason ?? ''} onChange={(e) => setConfirmAction({ ...confirmAction, reason: e.target.value })} rows={3}
                  maxLength={500}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-neutral-100 mb-3 text-sm" />
              </>
            )}
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmAction(null)} className="px-3 py-2 rounded-lg text-neutral-300">Annuler</button>
              <button onClick={runAction} disabled={busyId !== null} className="px-4 py-2 rounded-lg bg-gold-400 text-black font-bold">Confirmer</button>
            </div>
          </div>
        </div>
      )}
      </>)}
    </div>
  );
}
