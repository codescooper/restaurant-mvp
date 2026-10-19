// Valeurs catégorielles du domaine (libellés français du cahier des charges).

export const ROLES = ['propriétaire', 'administrateur', 'caissier', 'cuisinier', 'serveur'] as const;
export type Role = (typeof ROLES)[number];

export const INVITABLE_ROLES: ReadonlyArray<Role> = ['administrateur', 'caissier', 'cuisinier', 'serveur'];

export const TABLE_STATUSES = ['libre', 'occupée', 'addition_demandée', 'réservée'] as const;
export type TableStatus = (typeof TABLE_STATUSES)[number];

export const RESERVATION_STATUSES = ['active', 'annulée', 'honorée'] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

// Promotions (§F).
export const PROMO_KINDS = ['happy_hour', 'coupon'] as const;
export type PromoKind = (typeof PROMO_KINDS)[number];

export const DISCOUNT_TYPES = ['percent', 'amount'] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

// Clés de réglages (table app_settings).
export const SETTING_MAX_DISCOUNT = 'max_discount_percent';
export const SETTING_MANAGER_PIN = 'manager_pin';
export const SETTING_RESTAURANT_NAME = 'restaurant_name';
export const SETTING_RECEIPT_WIDTH = 'receipt_width';
export const DEFAULT_RECEIPT_WIDTH = '80'; // largeur ticket thermique en mm : '58' ou '80'

// Clés de réglages — branding (P2b).
export const SETTING_BRANDING_PRIMARY_COLOR = 'branding_primary_color';
export const SETTING_BRANDING_ACCENT_COLOR = 'branding_accent_color';
export const SETTING_BRANDING_BACKGROUND_COLOR = 'branding_background_color';
export const SETTING_BRANDING_LOGO = 'branding_logo';
export const SETTING_BRANDING_COVER = 'branding_cover';
export const SETTING_BRANDING_BACKGROUND = 'branding_background';
export const SETTING_BRANDING_WHATSAPP = 'branding_whatsapp';

// Nom du restaurant par défaut (affiché en en-tête des rapports tant qu'aucun n'est configuré).
export const DEFAULT_RESTAURANT_NAME = 'Mon Restaurant';

// Couleurs par défaut (gold-400 / gold-300 / noir).
export const DEFAULT_PRIMARY_COLOR = '#D4AF37';
export const DEFAULT_ACCENT_COLOR = '#E4C86A';      // gold-300 (accent secondaire par défaut)
export const DEFAULT_BACKGROUND_COLOR = '#000000';  // noir (fond par défaut quand pas d'image)

// Situation matrimoniale (fiche employé ; sert au crédit d'impôt familial ITS).
export const MARITAL_STATUSES = ['célibataire', 'marié', 'veuf', 'divorcé'] as const;
export type MaritalStatus = (typeof MARITAL_STATUSES)[number];

// ─────────────────────────────────────────────────────────────────────────────
// Paie & CNPS (Côte d'Ivoire). Clé de réglage + barème par défaut AJUSTABLE.
// Les taux/plafonds sont éditables par restaurant (table app_settings, clé ci-dessous)
// car l'accident du travail varie par secteur (2–5 %) et les plafonds changent.
// Défauts : CLEISS / CNPS.ci (cf. mémoire cnps-its-rates-ci).
// ─────────────────────────────────────────────────────────────────────────────
export const SETTING_PAYROLL_CONFIG = 'payroll.config';

// Une cotisation : part salariale + part patronale (en %) sur une base mensuelle plafonnée.
export interface ContributionRate {
  employee: number;       // % part salariale
  employer: number;       // % part patronale
  ceiling: number | null; // plafond mensuel de la base (FCFA) ; null = pas de plafond
}

// Une tranche du barème ITS (mensuel). upTo = borne haute ; null = tranche supérieure.
export interface ItsBracket {
  upTo: number | null;
  rate: number; // %
}

export interface PayrollConfig {
  retraite: ContributionRate;
  prestationsFamiliales: ContributionRate;
  maternite: ContributionRate;
  accidentTravail: ContributionRate;
  cmuEmployee: number; // forfait mensuel salarié (FCFA)
  cmuEmployer: number; // forfait mensuel patronal (FCFA)
  employerCnpsNumber: string; // n° employeur CNPS (en-tête de la déclaration DISA)
  its: {
    enabled: boolean;   // ITS désactivé par défaut (barème à confirmer DGI)
    brackets: ItsBracket[];
  };
}

export const DEFAULT_PAYROLL_CONFIG: PayrollConfig = {
  retraite: { employee: 6.3, employer: 7.7, ceiling: 3_375_000 },
  prestationsFamiliales: { employee: 0, employer: 5, ceiling: 70_000 },
  maternite: { employee: 0, employer: 0.75, ceiling: 70_000 },
  accidentTravail: { employee: 0, employer: 2, ceiling: 70_000 }, // 2–5 % selon secteur : défaut bas
  cmuEmployee: 500,
  cmuEmployer: 500,
  employerCnpsNumber: '',
  its: {
    enabled: false,
    brackets: [
      { upTo: 75_000, rate: 0 },
      { upTo: 240_000, rate: 16 },
      { upTo: 800_000, rate: 21 },
      { upTo: null, rate: 24 },
    ],
  },
};

export const STOCK_UNITS = ['kg', 'litre', 'unité', 'gramme', 'ml'] as const;
export type StockUnit = (typeof STOCK_UNITS)[number];

export const DISH_CATEGORIES = ['Entrée', 'Plat', 'Accompagnement', 'Fast-food', 'Dessert', 'Boisson'] as const;
export type DishCategory = (typeof DISH_CATEGORIES)[number];

export const ORDER_STATUSES = [
  'commandée',
  'en_cours',
  'prête',
  'en_livraison',
  'livrée',
  'servie',
  'annulée',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

// Transitions de statut séquentielles autorisées (§13.2)
export const STATUS_TRANSITIONS: Record<string, string[]> = {
  commandée: ['en_cours', 'annulée'],
  en_cours: ['prête', 'annulée'],
  prête: ['servie', 'en_livraison', 'annulée'],
  en_livraison: ['livrée', 'annulée'],
  livrée: [],
  servie: [],
  annulée: [],
};

export const PAYMENT_METHODS = ['espèces', 'mobile_money', 'carte', 'virement', 'qr_code', 'mixte'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const MOBILE_MONEY_PROVIDERS = ['orange_money', 'wave', 'mtn'] as const;
export type MobileMoneyProvider = (typeof MOBILE_MONEY_PROVIDERS)[number];

// Canal de vente (§A).
export const SALES_CHANNELS = ['sur_place', 'emporter', 'livraison'] as const;
export type SalesChannel = (typeof SALES_CHANNELS)[number];

// Plateformes de livraison (utilisées quand channel = 'livraison').
export const DELIVERY_PLATFORMS = ['glovo', 'yango', 'uber_eats', 'autre'] as const;
export type DeliveryPlatform = (typeof DELIVERY_PLATFORMS)[number];

export const MOVEMENT_TYPES = ['entrée', 'sortie', 'ajustement', 'commande', 'perte'] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

// Causes de perte / gaspillage (§D).
export const LOSS_CAUSES = ['casse', 'péremption', 'erreur_cuisine', 'vol', 'offert_personnel'] as const;
export type LossCause = (typeof LOSS_CAUSES)[number];

// Inventaires (§C).
export const INVENTORY_TYPES = ['quotidien', 'hebdomadaire', 'mensuel', 'ponctuel'] as const;
export type InventoryType = (typeof INVENTORY_TYPES)[number];

export const INVENTORY_STATUSES = ['en_cours', 'validé'] as const;
export type InventoryStatus = (typeof INVENTORY_STATUSES)[number];

export const CASH_SESSION_STATUSES = ['ouverte', 'fermée'] as const;
export type CashSessionStatus = (typeof CASH_SESSION_STATUSES)[number];

// Réservations : marges ajoutées APRÈS la fin du repas avant que la table soit de nouveau libre.
// Heure de fin = reservedAt + durationMinutes. Puis :
//   + RESERVATION_GRACE_MINUTES  : marge de tolérance laissée au client (« leste »)
//   + RESERVATION_CLEANING_MINUTES : temps pour l'équipe de nettoyage / remise en place
// Table de nouveau disponible = heure de fin + ces deux marges.
export const RESERVATION_GRACE_MINUTES = 30;
export const RESERVATION_CLEANING_MINUTES = 30;
export const RESERVATION_DEFAULT_DURATION_MINUTES = 90;

// Employés (RH).
export const CONTRACT_TYPES = ['CDI', 'CDD', 'extra', 'stagiaire', 'autre'] as const;
export type ContractType = (typeof CONTRACT_TYPES)[number];

export const SALARY_PERIODS = ['mensuel', 'horaire', 'journalier'] as const;
export type SalaryPeriod = (typeof SALARY_PERIODS)[number];

export const SALARY_PAYMENT_METHODS = ['espèces', 'virement', 'mobile_money'] as const;
export type SalaryPaymentMethod = (typeof SALARY_PAYMENT_METHODS)[number];

// Dépenses d'exploitation. La catégorie 'approvisionnement' (achats de stock) est générée
// automatiquement depuis le module stock : visible en trésorerie mais EXCLUE du bénéfice net
// (le coût des matières est déjà compté via le coût matière/COGS au moment de la vente).
export const EXPENSE_CATEGORIES = [
  // Approvisionnement (auto, hors bénéfice net)
  'approvisionnement',
  // Charges fixes
  'loyer', 'électricité', 'eau', 'internet', 'abonnement',
  // Personnel
  'salaire', 'prime', 'charges_sociales',
  // Exploitation
  'équipement', 'entretien', 'transport', 'nettoyage',
  // Divers
  'marketing', 'taxes', 'frais_bancaires', 'autre',
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

// Catégorie réservée aux achats de stock (auto-générée, exclue du bénéfice net).
export const STOCK_PURCHASE_CATEGORY: ExpenseCategory = 'approvisionnement';

export const EXPENSE_PAYMENT_METHODS = ['espèces', 'virement', 'mobile_money', 'carte', 'autre'] as const;
export type ExpensePaymentMethod = (typeof EXPENSE_PAYMENT_METHODS)[number];

// Actions sensibles tracées dans le journal d'audit (§C).
export const AUDIT_ACTIONS = [
  'ouverture_caisse',
  'fermeture_caisse',
  'ouverture_tiroir',
  'paiement',
  'remise',
  'annulation',
  'remboursement',
  'correction_commande',
  'employe_creation',
  'employe_modification',
  'employe_suppression',
  'depense_creation',
  'depense_modification',
  'depense_suppression',
  'table_statut_manuel',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

// Moyens de paiement impliquant des espèces (nécessitent une caisse ouverte).
export const CASH_PAYMENT_METHODS = ['espèces'] as const;

export function isCashPaymentMethod(method?: string | null): boolean {
  return (CASH_PAYMENT_METHODS as readonly string[]).includes(method ?? '');
}

export const NOTIFICATION_TYPES = [
  'nouvelle_commande',
  'commande_prête',
  'stock_faible',
  'alerte',
  'info',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const CURRENCY = 'FCFA';

// Annuaire — demandes de référencement sur plateformes externes.
export const CATALOG_PLATFORMS = ['Yango Food', 'Glovo', 'Google Business Profile', 'Uber Eats', 'Jumia Food', 'Autre'] as const;
export type CatalogPlatform = (typeof CATALOG_PLATFORMS)[number];

export const CATALOG_REQUEST_STATUSES = ['pending', 'in_progress', 'done', 'rejected'] as const;
export type CatalogRequestStatus = (typeof CATALOG_REQUEST_STATUSES)[number];

// ─────────────────────────────────────────────────────────────────────────────
// Budget d'approvisionnement (module Budget). Énumérations + préréglage + config.
// Montants en entiers FCFA. Le préréglage reprend les postes du document type
// « Proposition de budget d'approvisionnement » et y ajoute des postes pertinents
// souvent oubliés (gaz, eau/électricité, transport, maintenance).
// ─────────────────────────────────────────────────────────────────────────────
export const BUDGET_STATUSES = ['brouillon', 'validé', 'clôturé'] as const;
export type BudgetStatus = (typeof BUDGET_STATUSES)[number];

// Origine d'une ligne de budget (trace la provenance du montant proposé).
export const BUDGET_LINE_SOURCES = ['historique', 'rotation', 'seuil', 'manuel', 'ia'] as const;
export type BudgetLineSource = (typeof BUDGET_LINE_SOURCES)[number];

// Poste « fourre-tout » des articles sans catégorie budgétaire assignée.
export const BUDGET_DEFAULT_POSTE = 'Divers';

// Préréglage des sections/postes (modifiable). Reprend la structure du PDF type.
export interface BudgetTemplateSection {
  name: string;
  postes: string[];
}
export const DEFAULT_BUDGET_TEMPLATE: BudgetTemplateSection[] = [
  {
    name: 'Cuisine & Exploitation',
    postes: ['Cuisine', 'Épicerie et Condiments', 'Emballages et Consommables', 'Entretien'],
  },
  {
    name: 'Boissons',
    postes: ['Bières', 'Softs et Sucreries', 'Vins et Spiritueux', 'Réserve boissons'],
  },
];

// Postes pertinents souvent non anticipés — proposés en suggestions s'ils sont absents du plan.
export const SUGGESTED_EXTRA_POSTES = [
  'Gaz de cuisine',
  'Eau & Électricité',
  'Transport / Livraison',
  'Maintenance équipement',
] as const;

// Réglage par restaurant (table app_settings) : paramètres du moteur de répartition.
export const SETTING_BUDGET_CONFIG = 'budget.config';

export interface BudgetConfig {
  reservePercent: number; // % de réserve stratégique par défaut
  historyMonths: number;  // fenêtre d'historique d'achats prise en compte
  weights: {
    purchases: number;  // poids de la dépense moyenne historique (signal principal)
    rotation: number;   // poids de la rotation des ventes (multiplicateur)
    threshold: number;  // bonus pour articles sous le seuil d'alerte
  };
}

export const DEFAULT_BUDGET_CONFIG: BudgetConfig = {
  reservePercent: 20,
  historyMonths: 3,
  weights: { purchases: 1, rotation: 0.5, threshold: 0.3 },
};
