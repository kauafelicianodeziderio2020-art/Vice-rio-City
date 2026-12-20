import type { WorldBounds } from '../core/types';
import type { CityBlock, RoadAxis, RoadIntersection } from './CityLayout';

/**
 * Plug-in city registry descriptor so future cities (Phase 5+) can be appended
 * seamlessly without rewriting terrain, collision, map, or streaming systems.
 */
export interface CityRegionSpec {
  id: string;
  name: string;
  subtitle: string;
  bounds: WorldBounds;
  northEdgeZ: number;
  hRoads: readonly RoadAxis[];
  vRoads: readonly RoadAxis[];
  intersections: readonly RoadIntersection[];
  blocks: readonly CityBlock[];
}

/**
 * Two real drivable highway bridges linking Vice Rio City (west bank, x = 192)
 * across Baía de Guanabarata to Niterói do Pix (east bank, x = 392).
 */
export const BAY_BRIDGES = [
  {
    id: 'ponte-boleto-longo',
    name: 'Ponte do Boleto Longo',
    z: -4,
    width: 14,
    startX: 186,
    endX: 396,
    crestHeight: 6.2,
    laneOffset: 3.1,
    hasPylons: true,
  },
  {
    id: 'via-expressa-baia',
    name: 'Via Expressa da Baía',
    z: -128,
    width: 12,
    startX: 186,
    endX: 396,
    crestHeight: 3.4,
    laneOffset: 2.75,
    hasPylons: false,
  },
] as const;

export const NITEROI_NORTH_EDGE = -154.5;
export const NITEROI_SOUTH_SHORE = 10.6;
export const NITEROI_BOUNDS: WorldBounds = {
  minX: 382,
  maxX: 766,
  minZ: -192,
  maxZ: 34,
};

/** Full combined dual-city playable world bounds (964 × 226 m = ~218.000 m²!). */
export const WORLD_BOUNDS: WorldBounds = {
  minX: -198,
  maxX: 766,
  minZ: -192,
  maxZ: 34,
};

export const NITEROI_H_ROADS: readonly RoadAxis[] = [
  {
    id: 'av-icarai-fake',
    name: 'Avenida Icaraí Fake',
    orientation: 'horizontal',
    coord: -4,
    width: 12,
    laneOffset: 2.75,
    minSpan: 392,
    maxSpan: 752,
  },
  {
    id: 'av-pix-central',
    name: 'Avenida do Pix Central',
    orientation: 'horizontal',
    coord: -52,
    width: 10,
    laneOffset: 2.3,
    minSpan: 392,
    maxSpan: 752,
  },
  {
    id: 'rua-startupeira',
    name: 'Rua dos Startupeiros',
    orientation: 'horizontal',
    coord: -100,
    width: 10,
    laneOffset: 2.3,
    minSpan: 392,
    maxSpan: 752,
  },
  {
    id: 'av-petroquimica',
    name: 'Avenida Petroquímica',
    orientation: 'horizontal',
    coord: -128,
    width: 10,
    laneOffset: 2.3,
    minSpan: 392,
    maxSpan: 752,
  },
  {
    id: 'perimetral-leste',
    name: 'Perimetral Niterói Norte',
    orientation: 'horizontal',
    coord: -148,
    width: 10,
    laneOffset: 2.3,
    minSpan: 392,
    maxSpan: 752,
  },
];

export const NITEROI_V_ROADS: readonly RoadAxis[] = [
  {
    id: 'av-ponte-chegada',
    name: 'Avenida Cabeça da Ponte',
    orientation: 'vertical',
    coord: 398,
    width: 12,
    laneOffset: 2.75,
    minSpan: -154,
    maxSpan: 2,
  },
  {
    id: 'av-fintech',
    name: 'Avenida Fintech',
    orientation: 'vertical',
    coord: 466,
    width: 10,
    laneOffset: 2.3,
    minSpan: -154,
    maxSpan: 2,
  },
  {
    id: 'rua-mac',
    name: 'Rua da Nave Futurista',
    orientation: 'vertical',
    coord: 534,
    width: 10,
    laneOffset: 2.3,
    minSpan: -154,
    maxSpan: 2,
  },
  {
    id: 'av-parque-verde',
    name: 'Avenida do Parque Verde',
    orientation: 'vertical',
    coord: 602,
    width: 10,
    laneOffset: 2.3,
    minSpan: -154,
    maxSpan: 2,
  },
  {
    id: 'av-refinaria',
    name: 'Avenida da Refinaria',
    orientation: 'vertical',
    coord: 670,
    width: 10,
    laneOffset: 2.3,
    minSpan: -154,
    maxSpan: 2,
  },
  {
    id: 'av-autodromo',
    name: 'Avenida do Autódromo',
    orientation: 'vertical',
    coord: 742,
    width: 12,
    laneOffset: 2.75,
    minSpan: -154,
    maxSpan: 2,
  },
];

const NITEROI_SIGNALS = new Set(['0,1', '0,2', '1,1', '1,2', '1,3', '2,2']);

export const NITEROI_INTERSECTIONS: readonly RoadIntersection[] = (() => {
  const list: RoadIntersection[] = [];
  for (let hi = 0; hi < NITEROI_H_ROADS.length; hi++) {
    const h = NITEROI_H_ROADS[hi];
    for (let vi = 0; vi < NITEROI_V_ROADS.length; vi++) {
      const v = NITEROI_V_ROADS[vi];
      list.push({
        id: `n-int-${hi}-${vi}`,
        hIndex: hi,
        vIndex: vi,
        x: v.coord,
        z: h.coord,
        halfW: v.width / 2,
        halfD: h.width / 2,
        hasTrafficLight: NITEROI_SIGNALS.has(`${hi},${vi}`),
        phaseOffset: (hi * 5 + vi * 7 + 3) % 24,
      });
    }
  }
  return list;
})();

export const NITEROI_BLOCKS: readonly CityBlock[] = (() => {
  const labels = [
    ['Vale do Pix Sul', 'Orla do Café', 'Arena do Vôlei Furado', 'Marina do Sol', 'Circuito Sul'],
    ['Vale do Pix Norte', 'Coworking Plaza', 'Parque da Laje Verde', 'Jardim Boteco', 'Circuito Centro'],
    ['Vila dos Estagiários', 'Residencial Nuvem', 'Parque Norte', 'Polo Petroquímico', 'Paddock Leste'],
    ['Garagem Norte', 'Bairro Tecnológico', 'Lagoa da Gambiarra', 'Refinaria Pix', 'Reta dos Boxes'],
  ];
  const blocks: CityBlock[] = [];
  for (let row = 0; row < NITEROI_H_ROADS.length - 1; row++) {
    const southRoad = NITEROI_H_ROADS[row];
    const northRoad = NITEROI_H_ROADS[row + 1];
    for (let col = 0; col < NITEROI_V_ROADS.length - 1; col++) {
      const westRoad = NITEROI_V_ROADS[col];
      const eastRoad = NITEROI_V_ROADS[col + 1];
      blocks.push({
        id: `n-block-${row}-${col}`,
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

export const SECOND_CITY_POIS = {
  garageEast: { x: 432, z: -115, radius: 5.8, label: 'Garagem do Estagiário' },
  repairEast: { x: 500, z: -14.5, radius: 5.2, label: 'Oficina Martelo Digital' },
  cafeDoor: { x: 500, z: -60.6, radius: 3.4, label: 'Entrar no Coworking do Pix' },
  raceStart: { x: 412, z: -13.5, radius: 4.5, label: 'Corrida da Ponte (R$ 800)' },
  courierStart: { x: 476, z: -14.0, radius: 4.2, label: 'Entrega Expresso do Pix (R$ 650)' },
  postoEast: { x: 432, z: -26, radius: 4.5, label: 'Posto Pix Turbo' },
  arenaCenter: { x: 568, z: -28 },
  parkLake: { x: 568, z: -76 },
} as const;

export const NITEROI_CITY_SPEC: CityRegionSpec = {
  id: 'niteroi-do-pix',
  name: 'Niterói do Pix',
  subtitle: 'Tecnologia, Estádio, Parque & Autódromo',
  bounds: NITEROI_BOUNDS,
  northEdgeZ: NITEROI_NORTH_EDGE,
  hRoads: NITEROI_H_ROADS,
  vRoads: NITEROI_V_ROADS,
  intersections: NITEROI_INTERSECTIONS,
  blocks: NITEROI_BLOCKS,
};

/** Returns the bridge deck elevation at (x, z) if on either bay bridge, else null. */
export function getBridgeElevationAt(x: number, z: number): number | null {
  for (let i = 0; i < BAY_BRIDGES.length; i++) {
    const b = BAY_BRIDGES[i];
    if (x >= b.startX && x <= b.endX && Math.abs(z - b.z) <= b.width / 2 + 0.35) {
      const t = (x - b.startX) / (b.endX - b.startX);
      // Smooth sine arch rising from curb height (0.16) to crest height over mid-bay
      const arch = Math.sin(t * Math.PI);
      return 0.04 + arch * arch * b.crestHeight;
    }
  }
  return null;
}

export function isOnBridgeRoad(x: number, z: number, margin = 0): boolean {
  for (let i = 0; i < BAY_BRIDGES.length; i++) {
    const b = BAY_BRIDGES[i];
    if (x >= b.startX - margin && x <= b.endX + margin && Math.abs(z - b.z) <= b.width / 2 + margin) {
      return true;
    }
  }
  return false;
}

/** Checks if (x, z) sits over open bay water (between the two cities, off bridges and south of the northern Serra belt). */
export function isInBayWater(x: number, z: number): boolean {
  if (x > 194 && x < 386 && z > -280 && z < 160 && !isOnBridgeRoad(x, z, 0.8)) {
    return true;
  }
  return false;
}
