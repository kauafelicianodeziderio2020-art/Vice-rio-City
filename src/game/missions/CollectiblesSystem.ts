import { ESCADARIA, HARBOR_PIER } from '../world/CityLayout';
import { MEGA_POIS } from '../world/MegaWorldLayout';
import { RIO_HALF_ISLAND_POIS } from '../world/RioGeography';
import { SECOND_CITY_POIS } from '../world/SecondCityLayout';

export interface CollectibleSpot {
  readonly id: string;
  readonly name: string;
  readonly region: string;
  readonly x: number;
  readonly z: number;
  readonly yOffset?: number;
}

export const COLLECTIBLE_CASH_REWARD = 350;
export const COLLECTIBLE_REP_REWARD = 40;
export const COLLECTIBLE_COMPLETION_CASH = 5000;
export const COLLECTIBLE_COMPLETION_REP = 300;
export const COLLECTIBLE_PICKUP_RADIUS = 2.6;

/**
 * 20 hidden "Boletos Dourados" distributed across Vice Rio City, São Carioca,
 * and the expanded outer regions (including the 3 Phase 7 scenic destinations).
 */
export const GOLDEN_BOLETOS: readonly CollectibleSpot[] = [
  { id: 'boleto-01-orla', name: 'Boleto do Calçadão', region: 'Copabacana', x: 64, z: 7.4 },
  { id: 'boleto-02-escadaria', name: 'Boleto do Mirante Wi-Fi', region: 'Morro do Wi-Fi', x: 0, z: ESCADARIA.miranteEndZ + 4.5 },
  { id: 'boleto-03-pier', name: 'Boleto do Píer da Guanabara', region: 'Zona Portuária', x: (HARBOR_PIER.minX + HARBOR_PIER.maxX) * 0.5, z: HARBOR_PIER.maxZ - 2.0 },
  { id: 'boleto-04-ipanemao', name: 'Boleto do Arpoador Fake', region: 'Praia de Ipanemão', x: RIO_HALF_ISLAND_POIS.ipanemao.x + 10, z: RIO_HALF_ISLAND_POIS.ipanemao.z - 4 },
  { id: 'boleto-05-lebrao', name: 'Boleto da Ponta do Lebrão', region: 'Lebrão', x: RIO_HALF_ISLAND_POIS.lebrao.x - 4, z: RIO_HALF_ISLAND_POIS.lebrao.z - 6 },
  { id: 'boleto-06-maracana', name: 'Boleto do Círculo Central', region: 'Estádio Maracanã', x: RIO_HALF_ISLAND_POIS.maracana.x, z: RIO_HALF_ISLAND_POIS.maracana.z },
  { id: 'boleto-07-cristo', name: 'Boleto da Esperança', region: 'Cristo da Esperança', x: RIO_HALF_ISLAND_POIS.cristo.x, z: RIO_HALF_ISLAND_POIS.cristo.z + 15 },
  { id: 'boleto-08-parque', name: 'Boleto da Laje Verde', region: 'São Carioca', x: SECOND_CITY_POIS.parkLake.x + 18, z: SECOND_CITY_POIS.parkLake.z - 10 },
  { id: 'boleto-09-arena', name: 'Boleto da Arena', region: 'São Carioca', x: SECOND_CITY_POIS.arenaCenter.x, z: SECOND_CITY_POIS.arenaCenter.z + 18 },
  { id: 'boleto-10-barra', name: 'Boleto da Lagoa', region: 'Barra da Esperança', x: MEGA_POIS.barraPlaza.x - 14, z: MEGA_POIS.barraPlaza.z - 12 },
  { id: 'boleto-11-forte', name: 'Boleto do Forte Oeste', region: 'Forte do Boleto', x: -736, z: 126 },
  { id: 'boleto-12-jacare', name: 'Boleto do Canal', region: 'Jacaré Velho', x: MEGA_POIS.jacareCanal.x + 18, z: MEGA_POIS.jacareCanal.z - 14 },
  { id: 'boleto-13-alto', name: 'Boleto da Rádio Pirata', region: 'Alto da Cruz', x: MEGA_POIS.altoRadioTower.x + 8, z: MEGA_POIS.altoRadioTower.z + 10 },
  { id: 'boleto-14-reserva', name: 'Boleto da Floresta', region: 'Reserva da Floresta', x: -232, z: -308 },
  { id: 'boleto-15-hotel', name: 'Boleto do Hotel Fantasma', region: 'Serra do Boleto', x: MEGA_POIS.hotelFantasma.x + 14, z: MEGA_POIS.hotelFantasma.z + 14 },
  { id: 'boleto-16-roca', name: 'Boleto da Vila do Sapo', region: 'Vale da Roça', x: MEGA_POIS.vilaDoSapo.x + 14, z: MEGA_POIS.vilaDoSapo.z - 12 },
  { id: 'boleto-17-usina', name: 'Boleto da Turbina', region: 'Usina Norte', x: MEGA_POIS.usinaNorte.x - 16, z: MEGA_POIS.usinaNorte.z + 16 },
  { id: 'boleto-18-cervejaria', name: 'Boleto da Cervejaria', region: 'Cervejaria Carioca', x: 1002, z: -222 },
  { id: 'boleto-19-lapa', name: 'Boleto dos Arcos', region: 'Lapa & Santa Teresa', x: MEGA_POIS.arcosDaLapa.x, z: MEGA_POIS.arcosDaLapa.z + 12 },
  { id: 'boleto-20-farol', name: 'Boleto do Farol', region: 'Ilha do Sol', x: MEGA_POIS.ilhaDoSolLighthouse.x - 10, z: MEGA_POIS.ilhaDoSolLighthouse.z + 8 },
];

export interface CollectResult {
  readonly spot: CollectibleSpot;
  readonly cashReward: number;
  readonly repReward: number;
  readonly foundCount: number;
  readonly totalCount: number;
  readonly completedAll: boolean;
}

export class CollectiblesSystem {
  private readonly collected = new Set<string>();
  private readonly validIds = new Set(GOLDEN_BOLETOS.map((b) => b.id));

  constructor(initialIds: readonly string[] = []) {
    this.hydrate(initialIds);
  }

  hydrate(ids: readonly string[]): void {
    this.collected.clear();
    for (const id of ids) {
      if (this.validIds.has(id)) {
        this.collected.add(id);
      }
    }
  }

  reset(): void {
    this.collected.clear();
  }

  has(id: string): boolean {
    return this.collected.has(id);
  }

  getFoundCount(): number {
    return this.collected.size;
  }

  getTotalCount(): number {
    return GOLDEN_BOLETOS.length;
  }

  getCollectedIds(): string[] {
    return Array.from(this.collected);
  }

  getRemainingSpots(): CollectibleSpot[] {
    return GOLDEN_BOLETOS.filter((b) => !this.collected.has(b.id));
  }

  tryCollectAt(x: number, z: number, radius = COLLECTIBLE_PICKUP_RADIUS): CollectResult | null {
    const rSq = radius * radius;
    for (let i = 0; i < GOLDEN_BOLETOS.length; i += 1) {
      const spot = GOLDEN_BOLETOS[i];
      if (this.collected.has(spot.id)) continue;
      const dx = x - spot.x;
      const dz = z - spot.z;
      if (dx * dx + dz * dz <= rSq) {
        this.collected.add(spot.id);
        const foundCount = this.collected.size;
        const totalCount = GOLDEN_BOLETOS.length;
        const completedAll = foundCount === totalCount;
        return {
          spot,
          cashReward: COLLECTIBLE_CASH_REWARD + (completedAll ? COLLECTIBLE_COMPLETION_CASH : 0),
          repReward: COLLECTIBLE_REP_REWARD + (completedAll ? COLLECTIBLE_COMPLETION_REP : 0),
          foundCount,
          totalCount,
          completedAll,
        };
      }
    }
    return null;
  }
}
