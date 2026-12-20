export type PropertyKind = 'house' | 'apartment' | 'garage' | 'penthouse';

export interface PropertyDef {
  id: string;
  name: string;
  districtLabel: string;
  kind: PropertyKind;
  price: number;
  bonusGarageSlots: number;
  repBonus: number;
  description: string;
  x: number;
  z: number;
  radius: number;
}

export const WORLD_PROPERTIES: readonly PropertyDef[] = [
  {
    id: 'prop-quitinete-beco',
    name: 'Quitinete do Beco',
    districtLabel: 'Copacabana do Sul',
    kind: 'house',
    price: 1200,
    bonusGarageSlots: 1,
    repBonus: 60,
    description: 'Pequena casa com ponto de salvamento, descanso (cura 100% Vida) e +1 vaga de garagem.',
    x: 25.2,
    z: -33.5,
    radius: 3.6,
  },
  {
    id: 'prop-garagem-laje',
    name: 'Garagem da Laje',
    districtLabel: 'Distrito Automotivo',
    kind: 'garage',
    price: 1800,
    bonusGarageSlots: 2,
    repBonus: 90,
    description: 'Galpão privado para armazenar carros (+2 vagas extras) e salvar seu progresso.',
    x: -98.0,
    z: -102.0,
    radius: 4.5,
  },
  {
    id: 'prop-ape-poste',
    name: 'Apê Vista do Poste',
    districtLabel: 'Orla Icaraí Fake · São Carioca',
    kind: 'apartment',
    price: 2500,
    bonusGarageSlots: 2,
    repBonus: 120,
    description: 'Apartamento mobiliado na segunda ilha, cura total ao entrar e +2 vagas.',
    x: 424.0,
    z: -56.0,
    radius: 4.2,
  },
  {
    id: 'prop-cobertura-lebrao',
    name: 'Cobertura Lebrão',
    districtLabel: 'Lebrão · Zona Sul',
    kind: 'penthouse',
    price: 4800,
    bonusGarageSlots: 3,
    repBonus: 240,
    description: 'Terraço de luxo voltado para a baía e praias da Zona Sul (+3 vagas e alto prestígio).',
    x: -14.0,
    z: 96.0,
    radius: 5.0,
  },
];

export function computeMaxGarageSlots(ownedPropertyIds: readonly string[], baseSlots = 4): number {
  let bonus = 0;
  for (let i = 0; i < WORLD_PROPERTIES.length; i++) {
    if (ownedPropertyIds.includes(WORLD_PROPERTIES[i].id)) {
      bonus += WORLD_PROPERTIES[i].bonusGarageSlots;
    }
  }
  return baseSlots + bonus;
}

export function isPropertyOwned(ownedPropertyIds: readonly string[], propertyId: string): boolean {
  return ownedPropertyIds.includes(propertyId);
}

export function findNearestProperty(x: number, z: number): PropertyDef | null {
  let best: PropertyDef | null = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < WORLD_PROPERTIES.length; i++) {
    const p = WORLD_PROPERTIES[i];
    const dSq = (x - p.x) ** 2 + (z - p.z) ** 2;
    if (dSq <= p.radius * p.radius && dSq < bestDistSq) {
      bestDistSq = dSq;
      best = p;
    }
  }
  return best;
}
