import type { WeaponId } from '../core/types';

export type TransactionKind = 'mission' | 'activity' | 'shop' | 'property' | 'repair' | 'reward';

export interface EconomyTransaction {
  id: string;
  label: string;
  amount: number; // positive = earned, negative = spent
  kind: TransactionKind;
  at: number; // epoch ms
}

export interface EconomyState {
  cash: number;
  totalEarned: number;
  totalSpent: number;
  transactions: EconomyTransaction[];
}

export const MAX_TRANSACTION_HISTORY = 30;

export function createEconomyState(startingCash = 250): EconomyState {
  return {
    cash: startingCash,
    totalEarned: startingCash,
    totalSpent: 0,
    transactions: [],
  };
}

export function earnCash(
  state: EconomyState,
  amount: number,
  label: string,
  kind: TransactionKind = 'reward',
): number {
  const safe = Math.max(0, Math.round(amount));
  if (safe === 0) return state.cash;
  state.cash += safe;
  state.totalEarned += safe;
  state.transactions.unshift({
    id: `tx-${Date.now()}-${state.transactions.length}`,
    label,
    amount: safe,
    kind,
    at: Date.now(),
  });
  if (state.transactions.length > MAX_TRANSACTION_HISTORY) {
    state.transactions.length = MAX_TRANSACTION_HISTORY;
  }
  return state.cash;
}

export function spendCash(
  state: EconomyState,
  amount: number,
  label: string,
  kind: TransactionKind = 'shop',
): boolean {
  const safe = Math.max(0, Math.round(amount));
  if (safe === 0) return true;
  if (state.cash < safe) return false;
  state.cash -= safe;
  state.totalSpent += safe;
  state.transactions.unshift({
    id: `tx-${Date.now()}-${state.transactions.length}`,
    label,
    amount: -safe,
    kind,
    at: Date.now(),
  });
  if (state.transactions.length > MAX_TRANSACTION_HISTORY) {
    state.transactions.length = MAX_TRANSACTION_HISTORY;
  }
  return true;
}

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  price: number;
  effect:
    | { kind: 'heal'; amount: number }
    | { kind: 'maxHealthBoost'; bonus: number }
    | { kind: 'ammo'; weaponId: Exclude<WeaponId, 'unarmed'>; amount: number }
    | { kind: 'staminaRefill' };
}

export interface ShopDef {
  id: 'boteco' | 'farmacia' | 'camelodromo';
  title: string;
  subtitle: string;
  x: number;
  z: number;
  radius: number;
  openLabel: string;
  items: readonly ShopItem[];
}

export const WORLD_SHOPS: readonly ShopDef[] = [
  {
    id: 'boteco',
    title: 'Boteco do Zé Boleto',
    subtitle: 'Comida de estufa & café passado',
    x: 19.2,
    z: -15.4,
    radius: 3.4,
    openLabel: 'Aberto até madrugada',
    items: [
      {
        id: 'coxinha-vento',
        name: 'Coxinha de Vento',
        description: 'Crocante por fora, filosófica por dentro (+35 Vida).',
        price: 25,
        effect: { kind: 'heal', amount: 35 },
      },
      {
        id: 'litrinho-trincando',
        name: 'Litrinho Trincando',
        description: 'Suco de cevada artesanal da orla (+65 Vida).',
        price: 45,
        effect: { kind: 'heal', amount: 65 },
      },
      {
        id: 'cafe-turbo',
        name: 'Café Turbo do Zé',
        description: 'Restaura 100% do fôlego instantaneamente.',
        price: 30,
        effect: { kind: 'staminaRefill' },
      },
    ],
  },
  {
    id: 'farmacia',
    title: 'Farmácia Dose Certa',
    subtitle: 'Saúde rápida & proteção urbana',
    x: 38.5,
    z: -39.0,
    radius: 3.6,
    openLabel: '24 horas · Sempre aberta',
    items: [
      {
        id: 'curativo-express',
        name: 'Curativo Express',
        description: 'Recupera toda a sua Vida na hora.',
        price: 80,
        effect: { kind: 'heal', amount: 999 },
      },
      {
        id: 'colete-espuma',
        name: 'Colete de Espuma Reforçada',
        description: 'Aumenta Vida máxima em +25 e cura tudo.',
        price: 320,
        effect: { kind: 'maxHealthBoost', bonus: 25 },
      },
    ],
  },
  {
    id: 'camelodromo',
    title: 'Camelódromo do Zap',
    subtitle: 'Acessórios & munição alternativa',
    x: -29.0,
    z: -52.5,
    radius: 4.0,
    openLabel: 'Movimento intenso 08h–21h',
    items: [
      {
        id: 'ammo-pistol',
        name: 'Caixa Pistola Caneta 9 (+24)',
        description: 'Munição reserva compatível com Caneta 9.',
        price: 120,
        effect: { kind: 'ammo', weaponId: 'pistol', amount: 24 },
      },
      {
        id: 'ammo-smg',
        name: 'Caixa Rajada (+60)',
        description: 'Pente longo para a automática do bairro.',
        price: 210,
        effect: { kind: 'ammo', weaponId: 'smg', amount: 60 },
      },
      {
        id: 'ammo-shotgun',
        name: 'Cartuchos Tira-12 (+12)',
        description: 'Carga pesada para confrontos no Depósito.',
        price: 240,
        effect: { kind: 'ammo', weaponId: 'shotgun', amount: 12 },
      },
    ],
  },
];

export function findNearestShop(x: number, z: number): ShopDef | null {
  let best: ShopDef | null = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < WORLD_SHOPS.length; i++) {
    const s = WORLD_SHOPS[i];
    const dSq = (x - s.x) ** 2 + (z - s.z) ** 2;
    if (dSq <= s.radius * s.radius && dSq < bestDistSq) {
      bestDistSq = dSq;
      best = s;
    }
  }
  return best;
}
