import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, ChefHat, Clock3, LogOut, MapPin, Minus, PackageCheck, Plus, ShoppingBag, ShoppingCart, Truck, UserRound, Utensils, X } from 'lucide-react';
import { customerApi, CustomerOrder, PublicCustomer, PublicDish, PublicRestaurant, publicRestaurantApi } from '../services/endpoints';
import { getApiError } from '../services/api';
import { formatFCFA } from '../utils/format';
import { hexToRgbChannels, shade } from '../utils/color';
import { readResetToken } from '../utils/phone';
import { ForgotPasswordForm, ResetPasswordDialog } from '../components/public/CustomerPasswordReset';

type Variant = PublicDish['variants'][number];
type CartItem = { key: string; dish: PublicDish; variant?: Variant; customPrice?: number; quantity: number };
const steps = ['commandée', 'en_cours', 'prête', 'en_livraison', 'livrée'] as const;
const labels: Record<string, string> = { commandée: 'Commande reçue', en_cours: 'En préparation', prête: 'Prête', en_livraison: 'En livraison', livrée: 'Livrée', annulée: 'Annulée' };

function unitPrice(item: CartItem) {
  if (item.dish.priceType === 'libre') return item.customPrice ?? item.dish.priceMin ?? item.dish.price;
  return item.variant?.price ?? item.dish.price;
}

function shownPrice(dish: PublicDish) {
  if (dish.priceType === 'libre') return `À partir de ${formatFCFA(dish.priceMin ?? dish.price)}`;
  const prices = dish.variants.map((v) => v.price).filter((v): v is number => v != null);
  return prices.length ? `À partir de ${formatFCFA(Math.min(...prices))}` : formatFCFA(dish.price);
}

function DishCard({ dish, quantities, onAdd }: { dish: PublicDish; quantities: Record<string, number>; onAdd: (dish: PublicDish, variant?: Variant) => void }) {
  const choices: (Variant | undefined)[] = dish.variants.length ? dish.variants : [undefined];
  const available = dish.variants.length ? dish.variants.some((v) => v.available) : dish.available;
  return <article className={`overflow-hidden border border-neutral-800 bg-neutral-950 ${available ? '' : 'opacity-50'}`}>
    <div className="relative aspect-[4/3] bg-neutral-900">
      {dish.imageUrl ? <img src={dish.imageUrl} alt={dish.name} className="h-full w-full object-cover" loading="lazy" /> : <div className="flex h-full items-center justify-center"><Utensils className="h-9 w-9 text-neutral-700" /></div>}
      {!available && <span className="absolute right-2 top-2 bg-red-950 px-2 py-1 text-xs font-semibold text-red-300">Épuisé</span>}
    </div>
    <div className="space-y-3 p-4">
      <div><h3 className="font-semibold text-white">{dish.name}</h3>{dish.description && <p className="mt-1 line-clamp-2 text-sm text-neutral-400">{dish.description}</p>}<p className="mt-2 text-sm font-bold text-gold-400">{shownPrice(dish)}</p></div>
      <div className="max-h-36 space-y-2 overflow-y-auto overscroll-contain pr-1">
        {choices.map((variant) => { const key = `${dish.id}:${variant?.id ?? 0}`; const enabled = variant ? variant.available : dish.available; const qty = quantities[key] ?? 0; return <button key={key} type="button" disabled={!enabled} onClick={() => onAdd(dish, variant)} className="flex min-h-10 w-full items-center justify-between border border-neutral-800 bg-neutral-900 px-3 py-2 text-left text-sm transition hover:border-gold-400 disabled:cursor-not-allowed">
          <span className="min-w-0 truncate text-neutral-200">{variant?.name ?? 'Ajouter'}</span><span className="ml-3 flex shrink-0 items-center gap-2 font-semibold text-gold-400">{variant?.price != null && formatFCFA(variant.price)}{qty > 0 ? <span className="bg-gold-400 px-2 py-0.5 text-xs text-black">{qty}</span> : <Plus className="h-4 w-4" />}</span>
        </button>; })}
      </div>
    </div>
  </article>;
}

function AccountForm({ slug, onAuthenticated }: { slug: string; onAuthenticated: (customer: PublicCustomer) => void }) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('register');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [form, setForm] = useState({ displayName: '', email: '', phone: '', password: '' });
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { const result = mode === 'register' ? await customerApi.register(slug, form) : await customerApi.login(slug, { email: form.email, password: form.password }); localStorage.setItem(customerApi.tokenKey(slug), result.token); onAuthenticated(result.customer); }
    catch (err) { setError(getApiError(err, 'Connexion impossible')); } finally { setBusy(false); }
  }
  if (mode === 'forgot') return <ForgotPasswordForm slug={slug} onBack={() => setMode('login')} />;
  return <div className="space-y-4">
    <div className="grid grid-cols-2 border border-neutral-800 p-1"><button type="button" onClick={() => setMode('register')} className={`py-2 text-sm font-semibold ${mode === 'register' ? 'bg-gold-400 text-black' : 'text-neutral-400'}`}>Créer mon compte</button><button type="button" onClick={() => setMode('login')} className={`py-2 text-sm font-semibold ${mode === 'login' ? 'bg-gold-400 text-black' : 'text-neutral-400'}`}>Me connecter</button></div>
    <form onSubmit={submit} className="space-y-3">{mode === 'register' && <><input required placeholder="Nom et prénom" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} className="public-input" /><input required placeholder="Téléphone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="public-input" /></>}<input required placeholder="Adresse email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="public-input" /><input required minLength={6} placeholder="Mot de passe" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="public-input" />{error && <p className="text-sm text-red-400">{error}</p>}<button disabled={busy} className="w-full bg-gold-400 py-3 font-bold text-black disabled:opacity-50">{busy ? 'Patientez…' : mode === 'register' ? 'Créer et continuer' : 'Se connecter'}</button></form>
    {mode === 'login' && <button type="button" onClick={() => setMode('forgot')} className="w-full text-center text-sm text-neutral-400 underline-offset-4 hover:text-gold-400 hover:underline">Mot de passe oublié ?</button>}
  </div>;
}

function Checkout({ slug, cart, customer, onCustomer, onClose, onQuantity, onOrdered }: { slug: string; cart: CartItem[]; customer: PublicCustomer | null; onCustomer: (c: PublicCustomer) => void; onClose: () => void; onQuantity: (key: string, delta: number) => void; onOrdered: (o: CustomerOrder) => void }) {
  const [addressId, setAddressId] = useState<number | ''>(customer?.addresses[0]?.id ?? '');
  const [address, setAddress] = useState(''); const [city, setCity] = useState(''); const [instructions, setInstructions] = useState('');
  const [saveAddress, setSaveAddress] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const total = cart.reduce((sum, item) => sum + unitPrice(item) * item.quantity, 0);
  useEffect(() => setAddressId(customer?.addresses[0]?.id ?? ''), [customer]);
  async function submitOrder() {
    if (!customer) return; if (!addressId && address.trim().length < 5) { setError('Indiquez une adresse de livraison complète.'); return; }
    setBusy(true); setError('');
    try { onOrdered(await customerApi.createOrder(slug, { items: cart.map((i) => ({ dishId: i.dish.id, variantId: i.variant?.id, customPrice: i.customPrice, quantity: i.quantity })), addressId: addressId || undefined, address: addressId ? undefined : { address, city: city || undefined, instructions: instructions || undefined }, saveAddress: !addressId && saveAddress })); }
    catch (err) { setError(getApiError(err, 'La commande n’a pas pu être envoyée.')); } finally { setBusy(false); }
  }
  return <div className="fixed inset-0 z-50 bg-black/70" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><aside className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-neutral-800 bg-neutral-950">
    <header className="flex items-center justify-between border-b border-neutral-800 px-4 py-4"><h2 className="flex items-center gap-2 font-bold text-white"><ShoppingCart className="h-5 w-5 text-gold-400" />Votre commande</h2><button onClick={onClose} aria-label="Fermer" className="p-2 text-neutral-400"><X className="h-5 w-5" /></button></header>
    <div className="flex-1 space-y-5 overflow-y-auto p-4"><div className="space-y-2">{cart.map((item) => <div key={item.key} className="flex items-center gap-3 border-b border-neutral-800 py-3"><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-white">{item.dish.name}</p><p className="text-xs text-neutral-500">{item.variant?.name} {formatFCFA(unitPrice(item))}</p></div><button onClick={() => onQuantity(item.key, -1)} className="p-2 text-neutral-300"><Minus className="h-4 w-4" /></button><span className="w-5 text-center text-sm font-bold text-white">{item.quantity}</span><button onClick={() => onQuantity(item.key, 1)} className="p-2 text-gold-400"><Plus className="h-4 w-4" /></button></div>)}</div>
      {!customer ? <AccountForm slug={slug} onAuthenticated={onCustomer} /> : <div className="space-y-4"><div className="flex items-center gap-3 border border-neutral-800 p-3"><UserRound className="h-5 w-5 text-gold-400" /><div><p className="text-sm font-semibold text-white">{customer.displayName}</p><p className="text-xs text-neutral-500">{customer.phone}</p></div></div>
        {customer.addresses.length > 0 && <label className="block text-sm text-neutral-300">Adresse enregistrée<select value={addressId} onChange={(e) => setAddressId(e.target.value ? Number(e.target.value) : '')} className="public-input mt-2">{customer.addresses.map((a) => <option key={a.id} value={a.id}>{a.label} - {a.address}</option>)}<option value="">Nouvelle adresse</option></select></label>}
        {!addressId && <div className="space-y-3"><input required placeholder="Adresse, quartier, repère" value={address} onChange={(e) => setAddress(e.target.value)} className="public-input" /><input placeholder="Ville" value={city} onChange={(e) => setCity(e.target.value)} className="public-input" /><textarea placeholder="Instructions pour le livreur" value={instructions} onChange={(e) => setInstructions(e.target.value)} className="public-input min-h-20 resize-none" /><label className="flex items-center gap-2 text-sm text-neutral-400"><input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} /> Mémoriser cette adresse</label></div>}
        <p className="text-xs text-neutral-500">Paiement à la livraison. Le restaurant vous contactera si nécessaire.</p></div>}{error && <p className="text-sm text-red-400">{error}</p>}</div>
    <footer className="border-t border-neutral-800 p-4"><div className="mb-3 flex justify-between font-bold text-white"><span>Total</span><span className="text-gold-400">{formatFCFA(total)}</span></div><button disabled={!customer || busy || !cart.length} onClick={submitOrder} className="w-full bg-gold-400 py-3 font-bold text-black disabled:opacity-40">{busy ? 'Envoi…' : 'Confirmer la commande'}</button></footer>
  </aside></div>;
}

function Orders({ orders, loading }: { orders: CustomerOrder[]; loading: boolean }) {
  if (loading && !orders.length) return <p className="py-16 text-center text-neutral-400">Chargement de vos commandes…</p>;
  if (!orders.length) return <div className="py-16 text-center"><ShoppingBag className="mx-auto mb-3 h-9 w-9 text-neutral-700" /><p className="text-neutral-400">Aucune commande pour le moment.</p></div>;
  return <div className="space-y-4">{orders.map((order) => { const active = steps.indexOf(order.status as typeof steps[number]); return <article key={order.id} className="border border-neutral-800 bg-neutral-950 p-4 sm:p-5"><div className="flex items-start justify-between gap-4"><div><p className="font-bold text-white">Commande {order.orderNumber}</p><p className="mt-1 text-xs text-neutral-500">{new Date(order.createdAt).toLocaleString('fr-FR')}</p></div><span className={`px-2 py-1 text-xs font-bold ${order.status === 'annulée' ? 'bg-red-950 text-red-300' : 'bg-neutral-800 text-gold-400'}`}>{labels[order.status]}</span></div>
    {order.status !== 'annulée' && <div className="mt-5 grid grid-cols-5 gap-1">{[Clock3, ChefHat, PackageCheck, Truck, Check].map((Icon, index) => <div key={index} className="flex flex-col items-center gap-2"><div className={`flex h-8 w-8 items-center justify-center rounded-full ${index <= active ? 'bg-gold-400 text-black' : 'bg-neutral-800 text-neutral-600'}`}><Icon className="h-4 w-4" /></div><span className="hidden text-center text-[10px] text-neutral-500 sm:block">{labels[steps[index]]}</span></div>)}</div>}
    <div className="mt-5 space-y-1 border-t border-neutral-800 pt-4 text-sm text-neutral-400">{order.items.map((item) => <div key={item.id} className="flex justify-between gap-3"><span>{item.quantity} × {item.dishName}{item.variantName ? ` (${item.variantName})` : ''}</span><span>{formatFCFA(item.subtotal)}</span></div>)}</div><div className="mt-4 flex items-end justify-between gap-4"><p className="flex items-start gap-2 text-xs text-neutral-500"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{order.deliveryAddress}{order.deliveryCity ? `, ${order.deliveryCity}` : ''}</p><p className="shrink-0 font-bold text-gold-400">{formatFCFA(order.finalTotal)}</p></div></article>; })}</div>;
}

export default function PublicRestaurantPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [restaurant, setRestaurant] = useState<PublicRestaurant | null>(null); const [customer, setCustomer] = useState<PublicCustomer | null>(null);
  const [orders, setOrders] = useState<CustomerOrder[]>([]); const [cart, setCart] = useState<CartItem[]>([]); const [view, setView] = useState<'menu' | 'orders'>('menu');
  // Lien de réinitialisation (#reset=…) : lu une fois puis retiré de l'adresse.
  const [resetToken, setResetToken] = useState<string | null>(() => readResetToken(window.location.hash));
  useEffect(() => { if (resetToken) window.history.replaceState(null, '', window.location.pathname + window.location.search); }, [resetToken]);
  const [cartOpen, setCartOpen] = useState(false); const [loading, setLoading] = useState(true); const [ordersLoading, setOrdersLoading] = useState(false); const [error, setError] = useState('');
  useEffect(() => { publicRestaurantApi.get(slug).then((data) => { setRestaurant(data); document.title = data.name; }).catch((err) => setError(getApiError(err, 'Restaurant indisponible'))).finally(() => setLoading(false)); if (localStorage.getItem(customerApi.tokenKey(slug))) customerApi.me(slug).then(setCustomer).catch(() => localStorage.removeItem(customerApi.tokenKey(slug))); }, [slug]);
  const refreshOrders = useCallback(async () => { if (!customer) return; setOrdersLoading(true); try { setOrders(await customerApi.orders(slug)); } finally { setOrdersLoading(false); } }, [customer, slug]);
  useEffect(() => { if (!customer) return; void refreshOrders(); const timer = window.setInterval(refreshOrders, 10_000); return () => window.clearInterval(timer); }, [customer, refreshOrders]);
  const quantities = useMemo(() => Object.fromEntries(cart.map((i) => [i.key, i.quantity])), [cart]); const totalItems = cart.reduce((s, i) => s + i.quantity, 0); const total = cart.reduce((s, i) => s + unitPrice(i) * i.quantity, 0);
  const add = useCallback((dish: PublicDish, variant?: Variant) => { const key = `${dish.id}:${variant?.id ?? 0}`; setCart((c) => c.some((i) => i.key === key) ? c.map((i) => i.key === key ? { ...i, quantity: i.quantity + 1 } : i) : [...c, { key, dish, variant, customPrice: dish.priceType === 'libre' ? dish.priceMin ?? dish.price : undefined, quantity: 1 }]); }, []);
  const quantity = useCallback((key: string, delta: number) => setCart((c) => c.map((i) => i.key === key ? { ...i, quantity: i.quantity + delta } : i).filter((i) => i.quantity > 0)), []);
  function logout() { localStorage.removeItem(customerApi.tokenKey(slug)); setCustomer(null); setOrders([]); setView('menu'); }
  function ordered(order: CustomerOrder) { setCart([]); setCartOpen(false); setOrders((c) => [order, ...c]); setView('orders'); void refreshOrders(); }
  if (loading) return <div className="flex min-h-screen items-center justify-center bg-neutral-950"><ChefHat className="h-10 w-10 animate-pulse text-gold-400" /></div>;
  if (error || !restaurant) return <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-neutral-950 px-4 text-center"><ChefHat className="h-10 w-10 text-neutral-700" /><h1 className="text-xl font-bold text-white">Restaurant indisponible</h1><p className="text-neutral-500">{error}</p><Link to="/" className="text-gold-400">Retour à l’accueil</Link></div>;
  const { branding } = restaurant; const theme = { '--gold-400': hexToRgbChannels(branding.primaryColor), '--gold-300': shade(branding.primaryColor, .18) } as React.CSSProperties;
  return <div style={{ ...theme, backgroundColor: branding.backgroundColor }} className="min-h-screen text-neutral-100"><header className="relative border-b border-neutral-800 bg-neutral-950"><div className="relative h-48 sm:h-64">{branding.coverUrl ? <img src={branding.coverUrl} alt="" className="h-full w-full object-cover" /> : <div className="h-full bg-neutral-900" />}<div className="absolute inset-0 bg-black/50" /></div><div className="absolute inset-x-0 bottom-0 mx-auto flex max-w-5xl items-end gap-4 px-4 pb-5 sm:px-6">{branding.logoUrl && <img src={branding.logoUrl} alt="" className="h-16 w-16 border-2 border-gold-400 object-cover sm:h-20 sm:w-20" />}<div><h1 className="text-2xl font-bold text-white sm:text-3xl">{restaurant.name}</h1><p className="mt-1 flex items-center gap-1 text-sm text-neutral-200"><Truck className="h-4 w-4" /> Livraison disponible</p></div></div></header>
    <nav className="sticky top-0 z-30 border-b border-neutral-800 bg-neutral-950/95 backdrop-blur"><div className="mx-auto flex max-w-5xl items-center justify-between px-4 sm:px-6"><div className="flex"><button onClick={() => setView('menu')} className={`border-b-2 px-4 py-4 text-sm font-semibold ${view === 'menu' ? 'border-gold-400 text-white' : 'border-transparent text-neutral-500'}`}>Menu</button><button onClick={() => setView('orders')} className={`border-b-2 px-4 py-4 text-sm font-semibold ${view === 'orders' ? 'border-gold-400 text-white' : 'border-transparent text-neutral-500'}`}>Mes commandes{orders.some((o) => !['livrée', 'annulée'].includes(o.status)) && <span className="ml-2 inline-block h-2 w-2 rounded-full bg-gold-400" />}</button></div>{customer ? <button onClick={logout} title="Se déconnecter" className="flex items-center gap-2 text-sm text-neutral-400"><span className="hidden sm:inline">{customer.displayName}</span><LogOut className="h-4 w-4" /></button> : <button onClick={() => setCartOpen(true)} className="flex items-center gap-2 text-sm text-neutral-400"><UserRound className="h-4 w-4" /><span className="hidden sm:inline">Connexion</span></button>}</div></nav>
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">{view === 'orders' ? <><button onClick={() => setView('menu')} className="mb-6 flex items-center gap-2 text-sm text-neutral-400"><ArrowLeft className="h-4 w-4" />Retour au menu</button>{customer ? <Orders orders={orders} loading={ordersLoading} /> : <div className="mx-auto max-w-md"><AccountForm slug={slug} onAuthenticated={setCustomer} /></div>}</> : <div className="space-y-10">{restaurant.menu.map(({ category, items }) => <section key={category}><div className="mb-4 flex items-center justify-between border-b border-neutral-800 pb-3"><h2 className="text-lg font-bold text-white">{category}</h2><span className="text-xs text-neutral-500">{items.length} plats</span></div><div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map((dish) => <DishCard key={dish.id} dish={dish} quantities={quantities} onAdd={add} />)}</div></section>)}</div>}</main>
    {view === 'menu' && totalItems > 0 && <button onClick={() => setCartOpen(true)} className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-md items-center justify-between bg-gold-400 px-5 py-4 font-bold text-black shadow-2xl"><span className="flex items-center gap-2"><ShoppingCart className="h-5 w-5" />{totalItems} article{totalItems > 1 ? 's' : ''}</span><span>{formatFCFA(total)}</span></button>}{cartOpen && <Checkout slug={slug} cart={cart} customer={customer} onCustomer={setCustomer} onClose={() => setCartOpen(false)} onQuantity={quantity} onOrdered={ordered} />}
    {resetToken && <ResetPasswordDialog slug={slug} token={resetToken} onClose={() => setResetToken(null)} onDone={(c) => { setCustomer(c); setResetToken(null); setView('orders'); }} />}
  </div>;
}
