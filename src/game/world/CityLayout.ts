import type { WorldBounds } from '../core/types';
import {
  BAY_BRIDGES,
  isInBayWater,
  isOnBridgeRoad,
  NITEROI_H_ROADS,
  NITEROI_NORTH_EDGE,
  NITEROI_V_ROADS,
  WORLD_BOUNDS,
} from './SecondCityLayout';

export interface RoadAxis {
  id: string;
  name: string;
  orientation: 'horizontal' | 'vertical';
  /** Center coordinate (Z for horizontal, X for vertical) */
  coord: number;
  width: number;
  /** Offset from centerline for right-hand lane travel */
  laneOffset: number;
  /** Start/end coordinate along the road's length */
  minSpan: number;
  maxSpan: number;
}

export interface RoadIntersection {
  id: string;
  hIndex: number;
  vIndex: number;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  hasTrafficLight: boolean;
  /** Stagger offset in seconds so green waves flow naturally */
  phaseOffset: number;
}

export interface CityBlock {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Single source of truth for the Phase 3 expanded road grid & district layout.
 * Zero Three.js coupling so Terrain, MinimapRenderer, WorldMapModal,
 * CityBuilder, NpcManager, TrafficManager, and Missions stay 100% synced.
 *
 * Coordinate convention: North = -Z, South/Ocean = +Z, East = +X, West = -X.
 * Exact Phase 1/2 origin (Av. Atlântida at z=-4, Rua do Boleto at x=0, spawn
 * at (0, 6.4)) is preserved verbatim.
 */
export { WORLD_BOUNDS };

/**
 * Full dual-city playable bounds spanning Vice Rio City (west), the two
 * drivable bay bridges, and Niterói do Pix (east): 964 × 226 m (~218.000 m²).
 */
export const PLAYABLE_BOUNDS: WorldBounds = WORLD_BOUNDS;

/** Northern edge where the flat urban road grid transitions into Morro do Wi-Fi Fraco. */
export const CITY_NORTH_EDGE = -133.5;

export const HORIZONTAL_ROADS: readonly RoadAxis[] = [
  {
    id: 'av-atlantida',
    name: 'Avenida Atlântida',
    orientation: 'horizontal',
    coord: -4,
    width: 12,
    laneOffset: 2.75,
    minSpan: -194,
    maxSpan: 194,
  },
  {
    id: 'av-central',
    name: 'Avenida Getúlio Bargas',
    orientation: 'horizontal',
    coord: -45,
    width: 10,
    laneOffset: 2.3,
    minSpan: -194,
    maxSpan: 194,
  },
  {
    id: 'rua-mirante',
    name: 'Rua do Mirante',
    orientation: 'horizontal',
    coord: -86,
    width: 10,
    laneOffset: 2.3,
    minSpan: -192,
    maxSpan: 192,
  },
  {
    id: 'av-gambiarra',
    name: 'Avenida Presidente Gambiarra',
    orientation: 'horizontal',
    coord: -128,
    width: 10,
    laneOffset: 2.3,
    minSpan: -192,
    maxSpan: 192,
  },
];

export const VERTICAL_ROADS: readonly RoadAxis[] = [
  {
    id: 'av-industrias',
    name: 'Avenida das Indústrias',
    orientation: 'vertical',
    coord: -182,
    width: 10,
    laneOffset: 2.3,
    minSpan: -133,
    maxSpan: 2,
  },
  {
    id: 'av-portuaria',
    name: 'Avenida Portuária',
    orientation: 'vertical',
    coord: -124,
    width: 10,
    laneOffset: 2.3,
    minSpan: -133,
    maxSpan: 2,
  },
  {
    id: 'rua-alfandega',
    name: 'Rua da Alfândega',
    orientation: 'vertical',
    coord: -60,
    width: 10,
    laneOffset: 2.3,
    minSpan: -133,
    maxSpan: 2,
  },
  {
    id: 'rua-do-boleto',
    name: 'Rua do Boleto',
    orientation: 'vertical',
    coord: 0,
    width: 8,
    laneOffset: 1.9,
    minSpan: -133,
    maxSpan: 2,
  },
  {
    id: 'av-presidente-pix',
    name: 'Avenida Presidente Pix',
    orientation: 'vertical',
    coord: 60,
    width: 10,
    laneOffset: 2.3,
    minSpan: -133,
    maxSpan: 2,
  },
  {
    id: 'rua-palmeiras',
    name: 'Rua das Palmeiras',
    orientation: 'vertical',
    coord: 124,
    width: 10,
    laneOffset: 2.3,
    minSpan: -133,
    maxSpan: 2,
  },
  {
    id: 'via-expressa-leste',
    name: 'Via Expressa Leste',
    orientation: 'vertical',
    coord: 182,
    width: 10,
    laneOffset: 2.3,
    minSpan: -133,
    maxSpan: 2,
  },
];

const SIGNALIZED_PAIRS = new Set([
  '0,2', '0,3', '0,4',
  '1,2', '1,3', '1,4',
  '2,2', '2,3', '2,4',
]);

export const INTERSECTIONS: readonly RoadIntersection[] = (() => {
  const list: RoadIntersection[] = [];
  for (let hi = 0; hi < HORIZONTAL_ROADS.length; hi++) {
    const h = HORIZONTAL_ROADS[hi];
    for (let vi = 0; vi < VERTICAL_ROADS.length; vi++) {
      const v = VERTICAL_ROADS[vi];
      list.push({
        id: `int-${hi}-${vi}`,
        hIndex: hi,
        vIndex: vi,
        x: v.coord,
        z: h.coord,
        halfW: v.width / 2,
        halfD: h.width / 2,
        hasTrafficLight: SIGNALIZED_PAIRS.has(`${hi},${vi}`),
        phaseOffset: (hi * 6 + vi * 4) % 24,
      });
    }
  }
  return list;
})();

export const CITY_BLOCKS: readonly CityBlock[] = (() => {
  const labels = [
    ['Polo Industrial Sul', 'Porto Sul', 'Copabacana Oeste', 'Copabacana Leste', 'Vila dos Ipês', 'Leme dos Boletos'],
    ['Polo Industrial Norte', 'Porto Norte', 'Camelódromo do Zap', 'Centro & Praça', 'Jardim Carioca', 'Parque Leste'],
    ['Distrito do Cimento', 'Distrito Automotivo', 'Beco da Antena', 'Subúrbio da Laje', 'Santa Gambiarra', 'Residencial Brisa'],
  ];
  const blocks: CityBlock[] = [];
  for (let row = 0; row < HORIZONTAL_ROADS.length - 1; row++) {
    const southRoad = HORIZONTAL_ROADS[row];
    const northRoad = HORIZONTAL_ROADS[row + 1];
    for (let col = 0; col < VERTICAL_ROADS.length - 1; col++) {
      const westRoad = VERTICAL_ROADS[col];
      const eastRoad = VERTICAL_ROADS[col + 1];
      blocks.push({
        id: `block-${row}-${col}`,
        label: labels[row][col],
        minX: westRoad.coord + westRoad.width / 2,
        maxX: eastRoad.coord - eastRoad.width / 2,
        minZ: northRoad.coord + northRoad.width / 2,
        maxZ: southRoad.coord - southRoad.width / 2,
      });
    }
  }
  return blocks;
})();

/** Walkable harbor pier extending south from the far-west port corner. */
export const HARBOR_WATER_MIN_X = -148;
export const HARBOR_PIER = { minX: -138, maxX: -130, minZ: 10, maxZ: 27 } as const;

/** Colorful tiled Escadaria do Wi-Fi & playable lookout terrace on the morro. */
export const ESCADARIA = {
  minX: -4.2,
  maxX: 4.2,
  startZ: -133.5,
  endZ: -149.0,
  miranteEndZ: -162.5,
  miranteMinX: -18,
  miranteMaxX: 18,
  miranteHeight: 5.8,
} as const;

/** Key interactive gameplay coordinates (Garagem, Repair, Interior Doors, Mission Contact). */
export const WORLD_POIS = {
  garage: { x: -84, z: -102, radius: 5.8, label: 'Garagem do Chinelão' },
  repair: { x: -76, z: -15.5, radius: 5.2, label: 'Oficina Martelinho de Ouro' },
  barDoor: { x: 15.5, z: -18.2, radius: 3.2, label: 'Entrar no Boteco do Zé Boleto' },
  depotDoor: { x: -102, z: -13.2, radius: 3.6, label: 'Entrar no Depósito do Zé' },
  missionContact: { x: 25.2, z: -22.5, radius: 3.4, label: 'Toninho do Pix' },
} as const;

/** Sidewalk inset margin from road edge for pedestrian routing. */
export const SIDEWALK_WALK_INSET = 2.05;

const BRIDGE_ROAD_AXES: readonly RoadAxis[] = BAY_BRIDGES.map((b) => ({
  id: b.id,
  name: b.name,
  orientation: 'horizontal' as const,
  coord: b.z,
  width: b.width,
  laneOffset: b.laneOffset,
  minSpan: b.startX,
  maxSpan: b.endX,
}));

export function getRoadAt(x: number, z: number, margin = 0): RoadAxis | null {
  for (let i = 0; i < HORIZONTAL_ROADS.length; i++) {
    const r = HORIZONTAL_ROADS[i];
    if (
      x >= r.minSpan - margin &&
      x <= r.maxSpan + margin &&
      Math.abs(z - r.coord) <= r.width / 2 + margin
    ) {
      return r;
    }
  }
  for (let i = 0; i < VERTICAL_ROADS.length; i++) {
    const r = VERTICAL_ROADS[i];
    if (
      z >= r.minSpan - margin &&
      z <= r.maxSpan + margin &&
      Math.abs(x - r.coord) <= r.width / 2 + margin
    ) {
      return r;
    }
  }
  for (let i = 0; i < BRIDGE_ROAD_AXES.length; i++) {
    const b = BRIDGE_ROAD_AXES[i];
    if (
      x >= b.minSpan - margin &&
      x <= b.maxSpan + margin &&
      Math.abs(z - b.coord) <= b.width / 2 + margin
    ) {
      return b;
    }
  }
  for (let i = 0; i < NITEROI_H_ROADS.length; i++) {
    const r = NITEROI_H_ROADS[i];
    if (
      x >= r.minSpan - margin &&
      x <= r.maxSpan + margin &&
      Math.abs(z - r.coord) <= r.width / 2 + margin
    ) {
      return r;
    }
  }
  for (let i = 0; i < NITEROI_V_ROADS.length; i++) {
    const r = NITEROI_V_ROADS[i];
    if (
      z >= r.minSpan - margin &&
      z <= r.maxSpan + margin &&
      Math.abs(x - r.coord) <= r.width / 2 + margin
    ) {
      return r;
    }
  }
  return null;
}

export function isOnAsphalt(x: number, z: number): boolean {
  return getRoadAt(x, z, 0) !== null;
}

export function isInsideCityGrid(x: number, z: number): boolean {
  if (x >= -188 && x <= 188 && z >= CITY_NORTH_EDGE && z <= 2.2) return true;
  if (x >= 390 && x <= 752 && z >= NITEROI_NORTH_EDGE && z <= 2.2) return true;
  if (isOnBridgeRoad(x, z, 0.2)) return true;
  return false;
}

/** Smooth 0..1 mask: 1 on asphalt roadway, 0 on raised sidewalk/curb. */
export function roadRecessMask(x: number, z: number, blend = 0.25): number {
  let maxMask = 0;
  const checkH = (roads: readonly RoadAxis[]) => {
    for (let i = 0; i < roads.length; i++) {
      const r = roads[i];
      if (x < r.minSpan - 12 || x > r.maxSpan + 12) continue;
      const d = Math.abs(z - r.coord) - (r.width / 2 - blend);
      if (d <= 0) return 1;
      if (d < blend * 2) {
        const t = 1 - d / (blend * 2);
        const s = t * t * (3 - 2 * t);
        if (s > maxMask) maxMask = s;
      }
    }
    return 0;
  };
  const checkV = (roads: readonly RoadAxis[]) => {
    for (let i = 0; i < roads.length; i++) {
      const r = roads[i];
      if (z < r.minSpan - blend || z > r.maxSpan + blend) continue;
      const d = Math.abs(x - r.coord) - (r.width / 2 - blend);
      if (d <= 0) return 1;
      if (d < blend * 2) {
        const t = 1 - d / (blend * 2);
        const s = t * t * (3 - 2 * t);
        if (s > maxMask) maxMask = s;
      }
    }
    return 0;
  };

  if (checkH(HORIZONTAL_ROADS) === 1) return 1;
  if (checkV(VERTICAL_ROADS) === 1) return 1;
  if (checkH(NITEROI_H_ROADS) === 1) return 1;
  if (checkV(NITEROI_V_ROADS) === 1) return 1;
  if (isOnBridgeRoad(x, z, 0)) return 1;
  return maxMask;
}

/** Checks whether a point sits on the coastal boardwalk or a sidewalk strip (safe for pedestrians). */
export function isOnSidewalk(x: number, z: number): boolean {
  if (isInBayWater(x, z)) return false;
  // Vice Rio coastal boardwalk
  if (z >= 4.4 && z <= 9.6 && x >= -188 && x <= 188) return true;
  // Niterói do Pix modern coastal promenade
  if (z >= 3.2 && z <= 9.6 && x >= 390 && x <= 752) return true;
  // City 1 interior sidewalks
  if (x >= -188 && x <= 188 && z >= -133 && z <= -10) return !isOnAsphalt(x, z);
  // City 2 interior sidewalks
  if (x >= 390 && x <= 752 && z >= NITEROI_NORTH_EDGE + 0.5 && z <= -10) return !isOnAsphalt(x, z);
  return false;
}
