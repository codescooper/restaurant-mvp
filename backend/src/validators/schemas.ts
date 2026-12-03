import { z } from 'zod';
import {
  ROLES,
  STOCK_UNITS,
  DISH_CATEGORIES,
  PAYMENT_METHODS,
  MOBILE_MONEY_PROVIDERS,
  SALES_CHANNELS,
  DELIVERY_PLATFORMS,
  LOSS_CAUSES,
  INVENTORY_TYPES,
  PROMO_KINDS,
  DISCOUNT_TYPES,
  CONTRACT_TYPES,
  SALARY_PERIODS,
  SALARY_PAYMENT_METHODS,
  EXPENSE_CATEGORIES,
  EXPENSE_PAYMENT_METHODS,
  INVITABLE_ROLES,
  Role,
  CATALOG_REQUEST_STATUSES,
  MARITAL_STATUSES,
  BUDGET_STATUSES,
  BUDGET_LINE_SOURCES,
} from '../constants';

// --- Auth ---
export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6, 'Au moins 6 caractères'),
  displayName: z.string().min(1).max(80),
  restaurantName: z.string().min(1).max(120),
});

export const switchRestaurantSchema = z.object({
  restaurantId: z.number().int().positive(),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

// --- Stock ---
export const createStockSchema = z.object({
  name: z.string().min(1),
  quantity: z.number().min(0),
  unit: z.enum(STOCK_UNITS),
  unitCost: z.number().min(0).default(0),
  alertThreshold: z.number().min(0).default(10),
});

export const updateStockSchema = z.object({
  name: z.string().min(1).optional(),
  quantity: z.number().min(0).optional(),
  unit: z.enum(STOCK_UNITS).optional(),
  unitCost: z.number().min(0).optional(),
  alertThreshold: z.number().min(0).optional(),
});

export const addQuantitySchema = z.object({
  quantity: z.number().positive(),
});

// --- Pertes / gaspillage ---
export const recordLossSchema = z.object({
  quantity: z.number().positive(),
  cause: z.enum(LOSS_CAUSES),
  note: z.string().max(255).optional(),
});

// --- Fournisseurs & achats ---
export const createSupplierSchema = z.object({
  name: z.string().min(1),
  phone: z.string().max(30).optional(),
  contact: z.string().max(100).optional(),
  note: z.string().max(255).optional(),
});
export const updateSupplierSchema = createSupplierSchema.partial();

export const createPurchaseSchema = z.object({
  supplierId: z.number().int().positive(),
  stockItemId: z.number().int().positive(),
  quantity: z.number().positive(),
  unitPrice: z.number().int().min(0),
  dueDate: z.string().optional(),
  isPaid: z.boolean().optional(),
  note: z.string().max(255).optional(),
});

// --- Inventaires ---
export const createInventorySchema = z.object({
  type: z.enum(INVENTORY_TYPES).default('ponctuel'),
  note: z.string().max(255).optional(),
});

export const saveInventoryCountsSchema = z.object({
  lines: z
    .array(
      z.object({
        stockItemId: z.number().int().positive(),
        countedQty: z.number().min(0),
      })
    )
    .min(1),
});

// --- Dishes ---
const ingredientSchema = z.object({
  stockItemId: z.number().int().positive(),
  quantityNeeded: z.number().positive(),
});

const variantSchema = z.object({
  name: z.string().min(1).max(50),
  price: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
  ingredients: z.array(ingredientSchema).optional(),
});

const dishObjectSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  price: z.number().int().positive(),
  // Mode de prix : 'libre' => le caissier saisit un montant entre priceMin et priceMax.
  priceType: z.enum(['fixe', 'libre']).optional(),
  priceMin: z.number().int().positive().optional(),
  priceMax: z.number().int().positive().optional(),
  category: z.enum(DISH_CATEGORIES).optional(),
  preparationTime: z.number().int().positive().optional(),
  isActive: z.boolean().optional(),
  // Photo : data URL compressée côté client (ou vide pour retirer). Bornée pour éviter les abus.
  imageUrl: z.string().max(1_000_000).optional(),
  ingredients: z.array(ingredientSchema).optional(),
  variants: z.array(variantSchema).optional(),
});

// Bornes obligatoires et cohérentes pour un prix libre.
const dishBoundsOk = (d: { priceType?: string; priceMin?: number; priceMax?: number }) =>
  d.priceType !== 'libre' || (d.priceMin != null && d.priceMax != null && d.priceMin <= d.priceMax);
// Variantes autorisées dans les deux modes. En mode fixe, chaque variante DOIT avoir un prix.
// En mode libre, les variantes n'ont PAS de prix propre (le prix vient du customPrice saisi en caisse).
const dishVariantPricesOk = (d: { priceType?: string; variants?: { price?: number }[] }) => {
  if (!d.variants || d.variants.length === 0) return true;
  if (d.priceType === 'libre') return d.variants.every((v) => v.price == null);
  return d.variants.every((v) => v.price != null);
};

export const createDishSchema = dishObjectSchema
  .refine(dishBoundsOk, { message: 'Prix libre : minimum et maximum requis (min ≤ max)', path: ['priceMin'] })
  .refine(dishVariantPricesOk, {
    message: 'Prix de variante : requis en mode fixe, interdit en mode libre',
    path: ['variants'],
  });

export const updateDishSchema = dishObjectSchema
  .partial()
  .refine(dishBoundsOk, { message: 'Prix libre : minimum et maximum requis (min ≤ max)', path: ['priceMin'] })
  .refine(dishVariantPricesOk, {
    message: 'Prix de variante : requis en mode fixe, interdit en mode libre',
    path: ['variants'],
  });

// --- Employés (RH) ---
export const createEmployeeSchema = z.object({
  // Identité & contact
  firstName: z.string().min(1, 'Prénom requis').max(50),
  lastName: z.string().min(1, 'Nom requis').max(50),
  phone: z.string().max(30).optional(),
  email: z.string().max(100).optional(),
  address: z.string().max(500).optional(),
  // Photo : data URL compressée côté client (comme les plats). Bornée pour éviter les abus.
  photoUrl: z.string().max(1_000_000).optional(),
  // Contrat
  position: z.string().max(60).optional(),
  contractType: z.enum(CONTRACT_TYPES).optional(),
  hireDate: z.string().optional(),
  endDate: z.string().optional(),
  // Rémunération
  salary: z.number().int().min(0).optional(),
  salaryPeriod: z.enum(SALARY_PERIODS).optional(),
  paymentMethod: z.enum(SALARY_PAYMENT_METHODS).optional(),
  // RH & urgence
  emergencyContact: z.string().max(100).optional(),
  emergencyPhone: z.string().max(30).optional(),
  idNumber: z.string().max(50).optional(),
  notes: z.string().max(1000).optional(),
  // Paie / CNPS
  cnpsNumber: z.string().max(30).optional(),
  maritalStatus: z.enum(MARITAL_STATUSES).optional(),
  dependentChildren: z.number().int().min(0).max(30).nullable().optional(),
  birthDate: z.string().optional(),
  // Statut & lien compte de connexion (null = délier)
  isActive: z.boolean().optional(),
  userId: z.number().int().positive().nullable().optional(),
});

export const updateEmployeeSchema = createEmployeeSchema.partial();

// --- Paie & CNPS ---
// Cotisation : taux salarial/patronal (%) et plafond mensuel de la base (null = pas de plafond).
const contributionRateSchema = z
  .object({
    employee: z.number().min(0).max(100).optional(),
    employer: z.number().min(0).max(100).optional(),
    ceiling: z.number().int().min(0).nullable().optional(),
  })
  .optional();

// Réglages de paie (tous les champs optionnels : fusionnés sur les défauts côté service).
export const payrollConfigSchema = z.object({
  retraite: contributionRateSchema,
  prestationsFamiliales: contributionRateSchema,
  maternite: contributionRateSchema,
  accidentTravail: contributionRateSchema,
  cmuEmployee: z.number().int().min(0).optional(),
  cmuEmployer: z.number().int().min(0).optional(),
  employerCnpsNumber: z.string().max(30).optional(),
  its: z
    .object({
      enabled: z.boolean().optional(),
      brackets: z
        .array(
          z.object({
            // Borne haute finie ≥ 1 (0 serait silencieusement ignoré au calcul) ; null = tranche supérieure.
            upTo: z.number().int().min(1).nullable(),
            rate: z.number().min(0).max(100),
          })
        )
        .max(12)
        .optional(),
    })
    .optional(),
});

// Génération d'un bulletin : employé + période ; brut optionnel (sinon salaire de la fiche).
export const payslipSchema = z.object({
  employeeId: z.number().int().positive(),
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
  grossSalary: z.number().int().min(1).optional(),
});

// Aperçu live (JSON) d'un calcul de bulletin pour un brut donné (config courante).
export const payslipPreviewSchema = z.object({
  grossSalary: z.number().int().min(1),
});

// --- Dépenses ---
export const createExpenseSchema = z.object({
  label: z.string().min(1, 'Libellé requis').max(120),
  category: z.enum(EXPENSE_CATEGORIES),
  amount: z.number().int().positive('Montant invalide'),
  expenseDate: z.string().min(1, 'Date requise'),
  paymentMethod: z.enum(EXPENSE_PAYMENT_METHODS).optional(),
  note: z.string().max(1000).optional(),
});

export const updateExpenseSchema = createExpenseSchema.partial();

// --- Users ---
export const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(ROLES),
  displayName: z.string().min(1).max(80).optional(),
  readOnly: z.boolean().optional(),
});

export const updateUserSchema = z.object({
  role: z.enum(ROLES).optional(),
  password: z.string().min(6).optional(),
  displayName: z.string().min(1).max(80).optional(),
  readOnly: z.boolean().optional(),
});

// --- Paiement mixte ---
// Un split = un moyen + montant (jamais 'mixte' dans un split).
const PAYMENT_SPLIT_METHODS = ['espèces', 'mobile_money', 'carte', 'virement', 'qr_code'] as const;
export const paymentSplitSchema = z.object({
  method: z.enum(PAYMENT_SPLIT_METHODS),
  amount: z.number().int().positive(),
  mobileMoneyProvider: z.enum(MOBILE_MONEY_PROVIDERS).optional(),
  cashGiven: z.number().int().min(0).optional(),
  changeReturned: z.number().int().min(0).optional(),
});

// --- Orders ---
export const createOrderSchema = z
  .object({
    items: z
      .array(
        z.object({
          dishId: z.number().int().positive(),
          variantId: z.number().int().positive().optional(),
          // Prix saisi en caisse pour les plats à prix libre (validé contre les bornes côté serveur).
          customPrice: z.number().int().min(0).optional(),
          offered: z.boolean().optional(),
          quantity: z.number().int().positive(),
          notes: z.string().optional(),
        })
      )
      .min(1),
    couponCode: z.string().max(30).optional(),
    discountAmount: z.number().min(0).default(0),
    discountPercent: z.number().min(0).max(100).default(0),
    // Paiement optionnel : absent = commande différée (réglée à la caisse).
    paymentMethod: z.enum(PAYMENT_METHODS).optional(),
    paymentDetails: z
      .object({
        mobileMoneyProvider: z.enum(MOBILE_MONEY_PROVIDERS).optional(),
        cashGiven: z.number().min(0).optional(),
        changeReturned: z.number().min(0).optional(),
      })
      .optional(),
    // Paiement mixte : si présent, source de vérité (remplace paymentMethod/paymentDetails).
    payments: z.array(paymentSplitSchema).min(1).max(5).optional(),
    tipAmount: z.number().int().min(0).optional(),
    tipMethod: z.enum(PAYMENT_METHODS).optional(),
    tableId: z.number().int().positive().optional(),
    channel: z.enum(SALES_CHANNELS).default('sur_place'),
    deliveryPlatform: z.enum(DELIVERY_PLATFORMS).optional(),
    customerName: z.string().max(100).optional(),
    customerPhone: z.string().max(30).optional(),
  })
  .refine((d) => !(d.discountAmount > 0 && d.discountPercent > 0), {
    message: 'Une seule réduction (montant OU pourcentage) à la fois',
    path: ['discountAmount'],
  });

export const payOrderSchema = z.object({
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  paymentDetails: z
    .object({
      mobileMoneyProvider: z.enum(MOBILE_MONEY_PROVIDERS).optional(),
      cashGiven: z.number().min(0).optional(),
      changeReturned: z.number().min(0).optional(),
    })
    .optional(),
  // Paiement mixte : si présent, source de vérité (remplace paymentMethod/paymentDetails).
  payments: z.array(paymentSplitSchema).min(1).max(5).optional(),
  tipAmount: z.number().int().min(0).optional(),
  tipMethod: z.enum(PAYMENT_METHODS).optional(),
});

export const createTableSchema = z.object({
  name: z.string().min(1),
  capacity: z.number().int().positive().optional(),
});
export const updateTableSchema = createTableSchema.partial();

export const billRequestSchema = z.object({
  requested: z.boolean(),
});

export const setTableStatusSchema = z.object({
  status: z.enum(['libre', 'occupée']),
});

export const mergeTableSchema = z.object({
  targetTableId: z.number().int().positive(),
});

const reservationItemSchema = z.object({
  dishId: z.number().int().positive(),
  variantId: z.number().int().positive().optional(),
  quantity: z.number().int().positive(),
  notes: z.string().max(255).optional(),
});

export const createReservationSchema = z.object({
  tableId: z.number().int().positive(),
  customerName: z.string().min(1).max(100),
  customerPhone: z.string().max(30).optional(),
  partySize: z.number().int().positive().optional(),
  reservedAt: z.string().min(1),
  // Durée du repas en minutes (heure de fin calculée automatiquement). 15 min → 8 h.
  durationMinutes: z.number().int().min(15).max(480).optional(),
  note: z.string().max(255).optional(),
  // Pré-commande informative + montants / acompte.
  hasPreOrder: z.boolean().optional(),
  items: z.array(reservationItemSchema).optional(),
  totalAmount: z.number().int().min(0).optional(),
  depositAmount: z.number().int().min(0).optional(),
  depositMethod: z.enum(PAYMENT_METHODS).optional(),
});

// Édition : tous les champs optionnels (on n'envoie que ce qui change ; les items remplacent s'ils sont fournis).
export const updateReservationSchema = createReservationSchema.partial();

// --- Promotions ---
export const createPromotionSchema = z
  .object({
    name: z.string().min(1).max(100),
    kind: z.enum(PROMO_KINDS),
    discountType: z.enum(DISCOUNT_TYPES),
    discountValue: z.number().int().positive(),
    isActive: z.boolean().optional(),
    startHour: z.number().int().min(0).max(23).optional(),
    endHour: z.number().int().min(0).max(24).optional(),
    days: z.string().max(30).optional(),
    code: z.string().min(1).max(30).optional(),
    maxUses: z.number().int().positive().optional(),
  })
  .refine((d) => d.kind !== 'happy_hour' || (d.startHour != null && d.endHour != null), {
    message: 'Happy hour : heures de début et fin requises',
    path: ['startHour'],
  })
  .refine((d) => d.kind !== 'coupon' || !!d.code, {
    message: 'Coupon : code requis',
    path: ['code'],
  })
  .refine((d) => d.discountType !== 'percent' || d.discountValue <= 100, {
    message: 'Pourcentage entre 1 et 100',
    path: ['discountValue'],
  });

export const updatePromotionSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  discountType: z.enum(DISCOUNT_TYPES).optional(),
  discountValue: z.number().int().positive().optional(),
  isActive: z.boolean().optional(),
  startHour: z.number().int().min(0).max(23).optional(),
  endHour: z.number().int().min(0).max(24).optional(),
  days: z.string().max(30).optional(),
  maxUses: z.number().int().positive().optional(),
});

export const setMaxDiscountSchema = z.object({
  maxDiscountPercent: z.number().int().min(0).max(100),
});

// Nom du restaurant (en-tête des rapports). Chaîne vide => revient au nom par défaut.
export const setRestaurantNameSchema = z.object({
  restaurantName: z.string().max(100),
});

// Largeur du ticket thermique : 58 ou 80 mm uniquement.
export const setReceiptWidthSchema = z.object({
  receiptWidth: z.enum(['58', '80']),
});

// PIN manager : chaîne (vide = désactive la protection).
export const setManagerPinSchema = z.object({
  pin: z.string().max(20),
});

// --- Branding (P2b) ---
const HEX_COLOR = /^#([0-9a-fA-F]{6})$/;
const MAX_IMAGE_LEN = 3_500_000; // ~2.6 Mo de binaire en base64 ; garde-fou anti-payload

// Accepte : chaîne vide (= effacer) ou data URL image base64 valide.
const imageDataUrl = z
  .string()
  .max(MAX_IMAGE_LEN)
  .refine(
    (v) => v === '' || /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(v),
    { message: 'Image invalide (data URL attendue)' }
  )
  .optional();

export const brandingSchema = z.object({
  primaryColor: z.string().regex(HEX_COLOR, 'Couleur hex invalide (#RRGGBB)').optional(),
  accentColor: z.string().regex(HEX_COLOR, 'Couleur hex invalide (#RRGGBB)').optional(),
  backgroundColor: z.string().regex(HEX_COLOR, 'Couleur hex invalide (#RRGGBB)').optional(),
  logoUrl: imageDataUrl,
  coverUrl: imageDataUrl,
  backgroundUrl: imageDataUrl,
  whatsapp: z.string().max(30).regex(/^[\d\s+().-]*$/, 'Numéro invalide (chiffres, espaces, + - ( ) uniquement)').optional(),
});

const customerAddressSchema = z.object({
  label: z.string().min(1).max(50).optional(),
  address: z.string().min(5).max(300),
  city: z.string().max(100).optional(),
  instructions: z.string().max(500).optional(),
});

export const customerRegisterSchema = z.object({
  displayName: z.string().min(2).max(100),
  email: z.string().email().max(190),
  phone: z.string().min(6).max(30),
  password: z.string().min(6, 'Au moins 6 caractères').max(100),
  address: customerAddressSchema.optional(),
});

export const customerLoginSchema = z.object({
  email: z.string().email().max(190),
  password: z.string().min(1).max(100),
});

export const customerPasswordResetRequestSchema = z.object({
  // Email ou téléphone du compte client.
  identifier: z.string().trim().min(3).max(190),
});

export const customerDeleteAccountSchema = z.object({
  password: z.string().min(1, 'Mot de passe requis').max(100),
});

export const customerPasswordResetSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/, 'Lien invalide'),
  password: z.string().min(6, 'Au moins 6 caractères').max(100),
});

export const customerAddressCreateSchema = customerAddressSchema;

export const publicOrderSchema = z.object({
  items: z.array(z.object({
    dishId: z.number().int().positive(),
    variantId: z.number().int().positive().optional(),
    customPrice: z.number().int().positive().optional(),
    quantity: z.number().int().positive().max(50),
    notes: z.string().max(255).optional(),
  })).min(1).max(50),
  addressId: z.number().int().positive().optional(),
  address: customerAddressSchema.optional(),
  saveAddress: z.boolean().optional(),
  couponCode: z.string().max(30).optional(),
  notes: z.string().max(500).optional(),
}).refine((d) => !!d.addressId || !!d.address, {
  message: 'Adresse de livraison requise',
  path: ['address'],
});

export const updateStatusSchema = z.object({
  status: z.enum(['en_cours', 'prête', 'servie', 'en_livraison', 'livrée']),
});

export const cancelOrderSchema = z.object({
  reason: z.string().min(1, 'Raison requise'),
  pin: z.string().max(20).optional(),
});

export const refundOrderSchema = z.object({
  reason: z.string().min(1, 'Raison requise'),
  pin: z.string().max(20).optional(),
});

// --- Caisse (ouverture / fermeture) ---
export const openCashSessionSchema = z.object({
  openingFloat: z.number().int().min(0, 'Fond de caisse invalide'),
  notes: z.string().optional(),
});

export const closeCashSessionSchema = z.object({
  countedCash: z.number().int().min(0, 'Montant compté invalide'),
  discrepancyReason: z.string().optional(),
  notes: z.string().optional(),
});

// --- Stats ---
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date au format YYYY-MM-DD')
  .refine((s) => !Number.isNaN(new Date(s).getTime()), 'Date invalide');

const rangeRefine = (d: { from: string; to: string }) => {
  const from = new Date(d.from);
  const to = new Date(d.to);
  if (from > to) return false;
  const days = Math.round((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000));
  return days <= 366;
};

export const dashboardRangeSchema = z
  .object({ from: isoDate, to: isoDate })
  .refine(rangeRefine, { message: 'Plage invalide (from > to ou > 366 jours)', path: ['from'] });

export const exportRangeSchema = z
  .object({ from: isoDate, to: isoDate, format: z.enum(['pdf', 'csv']).default('pdf') })
  .refine(rangeRefine, { message: 'Plage invalide (from > to ou > 366 jours)', path: ['from'] });


// --- Invitations ---
export const createInvitationSchema = z.object({
  email: z.string().email(),
  role: z.enum(INVITABLE_ROLES as unknown as [Role, ...Role[]]),
});

export const acceptInvitationSchema = z.object({
  password: z.string().min(6),
  displayName: z.string().min(1).max(80).optional(),
});

// --- Journal d'audit ---
export const auditQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(500).optional(),
  userId: z.coerce.number().int().optional(),
  action: z.string().max(50).optional(),
  entityType: z.string().max(50).optional(),
});

// --- Super-admin ---
export const adminReasonSchema = z.object({
  reason: z.string().max(500).optional(),
});

export const adminListQuerySchema = z.object({
  status: z.enum(['pending', 'active', 'suspended', 'rejected']).optional(),
});

export const renewSubscriptionSchema = z.object({
  months: z.coerce.number().int().min(1).max(24).default(1),
});

// --- Articles (blog & success stories) ---
const ARTICLE_TYPES = ['blog', 'success_story'] as const;

export const createArticleSchema = z.object({
  type: z.enum(ARTICLE_TYPES).default('blog'),
  title: z.string().min(1).max(200),
  excerpt: z.string().max(500).optional(),
  content: z.string().min(1),
  coverUrl: z.string().max(3_500_000).refine(
    // data URL image (upload) OU URL https (ex. Unsplash). http:// refusé pour éviter le mixed-content.
    v => v === '' || /^data:image\//.test(v) || /^https:\/\//.test(v),
    'URL image invalide (data:image/ ou https://)'
  ).optional(),
  category: z.string().max(50).optional(),
  authorName: z.string().max(100).optional(),
  featuredName: z.string().max(120).optional(),
  status: z.enum(['draft', 'published']).optional(),
});

export const updateArticleSchema = createArticleSchema.partial();

export const articleStatusSchema = z.object({
  status: z.enum(['draft', 'published']),
});

export const publicArticleQuerySchema = z.object({
  type: z.enum(ARTICLE_TYPES).optional(),
  category: z.string().max(50).optional(),
});

// --- Annuaire — demandes de référencement ---
export const createCatalogRequestSchema = z.object({
  platforms: z.array(z.string().min(1).max(60)).min(1, 'Choisissez au moins une plateforme').max(10),
  message: z.string().max(1000).optional(),
});

export const catalogStatusSchema = z.object({
  status: z.enum(CATALOG_REQUEST_STATUSES),
  adminNote: z.string().max(1000).optional(),
});

export const catalogListQuerySchema = z.object({
  status: z.enum(CATALOG_REQUEST_STATUSES).optional(),
});

// --- Budget d'approvisionnement ---
// Génération d'une proposition (sans persistance) : budget cible + signaux activés.
export const generateBudgetSchema = z.object({
  periodLabel: z.string().min(1, 'Période requise').max(60),
  targetTotal: z.number().int().min(1, 'Budget cible invalide'),
  reservePercent: z.number().int().min(0).max(100).optional(),
  periodStart: z.string().optional(),
  periodEnd: z.string().optional(),
  historyMonths: z.number().int().min(1).max(24).optional(),
  useHistory: z.boolean().optional(),
  useRotation: z.boolean().optional(),
  useThreshold: z.boolean().optional(),
  withAi: z.boolean().optional(), // demander l'enrichissement IA (suggestions + conclusion)
});

const budgetLineSchema = z.object({
  label: z.string().min(1).max(120),
  stockItemId: z.number().int().positive().nullable().optional(),
  quantity: z.number().min(0).nullable().optional(),
  unit: z.string().max(20).nullable().optional(),
  unitPrice: z.number().int().min(0).nullable().optional(),
  amount: z.number().int().min(0),
  source: z.enum(BUDGET_LINE_SOURCES).optional(),
  sortOrder: z.number().int().optional(),
});

const budgetPosteSchema = z.object({
  name: z.string().min(1).max(80),
  plannedAmount: z.number().int().min(0).default(0),
  sortOrder: z.number().int().optional(),
  lines: z.array(budgetLineSchema).max(200).optional(),
});

const budgetSectionSchema = z.object({
  name: z.string().min(1).max(80),
  sortOrder: z.number().int().optional(),
  postes: z.array(budgetPosteSchema).max(50).optional(),
});

export const createBudgetSchema = z.object({
  title: z.string().min(1, 'Titre requis').max(120),
  periodLabel: z.string().min(1).max(60),
  periodStart: z.string().nullable().optional(),
  periodEnd: z.string().nullable().optional(),
  targetTotal: z.number().int().min(0),
  reservePercent: z.number().int().min(0).max(100).default(20),
  status: z.enum(BUDGET_STATUSES).optional(),
  conclusion: z.string().max(5000).nullable().optional(),
  aiSuggestions: z.string().max(20000).nullable().optional(),
  sections: z.array(budgetSectionSchema).min(1, 'Au moins une section').max(20),
});

// Mise à jour : champs racine optionnels ; si `sections` est fourni, il remplace tout.
export const updateBudgetSchema = createBudgetSchema.partial();

// --- Sync (offline) ---
export const syncSchema = z.object({
  orders: z.array(z.object({
    clientId: z.string().optional(),
    items: z.array(z.object({
      dishId: z.number().int().positive(),
      variantId: z.number().int().positive().optional(),
      customPrice: z.number().int().min(0).optional(),
      offered: z.boolean().optional(),
      quantity: z.number().int().positive(),
      notes: z.string().optional(),
    })).min(1),
    discountAmount: z.number().min(0).default(0),
    discountPercent: z.number().min(0).max(100).default(0),
    paymentMethod: z.enum(PAYMENT_METHODS),
    paymentDetails: z.object({
      mobileMoneyProvider: z.enum(MOBILE_MONEY_PROVIDERS).optional(),
      cashGiven: z.number().min(0).optional(),
      changeReturned: z.number().min(0).optional(),
    }).optional(),
    channel: z.enum(SALES_CHANNELS).default('sur_place'),
    deliveryPlatform: z.enum(DELIVERY_PLATFORMS).optional(),
    customerName: z.string().max(100).optional(),
    customerPhone: z.string().max(30).optional(),
    createdAt: z.string().optional(),
  })),
});
