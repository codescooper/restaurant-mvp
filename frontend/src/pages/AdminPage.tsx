import { useEffect, useMemo, useState } from 'react';
import {
  Package,
  UtensilsCrossed,
  Users,
  Search,
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  X,
  Banknote,
  ClipboardList,
  RotateCcw,
  Truck,
  ClipboardCheck,
  TriangleAlert,
  Tag,
  ImagePlus,
  Briefcase,
  Wallet,
  LayoutGrid,
  Palette,
  Globe,
  Settings,
} from 'lucide-react';
import { stockApi, dishApi, userApi, cashApi, auditApi, orderApi, invitationApi, MemberRow } from '../services/endpoints';
import { useAuth } from '../contexts/AuthContext';
import { getApiError } from '../services/api';
import { StockItem, Dish, Role, CashSessionSummary, AuditLogEntry, Invitation } from '../types';
import { formatFCFA, formatDateTime } from '../utils/format';
import { compressImage } from '../utils/image';
import SuppliersTab from './admin/SuppliersTab';
import InventoryTab from './admin/InventoryTab';
import PromotionsTab from './admin/PromotionsTab';
import EmployeesTab from './admin/EmployeesTab';
import ExpensesTab from './admin/ExpensesTab';
import TablesTab from './admin/TablesTab';
import BrandingTab from './admin/BrandingTab';
import CatalogTab from './admin/CatalogTab';
import ParametresTab from './admin/ParametresTab';

type Tab = 'stock' | 'menu' | 'users' | 'employes' | 'depenses' | 'caisse' | 'journal' | 'fournisseurs' | 'inventaire' | 'promotions' | 'tables' | 'parametres' | 'personnalisation' | 'referencement';
type CrudTab = 'stock' | 'menu' | 'users';
type UserEditing = MemberRow | null;

const LOSS_CAUSES: { value: string; label: string }[] = [
  { value: 'casse', label: 'Casse' },
  { value: 'péremption', label: 'Péremption' },
  { value: 'erreur_cuisine', label: 'Erreur cuisine' },
  { value: 'vol', label: 'Vol' },
  { value: 'offert_personnel', label: 'Offert / personnel' },
];

const AUDIT_LABEL: Record<string, string> = {
  ouverture_caisse: 'Ouverture caisse',
  fermeture_caisse: 'Fermeture caisse',
  ouverture_tiroir: 'Ouverture tiroir',
  paiement: 'Paiement',
  remise: 'Remise',
  annulation: 'Annulation',
  remboursement: 'Remboursement',
  correction_commande: 'Correction',
  employe_creation: 'Employé créé',
  employe_modification: 'Employé modifié',
  employe_suppression: 'Employé supprimé',
  depense_creation: 'Dépense ajoutée',
  depense_modification: 'Dépense modifiée',
  depense_suppression: 'Dépense supprimée',
};
const AUDIT_BADGE: Record<string, string> = {
  remboursement: 'bg-rose-500/15 text-rose-300',
  annulation: 'bg-orange-500/15 text-orange-300',
  remise: 'bg-gold-400/15 text-gold-300',
  ouverture_caisse: 'bg-emerald-500/15 text-emerald-300',
  fermeture_caisse: 'bg-purple-500/15 text-purple-300',
  paiement: 'bg-sky-500/15 text-sky-300',
  ouverture_tiroir: 'bg-neutral-800 text-neutral-200',
  employe_creation: 'bg-emerald-500/15 text-emerald-300',
  employe_modification: 'bg-gold-400/15 text-gold-300',
  employe_suppression: 'bg-rose-500/15 text-rose-300',
  depense_creation: 'bg-rose-500/15 text-rose-300',
  depense_modification: 'bg-gold-400/15 text-gold-300',
  depense_suppression: 'bg-rose-500/15 text-rose-300',
};
const UNITS = ['kg', 'litre', 'unité', 'gramme', 'ml'];
const CATEGORIES = ['Entrée', 'Plat', 'Accompagnement', 'Fast-food', 'Dessert', 'Boisson'];
const ROLE_BADGE: Record<string, string> = {
  propriétaire: 'bg-gold-400/15 text-gold-300',
  administrateur: 'bg-purple-500/15 text-purple-300',
  caissier: 'bg-sky-500/15 text-sky-300',
  cuisinier: 'bg-orange-500/15 text-orange-300',
  serveur: 'bg-emerald-500/15 text-emerald-300',
};

interface Ingredient { stockItemId: number; quantityNeeded: number }
interface VariantForm { name: string; price: number | null; ingredients: Ingredient[] }

export default function AdminPage() {
  const { currentRole } = useAuth();
  const [tab, setTab] = useState<Tab>('stock');
  const [search, setSearch] = useState('');
  const [stock, setStock] = useState<StockItem[]>([]);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [users, setUsers] = useState<MemberRow[]>([]);
  const [expandedDish, setExpandedDish] = useState<number | null>(null);
  const [error, setError] = useState('');

  const [modal, setModal] = useState<CrudTab | null>(null);
  const [editing, setEditing] = useState<StockItem | Dish | UserEditing>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [variants, setVariants] = useState<VariantForm[]>([]);

  const [sessions, setSessions] = useState<CashSessionSummary[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [sessionDetail, setSessionDetail] = useState<CashSessionSummary | null>(null);

  // Perte / gaspillage
  const [lossItem, setLossItem] = useState<StockItem | null>(null);
  const [lossQty, setLossQty] = useState('');
  const [lossCause, setLossCause] = useState('casse');
  const [lossNote, setLossNote] = useState('');

  const loadStock = () => stockApi.list().then(setStock).catch((e) => setError(getApiError(e)));
  const loadDishes = () => dishApi.list().then(setDishes).catch((e) => setError(getApiError(e)));
  const loadUsers = () => userApi.list().then(setUsers).catch((e) => setError(getApiError(e)));
  const loadSessions = () => cashApi.sessions().then(setSessions).catch((e) => setError(getApiError(e)));
  const loadAudit = () => auditApi.list({ limit: 200 }).then(setAuditLogs).catch((e) => setError(getApiError(e)));

  useEffect(() => {
    loadStock();
    loadDishes();
    loadUsers();
  }, []);

  useEffect(() => {
    if (tab === 'caisse') loadSessions();
    if (tab === 'journal') loadAudit();
    // Rafraîchit le stock en revenant sur l'onglet (un achat fait dans Fournisseurs l'a modifié).
    if (tab === 'stock') loadStock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const openSessionDetail = async (id: number) => {
    try {
      setSessionDetail(await cashApi.sessionReport(id));
    } catch (e) {
      setError(getApiError(e));
    }
  };

  const submitLoss = async () => {
    if (!lossItem) return;
    const qty = Number(lossQty);
    if (!qty || qty <= 0) return;
    try {
      await stockApi.recordLoss(lossItem.id, qty, lossCause, lossNote || undefined);
      setLossItem(null);
      setLossQty('');
      setLossNote('');
      setLossCause('casse');
      await loadStock();
    } catch (e) {
      setError(getApiError(e));
    }
  };

  const refundOrder = async (orderId: number) => {
    const reason = window.prompt('Raison du remboursement :');
    if (!reason) return;
    try {
      await orderApi.refund(orderId, reason);
      if (sessionDetail) setSessionDetail(await cashApi.sessionReport(sessionDetail.id));
      loadSessions();
    } catch (e) {
      setError(getApiError(e));
    }
  };

  const lowStock = stock.filter((s) => s.quantity <= s.alertThreshold);

  const openCreate = (t: CrudTab) => {
    setModal(t);
    setEditing(null);
    setIngredients([]);
    setVariants([]);
    if (t === 'stock') setForm({ name: '', quantity: 0, unit: 'kg', unitCost: 0, alertThreshold: 10 });
    if (t === 'menu') setForm({ name: '', description: '', price: 0, priceType: 'fixe', priceMin: 0, priceMax: 0, category: 'Plat', isActive: true, imageUrl: '' });
    if (t === 'users') setForm({ email: '', displayName: '', password: '', role: 'caissier', readOnly: false });
  };

  const openEdit = (t: CrudTab, item: StockItem | Dish | MemberRow) => {
    setModal(t);
    setEditing(item);
    if (t === 'stock') {
      const s = item as StockItem;
      setForm({ name: s.name, quantity: s.quantity, unit: s.unit, unitCost: s.unitCost, alertThreshold: s.alertThreshold });
    }
    if (t === 'menu') {
      const d = item as Dish;
      setForm({ name: d.name, description: d.description ?? '', price: d.price, priceType: d.priceType ?? 'fixe', priceMin: d.priceMin ?? 0, priceMax: d.priceMax ?? 0, category: d.category ?? 'Plat', isActive: d.isActive, imageUrl: d.imageUrl ?? '' });
      setIngredients(d.ingredients.map((i) => ({ stockItemId: i.stockItemId, quantityNeeded: i.quantityNeeded })));
      setVariants(
        (d.variants ?? []).map((v) => ({
          name: v.name,
          price: v.price,
          ingredients: v.ingredients.map((i) => ({ stockItemId: i.stockItemId, quantityNeeded: i.quantityNeeded })),
        }))
      );
    }
    if (t === 'users') {
      const u = item as MemberRow;
      setForm({ email: u.email, displayName: u.displayName ?? '', password: '', role: u.role, readOnly: u.readOnly });
    }
  };

  const closeModal = () => {
    setModal(null);
    setEditing(null);
    setForm({});
    setIngredients([]);
    setVariants([]);
  };

  const submitModal = async () => {
    setError('');
    try {
      if (modal === 'stock') {
        const payload = {
          name: String(form.name),
          quantity: Number(form.quantity),
          unit: String(form.unit),
          unitCost: Number(form.unitCost) || 0,
          alertThreshold: Number(form.alertThreshold),
        };
        if (editing) await stockApi.update((editing as StockItem).id, payload);
        else await stockApi.create(payload);
        await loadStock();
      } else if (modal === 'menu') {
        const isLibre = form.priceType === 'libre';
        const payload = {
          name: String(form.name),
          description: String(form.description),
          price: Number(form.price),
          priceType: (isLibre ? 'libre' : 'fixe') as 'fixe' | 'libre',
          priceMin: isLibre ? Number(form.priceMin) || 0 : undefined,
          priceMax: isLibre ? Number(form.priceMax) || 0 : undefined,
          category: String(form.category),
          isActive: Boolean(form.isActive),
          imageUrl: form.imageUrl !== undefined ? String(form.imageUrl ?? '') : undefined,
          ingredients: ingredients.filter((i) => i.stockItemId && i.quantityNeeded > 0),
          // Variantes autorisées dans les deux modes. En libre, le prix est omis ; en fixe, il est requis.
          variants: variants
            .filter((v) => v.name.trim())
            .map((v) => ({
              name: v.name.trim(),
              ...(isLibre ? {} : { price: v.price !== null && v.price !== undefined ? Number(v.price) : undefined }),
              ingredients: v.ingredients.filter((i) => i.stockItemId && i.quantityNeeded > 0),
            })),
        };
        if (editing) await dishApi.update((editing as Dish).id, payload);
        else await dishApi.create(payload);
        await loadDishes();
      } else if (modal === 'users') {
        if (editing) {
          const u = editing as MemberRow;
          const payload: { role?: Role; password?: string; displayName?: string; readOnly?: boolean } = {
            role: form.role as Role,
            displayName: form.displayName ? String(form.displayName) : undefined,
            readOnly: Boolean(form.readOnly),
          };
          if (form.password) payload.password = String(form.password);
          await userApi.update(u.membershipId, payload);
        } else {
          await userApi.create({
            email: String(form.email),
            password: String(form.password),
            role: form.role as Role,
            displayName: form.displayName ? String(form.displayName) : undefined,
            readOnly: Boolean(form.readOnly),
          });
        }
        await loadUsers();
      }
      closeModal();
    } catch (e) {
      setError(getApiError(e));
    }
  };

  const addStockQuantity = async (item: StockItem) => {
    const input = window.prompt(`Quantité à ajouter à "${item.name}" (${item.unit}) :`);
    if (!input) return;
    const qty = Number(input);
    if (!qty || qty <= 0) return;
    try {
      await stockApi.addQuantity(item.id, qty);
      await loadStock();
    } catch (e) {
      setError(getApiError(e));
    }
  };

  const remove = async (t: CrudTab, id: number) => {
    if (!window.confirm('Confirmer la suppression ?')) return;
    try {
      if (t === 'stock') { await stockApi.remove(id); await loadStock(); }
      if (t === 'menu') { await dishApi.remove(id); await loadDishes(); }
      // For users, `id` is passed as membershipId from the table row
      if (t === 'users') { await userApi.remove(id); await loadUsers(); }
    } catch (e) {
      setError(getApiError(e));
    }
  };

  const toggleDish = async (id: number) => {
    try { await dishApi.toggle(id); await loadDishes(); } catch (e) { setError(getApiError(e)); }
  };
  const toggleUser = async (membershipId: number) => {
    try { await userApi.toggle(membershipId); await loadUsers(); } catch (e) { setError(getApiError(e)); }
  };

  const s = search.toLowerCase();
  const filteredStock = useMemo(() => stock.filter((i) => i.name.toLowerCase().includes(s)), [stock, s]);
  const filteredDishes = useMemo(
    () => dishes.filter((d) => d.name.toLowerCase().includes(s) || (d.category ?? '').toLowerCase().includes(s)),
    [dishes, s]
  );
  const filteredUsers = useMemo(
    () => users.filter((u) =>
      (u.displayName ?? u.email).toLowerCase().includes(s) ||
      u.email.toLowerCase().includes(s) ||
      u.role.toLowerCase().includes(s)
    ),
    [users, s]
  );

  const isOwnerOrAdmin = currentRole === 'propriétaire' || currentRole === 'administrateur';

  const ALL_TABS: { id: Tab; label: string; icon: typeof Package; ownerOnly?: boolean }[] = [
    { id: 'stock', label: 'Stock', icon: Package },
    { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
    { id: 'users', label: 'Utilisateurs', icon: Users },
    { id: 'employes', label: 'Employés', icon: Briefcase },
    { id: 'depenses', label: 'Dépenses', icon: Wallet },
    { id: 'fournisseurs', label: 'Fournisseurs', icon: Truck },
    { id: 'inventaire', label: 'Inventaire', icon: ClipboardCheck },
    { id: 'promotions', label: 'Promotions', icon: Tag },
    { id: 'tables', label: 'Tables', icon: LayoutGrid },
    { id: 'caisse', label: 'Caisse', icon: Banknote },
    { id: 'journal', label: "Journal d'actions", icon: ClipboardList },
    { id: 'parametres', label: 'Paramètres', icon: Settings, ownerOnly: true },
    { id: 'personnalisation', label: 'Personnalisation', icon: Palette, ownerOnly: true },
    { id: 'referencement', label: 'Référencement', icon: Globe, ownerOnly: true },
  ];

  const TABS = ALL_TABS.filter((t) => !t.ownerOnly || isOwnerOrAdmin);

  const isCrudTab = tab === 'stock' || tab === 'menu' || tab === 'users';

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-black text-neutral-200 max-w-7xl mx-auto p-4">
      <div className="bg-gradient-to-r from-neutral-950 to-neutral-900/40 border border-neutral-800 ring-1 ring-white/5 rounded-2xl p-4 mb-4">
        <h1 className="text-xl font-bold text-neutral-100">Administration</h1>
      </div>

      {lowStock.length > 0 && (
        <div className="bg-rose-500/10 border-l-4 border-rose-500 rounded-r-lg p-4 mb-4">
          <div className="flex items-center gap-2 text-rose-300 font-semibold">
            <AlertTriangle className="w-5 h-5" />
            {lowStock.length} article(s) en dessous du seuil d'alerte
          </div>
          <div className="text-sm text-rose-400 mt-1">
            {lowStock.map((i) => `${i.name} (${i.quantity} ${i.unit})`).join(', ')}
          </div>
        </div>
      )}

      {/* Mobile : menu déroulant compact (une seule ligne). Une barre de 14 onglets en flex-wrap
          sticky s'enroulait sur plusieurs lignes et obstruait l'écran quand on manipulait. */}
      <div className="sm:hidden mb-4 sticky top-16 bg-neutral-900 py-2 z-30">
        <select
          value={tab}
          onChange={(e) => setTab(e.target.value as Tab)}
          className="w-full bg-neutral-950 border border-neutral-700 text-neutral-100 rounded-lg px-3 py-2.5 font-medium focus:outline-none focus:border-gold-400/60"
        >
          {TABS.map((t) => (
            <option key={t.id} value={t.id}>{t.label}</option>
          ))}
        </select>
      </div>
      {/* Tablette / desktop : barre d'onglets. */}
      <div className="hidden sm:flex flex-wrap gap-2 mb-4 sticky top-16 bg-neutral-900 py-2 z-30">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium ${
              tab === t.id ? 'bg-gold-400 text-black' : 'bg-neutral-950 text-neutral-200'
            }`}
          >
            <t.icon className="w-5 h-5" />
            {t.label}
          </button>
        ))}
      </div>

      {error && <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-lg p-3 mb-4 text-sm">{error}</div>}

      {isCrudTab && (
        <div className="flex justify-between items-center mb-4 gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher..."
              className="w-full pl-9 pr-3 py-2 bg-neutral-900 border border-neutral-700 rounded-lg text-neutral-100 placeholder-neutral-500 outline-none focus:ring-2 focus:ring-gold-400/60 focus:border-gold-400"
            />
          </div>
          <button
            onClick={() => openCreate(tab as CrudTab)}
            className="flex items-center gap-2 bg-gold-400 hover:bg-gold-300 text-black px-4 py-2 rounded-lg font-medium"
          >
            <Plus className="w-5 h-5" /> Ajouter
          </button>
        </div>
      )}

      {/* STOCK */}
      {tab === 'stock' && (
        <div className="bg-neutral-950 rounded-xl shadow overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-neutral-900 text-neutral-300">
              <tr>
                <th className="text-left p-3">Article</th>
                <th className="text-left p-3">Quantité</th>
                <th className="text-left p-3">Unité</th>
                <th className="text-right p-3">Prix d'achat</th>
                <th className="text-left p-3">Seuil</th>
                <th className="text-left p-3">Statut</th>
                <th className="text-right p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredStock.map((item) => {
                const low = item.quantity <= item.alertThreshold;
                return (
                  <tr key={item.id} className="border-t hover:bg-neutral-900">
                    <td className="p-3 font-medium">{item.name}</td>
                    <td className={`p-3 font-bold ${low ? 'text-rose-400' : 'text-emerald-400'}`}>{item.quantity}</td>
                    <td className="p-3">{item.unit}</td>
                    <td className="p-3 text-right whitespace-nowrap text-neutral-300">
                      {item.unitCost ? `${formatFCFA(item.unitCost)}/${item.unit}` : '—'}
                    </td>
                    <td className="p-3">{item.alertThreshold}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs ${low ? 'bg-rose-500/15 text-rose-300' : 'bg-emerald-500/15 text-emerald-300'}`}>
                        {low ? 'Stock faible' : 'OK'}
                      </span>
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <button onClick={() => addStockQuantity(item)} className="p-1.5 text-emerald-400 hover:bg-emerald-500/10 rounded" title="Ajouter du stock">
                        <Plus className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => { setLossItem(item); setLossQty(''); setLossCause('casse'); setLossNote(''); setError(''); }}
                        className="p-1.5 text-orange-400 hover:bg-orange-500/10 rounded"
                        title="Déclarer une perte"
                      >
                        <TriangleAlert className="w-4 h-4" />
                      </button>
                      <button onClick={() => openEdit('stock', item)} className="p-1.5 text-gold-400 hover:bg-neutral-800 rounded">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => remove('stock', item.id)} className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* MENU */}
      {tab === 'menu' && (
        <div className="space-y-3">
          {filteredDishes.map((dish) => (
            <div key={dish.id} className="bg-neutral-950 rounded-xl shadow p-4">
              <div className="flex justify-between items-start gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-xl font-bold">{dish.name}</h3>
                    <span className="text-xs bg-neutral-800 px-2 py-0.5 rounded-full">{dish.category}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${dish.isActive ? 'bg-emerald-500/15 text-emerald-300' : 'bg-neutral-800 text-neutral-300'}`}>
                      {dish.isActive ? 'Actif' : 'Inactif'}
                    </span>
                  </div>
                  <p className="text-neutral-400 text-sm mt-1">{dish.description}</p>
                  {dish.priceType === 'libre' ? (
                    <p className="text-2xl font-bold text-gold-400 mt-1">
                      Prix libre
                      <span className="ml-2 text-sm font-normal text-neutral-400">
                        {formatFCFA(dish.priceMin ?? 0)} – {formatFCFA(dish.priceMax ?? 0)}
                      </span>
                    </p>
                  ) : (
                    <p className="text-2xl font-bold text-gold-400 mt-1">{formatFCFA(dish.price)}</p>
                  )}
                  {dish.priceType !== 'libre' && (!dish.variants || dish.variants.length === 0) && (() => {
                    const cost = dish.costPrice ?? 0;
                    const margin = dish.price - cost;
                    const pct = dish.price ? Math.round((margin / dish.price) * 100) : 0;
                    const color = pct >= 60 ? 'text-emerald-400' : pct >= 40 ? 'text-gold-400' : 'text-rose-400';
                    return (
                      <p className="text-sm mt-1">
                        <span className="text-neutral-400">Coût {formatFCFA(cost)}</span>
                        <span className="mx-1 text-neutral-600">·</span>
                        <span className={color}>Marge {formatFCFA(margin)} ({pct}%)</span>
                      </p>
                    );
                  })()}
                  {dish.priceType === 'libre' && (dish.costPrice ?? 0) > 0 && (
                    <p className="text-sm mt-1 text-neutral-400">Coût de revient {formatFCFA(dish.costPrice ?? 0)}</p>
                  )}
                </div>
                <div className="flex gap-1">
                  <button onClick={() => toggleDish(dish.id)} className="p-1.5 text-neutral-300 hover:bg-neutral-800 rounded">
                    {dish.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                  <button onClick={() => openEdit('menu', dish)} className="p-1.5 text-gold-400 hover:bg-neutral-800 rounded">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => remove('menu', dish.id)} className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <button
                onClick={() => setExpandedDish(expandedDish === dish.id ? null : dish.id)}
                className="flex items-center gap-1 text-sm text-neutral-400 mt-2"
              >
                {expandedDish === dish.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                Ingrédients ({dish.ingredients.length})
              </button>
              {expandedDish === dish.id && (
                <div className="bg-neutral-900 rounded-lg p-3 mt-2 text-sm space-y-1">
                  {dish.ingredients.length === 0 && <p className="text-neutral-500">Aucun ingrédient</p>}
                  {dish.ingredients.map((ing) => (
                    <div key={ing.id} className="flex justify-between">
                      <span>{ing.stockItem.name}</span>
                      <span className="text-neutral-400">
                        {ing.quantityNeeded} {ing.stockItem.unit}
                        {ing.stockItem.unitCost ? ` · ${formatFCFA(Math.round(ing.quantityNeeded * ing.stockItem.unitCost))}` : ''}
                      </span>
                    </div>
                  ))}
                  {dish.variants && dish.variants.length > 0 ? (
                    <div className="border-t border-neutral-800 mt-2 pt-2 space-y-1">
                      {dish.variants.map((v) => {
                        const cost = v.costPrice ?? 0;
                        const pct = v.price ? Math.round(((v.price - cost) / v.price) * 100) : 0;
                        return (
                          <div key={v.id} className="flex justify-between">
                            <span className="text-neutral-300">{v.name}</span>
                            <span className="text-neutral-400">
                              Coût {formatFCFA(cost)} · Vente {v.price != null ? formatFCFA(v.price) : 'prix libre'} · Marge {pct}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="border-t border-neutral-800 mt-2 pt-2 flex justify-between font-medium">
                      <span className="text-neutral-300">Coût de revient</span>
                      <span className="text-gold-400">{formatFCFA(dish.costPrice ?? 0)}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* USERS (membres) */}
      {tab === 'users' && (
        <>
          <div className="bg-neutral-950 rounded-xl shadow overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-neutral-900 text-neutral-300">
                <tr>
                  <th className="text-left p-3">Nom / Email</th>
                  <th className="text-left p-3">Email</th>
                  <th className="text-left p-3">Rôle</th>
                  <th className="text-left p-3">Statut</th>
                  <th className="text-left p-3">Dernière connexion</th>
                  <th className="text-right p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => (
                  <tr key={u.membershipId} className="border-t hover:bg-neutral-900">
                    <td className="p-3 font-medium">{u.displayName ?? u.email}</td>
                    <td className="p-3 text-neutral-400">{u.email}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs capitalize ${ROLE_BADGE[u.role] ?? 'bg-neutral-800'}`}>{u.role}</span>
                      {u.readOnly && (
                        <span className="ml-1 px-2 py-0.5 rounded-full text-xs bg-sky-500/15 text-sky-300 inline-flex items-center gap-1"><Eye className="w-3 h-3" /> Lecture</span>
                      )}
                    </td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs ${u.isActive ? 'bg-emerald-500/15 text-emerald-300' : 'bg-neutral-800 text-neutral-300'}`}>
                        {u.isActive ? 'Actif' : 'Inactif'}
                      </span>
                    </td>
                    <td className="p-3 text-neutral-400">{u.lastLogin ? formatDateTime(u.lastLogin) : '—'}</td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <button onClick={() => toggleUser(u.membershipId)} className="p-1.5 text-neutral-300 hover:bg-neutral-800 rounded">
                        {u.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                      <button onClick={() => openEdit('users', u)} className="p-1.5 text-gold-400 hover:bg-neutral-800 rounded">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => remove('users', u.membershipId)} className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PendingInvitations />
        </>
      )}

      {/* CAISSE : historique des sessions + écarts */}
      {tab === 'caisse' && (
        <div className="bg-neutral-950 rounded-xl shadow overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-neutral-900 text-neutral-300">
              <tr>
                <th className="text-left p-3">Caissier</th>
                <th className="text-left p-3">Ouverture</th>
                <th className="text-left p-3">Fermeture</th>
                <th className="text-right p-3">Fond</th>
                <th className="text-right p-3">Théorique</th>
                <th className="text-right p-3">Compté</th>
                <th className="text-right p-3">Écart</th>
                <th className="text-left p-3">Statut</th>
                <th className="text-right p-3"></th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id} className="border-t hover:bg-neutral-900">
                  <td className="p-3 font-medium">{s.cashier?.displayName ?? `#${s.cashierId}`}</td>
                  <td className="p-3 text-neutral-400">{formatDateTime(s.openedAt)}</td>
                  <td className="p-3 text-neutral-400">{s.closedAt ? formatDateTime(s.closedAt) : '—'}</td>
                  <td className="p-3 text-right">{formatFCFA(s.openingFloat)}</td>
                  <td className="p-3 text-right">{s.expectedCash != null ? formatFCFA(s.expectedCash) : '—'}</td>
                  <td className="p-3 text-right">{s.countedCash != null ? formatFCFA(s.countedCash) : '—'}</td>
                  <td
                    className={`p-3 text-right font-semibold ${
                      s.discrepancy == null ? 'text-neutral-500' : s.discrepancy === 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {s.discrepancy != null ? `${s.discrepancy > 0 ? '+' : ''}${formatFCFA(s.discrepancy)}` : '—'}
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs ${
                        s.status === 'ouverte' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-neutral-800 text-neutral-300'
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <button onClick={() => openSessionDetail(s.id)} className="text-gold-400 hover:underline text-xs">
                      Détails
                    </button>
                  </td>
                </tr>
              ))}
              {sessions.length === 0 && (
                <tr>
                  <td colSpan={9} className="p-6 text-center text-neutral-500">
                    Aucune session de caisse enregistrée
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* JOURNAL D'ACTIONS */}
      {tab === 'journal' && (
        <div className="bg-neutral-950 rounded-xl shadow overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-neutral-900 text-neutral-300">
              <tr>
                <th className="text-left p-3">Date</th>
                <th className="text-left p-3">Action</th>
                <th className="text-left p-3">Utilisateur</th>
                <th className="text-left p-3">Cible</th>
                <th className="text-left p-3">Détails</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((log) => (
                <tr key={log.id} className="border-t hover:bg-neutral-900 align-top">
                  <td className="p-3 text-neutral-400 whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs ${AUDIT_BADGE[log.action] ?? 'bg-neutral-800 text-neutral-200'}`}>
                      {AUDIT_LABEL[log.action] ?? log.action}
                    </span>
                  </td>
                  <td className="p-3">{log.user?.displayName ?? 'Système'}</td>
                  <td className="p-3 text-neutral-400">
                    {log.entityType}
                    {log.entityId ? ` #${log.entityId}` : ''}
                  </td>
                  <td className="p-3 text-neutral-400 text-xs">{formatAuditDetails(log.details)}</td>
                </tr>
              ))}
              {auditLogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-neutral-500">
                    Aucune action enregistrée
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* FOURNISSEURS */}
      {tab === 'employes' && <EmployeesTab />}

      {tab === 'depenses' && <ExpensesTab />}

      {tab === 'fournisseurs' && <SuppliersTab />}

      {/* INVENTAIRE */}
      {tab === 'inventaire' && <InventoryTab />}

      {/* PROMOTIONS */}
      {tab === 'promotions' && <PromotionsTab />}

      {/* TABLES */}
      {tab === 'tables' && <TablesTab />}

      {/* PARAMÈTRES */}
      {tab === 'parametres' && <ParametresTab />}

      {/* PERSONNALISATION */}
      {tab === 'personnalisation' && <BrandingTab />}

      {/* REFERENCEMENT */}
      {tab === 'referencement' && <CatalogTab />}

      {/* MODAL PERTE */}
      {lossItem && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-neutral-950 border border-neutral-800 ring-1 ring-white/10 rounded-2xl shadow-2xl shadow-black/60 w-full max-w-sm p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold flex items-center gap-2 text-neutral-100">
                <TriangleAlert className="w-5 h-5 text-orange-400" /> Déclarer une perte
              </h3>
              <button onClick={() => setLossItem(null)} className="text-neutral-500 hover:text-neutral-300">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-neutral-400 mb-3">
              {lossItem.name} — stock actuel : <strong className="text-neutral-200">{lossItem.quantity} {lossItem.unit}</strong>
            </p>
            <label className="block text-sm text-neutral-400 mb-1">Quantité perdue ({lossItem.unit})</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={lossQty}
              onChange={(e) => setLossQty(e.target.value)}
              className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-neutral-100 placeholder-neutral-500 outline-none focus:ring-2 focus:ring-gold-400/60 focus:border-gold-400 mb-3"
              placeholder="0"
              autoFocus
            />
            <label className="block text-sm text-neutral-400 mb-1">Cause</label>
            <select
              value={lossCause}
              onChange={(e) => setLossCause(e.target.value)}
              className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-neutral-100 outline-none focus:ring-2 focus:ring-gold-400/60 focus:border-gold-400 mb-3"
            >
              {LOSS_CAUSES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
            <input
              value={lossNote}
              onChange={(e) => setLossNote(e.target.value)}
              placeholder="Note (optionnel)"
              className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-neutral-100 placeholder-neutral-500 outline-none focus:ring-2 focus:ring-gold-400/60 focus:border-gold-400 mb-4"
            />
            <button
              onClick={submitLoss}
              className="w-full bg-orange-500 hover:bg-orange-400 text-black font-bold py-2.5 rounded-xl transition"
            >
              Enregistrer la perte
            </button>
          </div>
        </div>
      )}

      {/* DETAIL SESSION DE CAISSE */}
      {sessionDetail && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-neutral-950 rounded-2xl shadow-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Banknote className="w-5 h-5 text-emerald-400" /> Session #{sessionDetail.id}
              </h3>
              <button onClick={() => setSessionDetail(null)} className="text-neutral-500 hover:text-neutral-300">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-sm mb-4">
              <Info label="Caissier" value={sessionDetail.cashier?.displayName ?? '—'} />
              <Info label="Statut" value={sessionDetail.status} />
              <Info label="Ouverte" value={formatDateTime(sessionDetail.openedAt)} />
              <Info label="Fermée" value={sessionDetail.closedAt ? formatDateTime(sessionDetail.closedAt) : '—'} />
              <Info label="Fond de caisse" value={formatFCFA(sessionDetail.openingFloat)} />
              <Info label="Total théorique" value={formatFCFA(sessionDetail.expectedCash ?? 0)} />
              <Info label="Réel compté" value={sessionDetail.countedCash != null ? formatFCFA(sessionDetail.countedCash) : '—'} />
              <Info
                label="Écart"
                value={sessionDetail.discrepancy != null ? `${sessionDetail.discrepancy > 0 ? '+' : ''}${formatFCFA(sessionDetail.discrepancy)}` : '—'}
              />
            </div>
            {sessionDetail.discrepancyReason && (
              <div className="bg-gold-400/10 border border-gold-400/30 rounded-lg p-2 text-sm mb-4">
                <span className="font-medium text-gold-300">Justification écart : </span>
                {sessionDetail.discrepancyReason}
              </div>
            )}

            {sessionDetail.salesByMethod && sessionDetail.salesByMethod.length > 0 && (
              <div className="mb-4">
                <h4 className="text-sm font-semibold text-neutral-200 mb-1">Ventes par moyen de paiement</h4>
                <div className="space-y-1 text-sm">
                  {sessionDetail.salesByMethod.map((m) => (
                    <div key={m.method} className="flex justify-between">
                      <span className="capitalize text-neutral-300">
                        {m.method} ({m.count})
                      </span>
                      <span>{formatFCFA(m.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <h4 className="text-sm font-semibold text-neutral-200 mb-1">Encaissements ({sessionDetail.orders?.length ?? 0})</h4>
            <div className="space-y-1">
              {(sessionDetail.orders ?? []).map((o) => (
                <div
                  key={o.id}
                  className="flex items-center gap-2 bg-neutral-900 rounded-lg p-2 text-sm"
                >
                  <span className="font-medium">{o.orderNumber}</span>
                  <span className="text-neutral-400 capitalize">{o.paymentMethod ?? ''}</span>
                  <span className="ml-auto">{formatFCFA(o.finalTotal)}</span>
                  {o.isRefunded ? (
                    <span className="text-xs bg-rose-500/15 text-rose-300 px-2 py-0.5 rounded-full">Remboursé</span>
                  ) : (
                    <button
                      onClick={() => refundOrder(o.id)}
                      className="flex items-center gap-1 text-xs text-rose-400 hover:bg-rose-500/10 px-2 py-1 rounded"
                      title="Rembourser"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Rembourser
                    </button>
                  )}
                </div>
              ))}
              {(sessionDetail.orders ?? []).length === 0 && (
                <p className="text-neutral-500 text-sm">Aucun encaissement</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL */}
      {modal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-neutral-950 rounded-2xl shadow-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">
                {editing ? 'Modifier' : 'Ajouter'} {modal === 'stock' ? 'un article' : modal === 'menu' ? 'un plat' : 'un utilisateur'}
              </h3>
              <button onClick={closeModal} className="text-neutral-500 hover:text-neutral-300">
                <X className="w-5 h-5" />
              </button>
            </div>

            {modal === 'stock' && (
              <div className="space-y-3">
                <Field label="Nom de l'article">
                  <input className="input" value={String(form.name ?? '')} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </Field>
                <Field label="Quantité">
                  <input type="number" className="input" value={Number(form.quantity ?? 0)} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
                </Field>
                <Field label="Unité">
                  <select className="input" value={String(form.unit ?? 'kg')} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
                    {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </Field>
                <Field label={`Prix d'achat (FCFA / ${String(form.unit ?? 'unité')})`}>
                  <input type="number" min="0" step="0.01" className="input" value={Number(form.unitCost ?? 0)} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} />
                  <p className="text-xs text-neutral-500 mt-1">Coût par unité, sert au calcul du coût de revient des plats.</p>
                </Field>
                <Field label="Seuil d'alerte">
                  <input type="number" className="input" value={Number(form.alertThreshold ?? 0)} onChange={(e) => setForm({ ...form, alertThreshold: e.target.value })} />
                </Field>
              </div>
            )}

            {modal === 'menu' && (
              <div className="space-y-3">
                <Field label="Nom du plat">
                  <input className="input" value={String(form.name ?? '')} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </Field>
                <Field label="Description">
                  <textarea className="input" value={String(form.description ?? '')} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </Field>
                <Field label={form.priceType === 'libre' ? 'Prix par défaut suggéré (FCFA)' : 'Prix (FCFA)'}>
                  <input type="number" className="input" value={Number(form.price ?? 0)} onChange={(e) => setForm({ ...form, price: e.target.value })} />
                </Field>
                <Field label="Type de prix">
                  <select className="input" value={String(form.priceType ?? 'fixe')} onChange={(e) => setForm({ ...form, priceType: e.target.value })}>
                    <option value="fixe">Prix fixe</option>
                    <option value="libre">Prix libre (le caissier saisit entre min et max)</option>
                  </select>
                </Field>
                {form.priceType === 'libre' && (
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Prix minimum (FCFA)">
                      <input type="number" className="input" value={Number(form.priceMin ?? 0)} onChange={(e) => setForm({ ...form, priceMin: e.target.value })} />
                    </Field>
                    <Field label="Prix maximum (FCFA)">
                      <input type="number" className="input" value={Number(form.priceMax ?? 0)} onChange={(e) => setForm({ ...form, priceMax: e.target.value })} />
                    </Field>
                  </div>
                )}
                <Field label="Catégorie">
                  <select className="input" value={String(form.category ?? 'Plat')} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="Photo (optionnel)">
                  <div className="flex items-center gap-3">
                    {form.imageUrl ? (
                      <img src={String(form.imageUrl)} alt="" className="w-16 h-16 rounded-lg object-cover border border-neutral-700" />
                    ) : (
                      <span className="w-16 h-16 rounded-lg border border-dashed border-neutral-700 flex items-center justify-center text-neutral-600">
                        <ImagePlus className="w-6 h-6" />
                      </span>
                    )}
                    <div className="flex flex-col gap-1">
                      <label className="text-xs bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-100 px-3 py-1.5 rounded-lg cursor-pointer w-fit">
                        {form.imageUrl ? 'Changer la photo' : 'Choisir une photo'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            try {
                              const dataUrl = await compressImage(file);
                              setForm((f) => ({ ...f, imageUrl: dataUrl }));
                            } catch {
                              setError('Image invalide');
                            }
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {form.imageUrl ? (
                        <button type="button" onClick={() => setForm({ ...form, imageUrl: '' })} className="text-xs text-rose-400 w-fit">
                          Retirer
                        </button>
                      ) : null}
                    </div>
                  </div>
                </Field>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={Boolean(form.isActive)} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
                  Actif
                </label>
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-sm font-medium text-neutral-200">Recette (ingrédients)</span>
                    <button
                      type="button"
                      onClick={() => setIngredients([...ingredients, { stockItemId: stock[0]?.id ?? 0, quantityNeeded: 0 }])}
                      className="text-xs text-gold-400"
                    >
                      + Ajouter
                    </button>
                  </div>
                  <div className="space-y-2">
                    {ingredients.map((ing, idx) => (
                      <div key={idx} className="flex gap-2 items-center">
                        <select
                          className="input flex-1"
                          value={ing.stockItemId}
                          onChange={(e) => {
                            const next = [...ingredients];
                            next[idx] = { ...ing, stockItemId: Number(e.target.value) };
                            setIngredients(next);
                          }}
                        >
                          {stock.map((st) => <option key={st.id} value={st.id}>{st.name} ({st.unit})</option>)}
                        </select>
                        <input
                          type="number"
                          step="0.01"
                          className="input w-24"
                          value={ing.quantityNeeded}
                          onChange={(e) => {
                            const next = [...ingredients];
                            next[idx] = { ...ing, quantityNeeded: Number(e.target.value) };
                            setIngredients(next);
                          }}
                        />
                        <button type="button" onClick={() => setIngredients(ingredients.filter((_, i) => i !== idx))} className="text-red-500">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Déclinaisons / variantes (optionnel) — toujours disponible (prix masqué en mode libre) */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-sm font-medium text-neutral-200">Déclinaisons (optionnel)</span>
                    <button
                      type="button"
                      onClick={() => setVariants([...variants, { name: '', price: form.priceType === 'libre' ? null : (Number(form.price) || 0), ingredients: [] }])}
                      className="text-xs text-gold-400"
                    >
                      + Variante
                    </button>
                  </div>
                  <p className="text-xs text-neutral-500 mb-2">
                    Ex. Petit / Grand. Si tu ajoutes des déclinaisons, le client choisit la variante à la caisse ;
                    {form.priceType === 'libre' ? ' chacune a sa recette (pas de prix propre — le prix est saisi en caisse).' : ' chacune a son prix et sa recette.'}
                  </p>
                  {form.priceType !== 'libre' && variants.some((v) => v.price === null || v.price === undefined) && (
                    <p className="text-xs text-amber-400 mb-2">
                      ⚠ Renseigner un prix pour chaque variante (mode fixe).
                    </p>
                  )}
                  <div className="space-y-3">
                    {variants.map((v, vi) => (
                      <div key={vi} className="border border-neutral-800 rounded-lg p-2 bg-neutral-900/50">
                        <div className="flex gap-2 items-center mb-2">
                          <input
                            className="input flex-1"
                            placeholder="Nom (ex. Grand)"
                            value={v.name}
                            onChange={(e) => {
                              const n = [...variants];
                              n[vi] = { ...v, name: e.target.value };
                              setVariants(n);
                            }}
                          />
                          {form.priceType !== 'libre' && (
                          <input
                            type="number"
                            className="input w-28"
                            placeholder="Prix"
                            value={v.price ?? ''}
                            onChange={(e) => {
                              const n = [...variants];
                              n[vi] = { ...v, price: Number(e.target.value) };
                              setVariants(n);
                            }}
                          />
                          )}
                          <button type="button" onClick={() => setVariants(variants.filter((_, i) => i !== vi))} className="text-rose-400">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-xs text-neutral-400">Recette de cette variante</span>
                          <button
                            type="button"
                            onClick={() => {
                              const n = [...variants];
                              n[vi] = { ...v, ingredients: [...v.ingredients, { stockItemId: stock[0]?.id ?? 0, quantityNeeded: 0 }] };
                              setVariants(n);
                            }}
                            className="text-xs text-gold-400"
                          >
                            + Ingrédient
                          </button>
                        </div>
                        <div className="space-y-2">
                          {v.ingredients.map((ing, ii) => (
                            <div key={ii} className="flex gap-2 items-center">
                              <select
                                className="input flex-1"
                                value={ing.stockItemId}
                                onChange={(e) => {
                                  const n = [...variants];
                                  const ings = [...v.ingredients];
                                  ings[ii] = { ...ing, stockItemId: Number(e.target.value) };
                                  n[vi] = { ...v, ingredients: ings };
                                  setVariants(n);
                                }}
                              >
                                {stock.map((st) => (
                                  <option key={st.id} value={st.id}>{st.name} ({st.unit})</option>
                                ))}
                              </select>
                              <input
                                type="number"
                                step="0.01"
                                className="input w-24"
                                value={ing.quantityNeeded}
                                onChange={(e) => {
                                  const n = [...variants];
                                  const ings = [...v.ingredients];
                                  ings[ii] = { ...ing, quantityNeeded: Number(e.target.value) };
                                  n[vi] = { ...v, ingredients: ings };
                                  setVariants(n);
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const n = [...variants];
                                  n[vi] = { ...v, ingredients: v.ingredients.filter((_, i) => i !== ii) };
                                  setVariants(n);
                                }}
                                className="text-rose-400"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                          {v.ingredients.length === 0 && (
                            <p className="text-xs text-neutral-600">Aucun ingrédient pour cette variante</p>
                          )}
                        </div>
                      </div>
                    ))}
                    {variants.length === 0 && (
                      <p className="text-xs text-neutral-600">Aucune déclinaison — le plat utilise son prix unique.</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {modal === 'users' && (
              <div className="space-y-3">
                {!editing && (
                  <Field label="Email">
                    <input type="email" className="input" value={String(form.email ?? '')} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="utilisateur@exemple.com" />
                  </Field>
                )}
                {editing && (
                  <Field label="Email">
                    <input type="email" className="input" value={String(form.email ?? '')} disabled readOnly />
                  </Field>
                )}
                <Field label="Nom affiché (optionnel)">
                  <input className="input" value={String(form.displayName ?? '')} onChange={(e) => setForm({ ...form, displayName: e.target.value })} placeholder="Prénom Nom" />
                </Field>
                {!editing && (
                  <Field label="Mot de passe">
                    <input type="password" className="input" value={String(form.password ?? '')} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                  </Field>
                )}
                {editing && (
                  <Field label="Nouveau mot de passe (optionnel)">
                    <input type="password" className="input" value={String(form.password ?? '')} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                  </Field>
                )}
                <Field label="Rôle">
                  <select className="input" value={String(form.role ?? 'caissier')} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                    <option value="propriétaire">Propriétaire</option>
                    <option value="administrateur">Administrateur</option>
                    <option value="caissier">Caissier</option>
                    <option value="cuisinier">Cuisinier</option>
                    <option value="serveur">Serveur</option>
                  </select>
                </Field>
                {/* Lecture seule : le membre consulte mais ne peut rien modifier. Non applicable au propriétaire. */}
                {form.role !== 'propriétaire' && (
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={Boolean(form.readOnly)}
                      onChange={(e) => setForm({ ...form, readOnly: e.target.checked })}
                    />
                    <span className="text-sm text-neutral-200">
                      Accès en <b>lecture seule</b>
                      <span className="block text-xs text-neutral-400">Consultation des écrans et rapports uniquement — aucune action de modification.</span>
                    </span>
                  </label>
                )}
                {!editing && <p className="text-xs text-neutral-400">Le mot de passe sera hashé.</p>}
              </div>
            )}

            <div className="flex gap-3 mt-5">
              <button onClick={closeModal} className="flex-1 py-2.5 border rounded-lg font-medium">
                Annuler
              </button>
              <button onClick={submitModal} className="flex-1 py-2.5 bg-gold-400 text-black rounded-lg font-medium">
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PendingInvitations() {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ email: '', role: 'serveur' as Role });
  const [busy, setBusy] = useState(false);
  const [createdLink, setCreatedLink] = useState<{ url: string; email: string } | null>(null);

  const load = () => invitationApi.list().then((all) => setInvitations(all.filter((i) => i.status === 'pending')))
    .catch((e) => setError(getApiError(e)));
  useEffect(() => { load(); }, []);

  const submit = async () => {
    if (!form.email.trim()) { setError('Email requis'); return; }
    setBusy(true);
    try {
      const inv = await invitationApi.create(form.email.trim(), form.role);
      setCreatedLink({ url: inv.url!, email: form.email });
      setForm({ email: '', role: 'serveur' });
      load();
    } catch (e) { setError(getApiError(e)); } finally { setBusy(false); setModal(false); }
  };

  const revoke = async (id: number) => {
    if (!window.confirm('Révoquer cette invitation ?')) return;
    try {
      await invitationApi.revoke(id);
      load();
    } catch (e) {
      setError(getApiError(e));
    }
  };

  const copy = async (url: string) => {
    await navigator.clipboard.writeText(url);
  };

  const wa = (url: string) =>
    `https://wa.me/?text=${encodeURIComponent(`Bonjour, je vous invite à rejoindre mon restaurant sur la plateforme : ${url}`)}`;

  return (
    <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-5 mt-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-neutral-100">Invitations en attente ({invitations.length})</h3>
        <button onClick={() => setModal(true)} className="bg-gold-400 hover:bg-gold-300 text-black font-bold px-3 py-1.5 rounded-lg text-sm">
          + Inviter un membre
        </button>
      </div>
      {error && <div className="text-rose-400 text-sm mb-2">{error}</div>}
      {invitations.length === 0 ? (
        <p className="text-neutral-500 text-sm">Aucune invitation en attente.</p>
      ) : (
        <ul className="divide-y divide-neutral-800">
          {invitations.map((inv) => (
            <li key={inv.id} className="py-2 flex flex-wrap items-center gap-2 text-sm">
              <span className="flex-1 min-w-0 truncate text-neutral-200">{inv.email}</span>
              <span className="text-xs px-2 py-0.5 rounded bg-neutral-800 text-neutral-300">{inv.role}</span>
              <span className="text-xs text-neutral-500">Expire le {new Date(inv.expiresAt).toLocaleDateString('fr-FR')}</span>
              <button onClick={() => copy(`${window.location.origin}/invite/${inv.token}`)} className="text-xs px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200">📋 Copier</button>
              <a href={wa(`${window.location.origin}/invite/${inv.token}`)} target="_blank" rel="noreferrer" className="text-xs px-2 py-1 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">WhatsApp</a>
              <button onClick={() => revoke(inv.id)} className="text-xs px-2 py-1 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">Révoquer</button>
            </li>
          ))}
        </ul>
      )}

      {modal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => !busy && setModal(false)}>
          <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-neutral-100 mb-3">Inviter un membre</h3>
            <label className="block text-sm text-neutral-300 mb-1">Email</label>
            <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} type="email" placeholder="alice@exemple.com"
              className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-neutral-100 mb-3" />
            <label className="block text-sm text-neutral-300 mb-1">Rôle</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
              className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-neutral-100 mb-4">
              <option value="serveur">Serveur</option>
              <option value="cuisinier">Cuisinier</option>
              <option value="caissier">Caissier</option>
              <option value="administrateur">Administrateur</option>
            </select>
            <div className="flex justify-end gap-2">
              <button onClick={() => setModal(false)} disabled={busy} className="px-3 py-2 rounded-lg text-neutral-300">Annuler</button>
              <button onClick={submit} disabled={busy} className="px-4 py-2 rounded-lg bg-gold-400 text-black font-bold">{busy ? '…' : 'Créer le lien'}</button>
            </div>
          </div>
        </div>
      )}

      {createdLink && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => setCreatedLink(null)}>
          <div className="bg-neutral-950 border border-emerald-500/30 rounded-2xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-emerald-300 mb-2">Lien créé pour {createdLink.email}</h3>
            <p className="text-neutral-400 text-sm mb-3">Partagez ce lien (valide 7 jours) :</p>
            <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-2 text-xs text-neutral-200 break-all mb-3">{createdLink.url}</div>
            <div className="flex gap-2">
              <button onClick={() => copy(createdLink.url)} className="flex-1 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 px-3 py-2 rounded-lg text-sm">📋 Copier</button>
              <a href={wa(createdLink.url)} target="_blank" rel="noreferrer" className="flex-1 text-center bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-3 py-2 rounded-lg text-sm">WhatsApp</a>
            </div>
            <button onClick={() => setCreatedLink(null)} className="w-full mt-3 px-3 py-2 rounded-lg text-neutral-400">Fermer</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-neutral-200 mb-1">{label}</label>
      {children}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-neutral-400">{label}</div>
      <div className="font-medium text-neutral-100 capitalize">{value}</div>
    </div>
  );
}

// Résumé lisible du champ JSON details d'une entrée d'audit.
function formatAuditDetails(details?: Record<string, unknown> | null): string {
  if (!details) return '—';
  const parts: string[] = [];
  if (details.orderNumber) parts.push(String(details.orderNumber));
  if (details.tableName) parts.push(`Table ${details.tableName}`);
  if (details.amount != null) parts.push(`${details.amount} FCFA`);
  if (details.method) parts.push(String(details.method));
  if (details.openingFloat != null) parts.push(`fond ${details.openingFloat} FCFA`);
  if (details.expectedCash != null) parts.push(`théorique ${details.expectedCash}`);
  if (details.countedCash != null) parts.push(`compté ${details.countedCash}`);
  if (details.discrepancy != null) parts.push(`écart ${details.discrepancy}`);
  if (details.discountAmount) parts.push(`-${details.discountAmount} FCFA`);
  if (details.discountPercent) parts.push(`-${details.discountPercent}%`);
  if (details.reason) parts.push(`« ${details.reason} »`);
  return parts.length ? parts.join(' · ') : '—';
}
