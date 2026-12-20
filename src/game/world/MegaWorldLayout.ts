import type { WorldBounds } from '../core/types';

/**
 * Single source of truth for the GTA-scale expanded Vice Rio territory (~10.26 km²: 3800 × 2700 m).
 * Preserves the exact original coordinates of Vice Rio City (x: -245..196, z: -265..145)
 * and São Carioca / Niterói do Pix (x: 384..780, z: -195..80).
 */
export const MEGA_WORLD_BOUNDS: WorldBounds = {
  minX: -1450,
  maxX: 2350,
  minZ: -1350,
  maxZ: 1350,
};

export interface MegaRegionDef {
  id: string;
  name: string;
  subtitle: string;
  biome: 'urban' | 'beach' | 'suburban' | 'hillside' | 'mountain' | 'rural' | 'port' | 'airport' | 'island' | 'abandoned';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerZ: number;
  baseElevation: number;
  isMajor: boolean;
}

export const MEGA_REGIONS: readonly MegaRegionDef[] = [
  // ---- Metade Oeste da Ilha 1 ----
  {
    id: 'barra-esperanca',
    name: 'Barra da Esperança',
    subtitle: 'Lagoa, Condomínios & Orla Oeste',
    biome: 'beach',
    minX: -760,
    maxX: -245,
    minZ: -130,
    maxZ: 220,
    centerX: -500,
    centerZ: 45,
    baseElevation: 0.4,
    isMajor: true,
  },
  {
    id: 'jacare-velho',
    name: 'Jacaré Velho',
    subtitle: 'Canais, Oficinas & Subúrbio Oeste',
    biome: 'suburban',
    minX: -860,
    maxX: -245,
    minZ: -440,
    maxZ: -130,
    centerX: -540,
    centerZ: -280,
    baseElevation: 1.2,
    isMajor: true,
  },
  {
    id: 'alto-da-cruz',
    name: 'Alto da Cruz',
    subtitle: 'Comunidade da Encosta & Mirante Oeste',
    biome: 'hillside',
    minX: -840,
    maxX: -245,
    minZ: -760,
    maxZ: -440,
    centerX: -540,
    centerZ: -580,
    baseElevation: 18.0,
    isMajor: true,
  },

  // ---- Serra do Norte, Zona Rural & Áreas Abandonadas ----
  {
    id: 'serra-do-boleto',
    name: 'Serra do Boleto',
    subtitle: 'Rodovia Sinuosa, Viaduto & Floresta',
    biome: 'mountain',
    minX: -245,
    maxX: 220,
    minZ: -640,
    maxZ: -280,
    centerX: -20,
    centerZ: -460,
    baseElevation: 24.0,
    isMajor: true,
  },
  {
    id: 'hotel-fantasma',
    name: 'Hotel Fantasma da Serra',
    subtitle: 'Área Abandonada · Alto da Estrada',
    biome: 'abandoned',
    minX: -120,
    maxX: 40,
    minZ: -580,
    maxZ: -440,
    centerX: -40,
    centerZ: -510,
    baseElevation: 28.0,
    isMajor: false,
  },
  {
    id: 'vale-da-roca',
    name: 'Vale da Roça · Vila do Sapo',
    subtitle: 'Sítios, Fazendas & Estradas de Terra',
    biome: 'rural',
    minX: -560,
    maxX: 420,
    minZ: -900,
    maxZ: -640,
    centerX: -60,
    centerZ: -770,
    baseElevation: 10.0,
    isMajor: true,
  },
  {
    id: 'usina-norte',
    name: 'Usina Desativada do Norte',
    subtitle: 'Complexo Industrial Abandonado',
    biome: 'abandoned',
    minX: 220,
    maxX: 520,
    minZ: -640,
    maxZ: -380,
    centerX: 370,
    centerZ: -510,
    baseElevation: 6.5,
    isMajor: true,
  },

  // ---- Expansão Leste de São Carioca ----
  {
    id: 'porto-velho',
    name: 'Porto Velho',
    subtitle: 'Docas do Norte & Armazéns Históricos',
    biome: 'port',
    minX: 386,
    maxX: 760,
    minZ: -380,
    maxZ: -195,
    centerX: 560,
    centerZ: -290,
    baseElevation: 0.4,
    isMajor: true,
  },
  {
    id: 'gamboa',
    name: 'Gamboa',
    subtitle: 'Galpões, Carga & Pátio Ferroviário',
    biome: 'port',
    minX: 760,
    maxX: 1060,
    minZ: -380,
    maxZ: -150,
    centerX: 910,
    centerZ: -265,
    baseElevation: 0.6,
    isMajor: true,
  },
  {
    id: 'lapa-santa-teresa',
    name: 'Lapa & Santa Teresa',
    subtitle: 'Arcos Coloniais & Bonde da Encosta',
    biome: 'hillside',
    minX: 760,
    maxX: 1080,
    minZ: -150,
    maxZ: 140,
    centerX: 920,
    centerZ: -10,
    baseElevation: 9.0,
    isMajor: true,
  },
  {
    id: 'aeroporto-internacional',
    name: 'Aeroporto Internacional',
    subtitle: 'Pista Principal, Hangares & Torre',
    biome: 'airport',
    minX: 1080,
    maxX: 1610,
    minZ: -330,
    maxZ: 120,
    centerX: 1340,
    centerZ: -100,
    baseElevation: 2.0,
    isMajor: true,
  },
  {
    id: 'vila-do-povo',
    name: 'Vila do Povo',
    subtitle: 'Comunidade Leste & Praça da Resistência',
    biome: 'urban',
    minX: 1040,
    maxX: 1480,
    minZ: 120,
    maxZ: 420,
    centerX: 1250,
    centerZ: 270,
    baseElevation: 5.5,
    isMajor: true,
  },
  {
    id: 'praia-do-povo',
    name: 'Praia do Povo',
    subtitle: 'Enseada Larga, Quiosques & Barcos',
    biome: 'beach',
    minX: 430,
    maxX: 1040,
    minZ: 120,
    maxZ: 420,
    centerX: 740,
    centerZ: 250,
    baseElevation: 0.35,
    isMajor: true,
  },
  {
    id: 'ilha-do-sol',
    name: 'Ilha do Sol',
    subtitle: 'Farol, Ponte Costeira & Enseada Secreta',
    biome: 'island',
    minX: 1180,
    maxX: 1620,
    minZ: 460,
    maxZ: 830,
    centerX: 1400,
    centerZ: 640,
    baseElevation: 1.5,
    isMajor: true,
  },
  // ---- Expansão GTA-Scale (4 novas regiões costeiras, alpinas e marítimas) ----
  {
    id: 'cabo-do-oeste',
    name: 'Cabo do Oeste & Praia Brava',
    subtitle: 'Falésias, Farol Oeste & Enseada do Surfe',
    biome: 'beach',
    minX: -1380,
    maxX: -840,
    minZ: -320,
    maxZ: 340,
    centerX: -1110,
    centerZ: 10,
    baseElevation: 1.2,
    isMajor: true,
  },
  {
    id: 'pico-neblina',
    name: 'Pico Neblina & Represa',
    subtitle: 'Serra Alpina, Mirante & Barragem Norte',
    biome: 'mountain',
    minX: -620,
    maxX: 440,
    minZ: -1280,
    maxZ: -900,
    centerX: -90,
    centerZ: -1090,
    baseElevation: 32.0,
    isMajor: true,
  },
  {
    id: 'marina-do-sol',
    name: 'Marina do Sol',
    subtitle: 'Píeres de Iates, Resort & Costa Leste',
    biome: 'beach',
    minX: 1610,
    maxX: 2240,
    minZ: -400,
    maxZ: 420,
    centerX: 1920,
    centerZ: 10,
    baseElevation: 0.9,
    isMajor: true,
  },
  {
    id: 'ponta-pescadores',
    name: 'Ponta dos Pescadores',
    subtitle: 'Vila Caiçara, Trapiches & Enseada Sul',
    biome: 'island',
    minX: 560,
    maxX: 1090,
    minZ: 460,
    maxZ: 880,
    centerX: 825,
    centerZ: 670,
    baseElevation: 1.1,
    isMajor: true,
  },
];

export const MAJOR_MEGA_REGION_IDS: readonly string[] = MEGA_REGIONS.filter((r) => r.isMajor).map((r) => r.id);

export interface Point2D {
  x: number;
  z: number;
}

function seededWave(angle: number, seed: number): number {
  return (
    Math.sin(angle * 2 + seed * 1.7) * 0.09 +
    Math.cos(angle * 3 - seed * 2.3) * 0.065 +
    Math.sin(angle * 5 + seed * 0.9) * 0.035
  );
}

/**
 * Generates a smooth, organic, curved coastline polygon for any MegaRegionDef
 * so the 3D terrain slabs, Tactical World Map, and Radar Minimap all share
 * the exact same natural curvy bay/island silhouettes (zero harsh squares!).
 */
export function getOrganicRegionPolygon(region: MegaRegionDef, segments = 32): Point2D[] {
  const cx = (region.minX + region.maxX) * 0.5;
  const cz = (region.minZ + region.maxZ) * 0.5;
  const rx = (region.maxX - region.minX) * 0.5;
  const rz = (region.maxZ - region.minZ) * 0.5;

  let seed = 0;
  for (let i = 0; i < region.id.length; i++) {
    seed += region.id.charCodeAt(i) * (i + 1);
  }
  const seedNorm = (seed % 97) * 0.13;

  // Islands use softer elliptical harmonic curves; coastal mainland regions use squircle-curved organic shapes
  const power = region.biome === 'island' ? 1.95 : region.biome === 'mountain' || region.biome === 'rural' ? 2.4 : 2.9;
  const pts: Point2D[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const baseX = Math.sign(ca) * Math.pow(Math.abs(ca), 2 / power);
    const baseZ = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / power);

    // Keep inner seams adjacent to Vice Rio / São Carioca fuller so roads stay solidly backed by land
    const wave = seededWave(a, seedNorm);
    const isOuterBoost = region.biome === 'island' ? 1.0 + wave * 1.15 : 1.0 + wave * 0.72;
    pts.push({
      x: cx + baseX * rx * isOuterBoost,
      z: cz + baseZ * rz * isOuterBoost,
    });
  }
  return pts;
}

export interface MegaRoadSegment {
  id: string;
  label: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  surface: 'asphalt' | 'dirt' | 'viaduct';
}

export const MEGA_HIGHWAYS: readonly MegaRoadSegment[] = [
  // Vice Rio West extension -> Barra da Esperança
  { id: 'rod-barra-sul', label: 'Av. das Américas Fake', x1: -192, z1: -4, x2: -720, z2: -4, width: 14, surface: 'asphalt' },
  { id: 'rod-barra-lagoa', label: 'Orla da Barra', x1: -245, z1: 88, x2: -690, z2: 88, width: 11, surface: 'asphalt' },
  { id: 'rod-barra-oeste', label: 'Avenida da Lagoa', x1: -520, z1: -4, x2: -520, z2: 145, width: 10, surface: 'asphalt' },
  { id: 'rod-jacare-eixo', label: 'Estrada do Jacaré', x1: -192, z1: -128, x2: -760, z2: -128, width: 12, surface: 'asphalt' },
  { id: 'rod-jacare-norte', label: 'Via Jacaré–Alto', x1: -520, z1: -4, x2: -520, z2: -640, width: 11, surface: 'asphalt' },
  { id: 'rod-alto-mirante', label: 'Subida do Alto da Cruz', x1: -520, z1: -640, x2: -760, z2: -560, width: 9, surface: 'asphalt' },
  // Serra do Boleto & Viaduto / Rural loop
  { id: 'rod-maracana-serra', label: 'Rodovia da Serra', x1: -128, z1: -262, x2: -128, z2: -510, width: 12, surface: 'asphalt' },
  { id: 'rod-serra-leste', label: 'Viaduto da Serra do Boleto', x1: -128, z1: -510, x2: 370, z2: -510, width: 12, surface: 'viaduct' },
  { id: 'rod-serra-rural', label: 'Estrada da Vila do Sapo', x1: -128, z1: -510, x2: -128, z2: -760, width: 9, surface: 'dirt' },
  { id: 'rod-rural-eixo', label: 'Estrada de Terra da Roça', x1: -520, z1: -760, x2: 370, z2: -760, width: 8, surface: 'dirt' },
  { id: 'rod-usina-porto', label: 'Ligação Usina–Porto Velho', x1: 370, z1: -760, x2: 520, z2: -280, width: 11, surface: 'asphalt' },
  { id: 'rod-serra-oeste', label: 'Contorno Alto–Vila do Sapo', x1: -520, z1: -640, x2: -128, z2: -760, width: 9, surface: 'dirt' },
  // São Carioca East Expansion
  { id: 'rod-porto-velho-norte', label: 'Perimetral Porto Velho', x1: 420, z1: -154, x2: 420, z2: -320, width: 12, surface: 'asphalt' },
  { id: 'rod-porto-gamboa', label: 'Avenida Portuária Leste', x1: 420, z1: -300, x2: 980, z2: -300, width: 12, surface: 'asphalt' },
  { id: 'rod-gamboa-lapa', label: 'Eixo Gamboa–Lapa', x1: 920, z1: -300, x2: 920, z2: 240, width: 12, surface: 'asphalt' },
  { id: 'rod-lapa-expresso', label: 'Via Expressa Leste', x1: 752, z1: -4, x2: 1160, z2: -4, width: 13, surface: 'asphalt' },
  { id: 'rod-aeroporto-acesso', label: 'Acesso Internacional', x1: 920, z1: -160, x2: 1210, z2: -160, width: 12, surface: 'asphalt' },
  { id: 'rod-vila-povo', label: 'Av. Vila do Povo', x1: 920, z1: 220, x2: 1360, z2: 220, width: 11, surface: 'asphalt' },
  { id: 'rod-praia-povo', label: 'Orla Praia do Povo', x1: 480, z1: 220, x2: 920, z2: 220, width: 11, surface: 'asphalt' },
  { id: 'rod-ilha-ponte', label: 'Ponte da Ilha do Sol', x1: 1360, z1: 220, x2: 1360, z2: 560, width: 11, surface: 'viaduct' },
  { id: 'rod-niteroi-praia', label: 'Descida Praia do Povo', x1: 500, z1: 4, x2: 500, z2: 220, width: 11, surface: 'asphalt' },
  { id: 'rod-niteroi-autodromo-sul', label: 'Anel do Autódromo Sul', x1: 706, z1: 4, x2: 706, z2: 220, width: 10, surface: 'asphalt' },
  // New GTA-Scale outer ring & scenic highways (28 total)
  { id: 'rod-cabo-oeste-sul', label: 'Rodovia Costeira do Oeste', x1: -720, z1: -4, x2: -1240, z2: -4, width: 13, surface: 'asphalt' },
  { id: 'rod-cabo-praia-brava', label: 'Estrada da Praia Brava', x1: -1120, z1: -260, x2: -1120, z2: 240, width: 11, surface: 'asphalt' },
  { id: 'rod-pico-neblina-subida', label: 'Estrada Alpina do Pico Neblina', x1: -128, z1: -760, x2: -128, z2: -1160, width: 11, surface: 'asphalt' },
  { id: 'rod-pico-neblina-cume', label: 'Anel da Represa Norte', x1: -520, z1: -1080, x2: 340, z2: -1080, width: 10, surface: 'dirt' },
  { id: 'rod-marina-do-sol', label: 'Avenida Marina do Sol', x1: 1160, z1: -4, x2: 2120, z2: -4, width: 13, surface: 'asphalt' },
  { id: 'rod-pescadores-ponte', label: 'Ponte Ponta dos Pescadores', x1: 825, z1: 220, x2: 825, z2: 580, width: 11, surface: 'viaduct' },
];

export const MEGA_POIS = {
  barraLagoon: { x: -460, z: 32, rx: 105, rz: 48 },
  barraPlaza: { x: -560, z: -26, label: 'Centro Comercial da Barra' },
  jacareCanal: { x: -420, z: -260 },
  altoRadioTower: { x: -640, z: -610, label: 'Rádio Pirata do Alto' },
  hotelFantasma: { x: -40, z: -510, label: 'Hotel Fantasma da Serra' },
  vilaDoSapo: { x: -128, z: -760, label: 'Vila do Sapo' },
  seuJoaoFarm: { x: -340, z: -740, label: 'Sítio do Seu João' },
  usinaNorte: { x: 370, z: -510, label: 'Usina Desativada do Norte' },
  portoVelhoCrane: { x: 560, z: -310, label: 'Docas de Porto Velho' },
  gamboaYard: { x: 910, z: -260, label: 'Pátio da Gamboa' },
  arcosDaLapa: { x: 865, z: -42, label: 'Arcos da Lapa' },
  santaTeresa: { x: 960, z: 48, label: 'Bonde de Santa Teresa' },
  aeroportoRunway: { x: 1360, z: -120, length: 420, width: 32, label: 'Pista 09/27 · Aeroporto Internacional' },
  aeroportoTerminal: { x: 1200, z: -200, label: 'Terminal Vice Rio Internacional' },
  vilaDoPovoPlaza: { x: 1240, z: 250, label: 'Praça da Vila do Povo' },
  praiaDoPovoKiosk: { x: 740, z: 268, label: 'Quiosque da Praia do Povo' },
  ilhaDoSolLighthouse: { x: 1465, z: 685, label: 'Farol da Ilha do Sol' },
  enseadaSecreta: { x: 1280, z: 710, label: 'Enseada Secreta' },
  caboOesteLighthouse: { x: -1290, z: 165, label: 'Farol do Cabo do Oeste' },
  picoNeblinaDam: { x: -90, z: -1120, label: 'Barragem & Observatório Pico Neblina' },
  marinaDoSolPiers: { x: 1990, z: 140, label: 'Píeres da Marina do Sol' },
  pescadoresPier: { x: 825, z: 740, label: 'Trapiche dos Pescadores' },
  // New gas stations across mega map
  gasStations: [
    { id: 'posto-barra', name: 'Posto Lagoa Azul', x: -495, z: -34 },
    { id: 'posto-serra', name: 'Posto Mirante da Serra', x: -102, z: -485 },
    { id: 'posto-roca', name: 'Posto do Sapo', x: -158, z: -735 },
    { id: 'posto-aero', name: 'Posto Pista Livre', x: 1120, z: -140 },
    { id: 'posto-cabo-oeste', name: 'Posto Praia Brava', x: -1060, z: -34 },
    { id: 'posto-marina', name: 'Posto Marina do Sol', x: 1840, z: -34 },
  ],
} as const;

export function isOnMegaRoad(x: number, z: number, pad = 0): boolean {
  for (let i = 0; i < MEGA_HIGHWAYS.length; i++) {
    const r = MEGA_HIGHWAYS[i];
    const dx = r.x2 - r.x1;
    const dz = r.z2 - r.z1;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 1e-4) continue;
    const t = Math.max(0, Math.min(1, ((x - r.x1) * dx + (z - r.z1) * dz) / lenSq));
    const px = r.x1 + dx * t;
    const pz = r.z1 + dz * t;
    const half = r.width * 0.5 + pad;
    if ((x - px) * (x - px) + (z - pz) * (z - pz) <= half * half) {
      return true;
    }
  }
  return false;
}

export function isInsideMegaLand(x: number, z: number): boolean {
  // Ilha do Sol connected via bridge south-east
  const inIlhaSol = x >= 1180 && x <= 1620 && z >= 480 && z <= 820;
  if (inIlhaSol) return true;
  // Ponta dos Pescadores connected via causeway south-central east
  const inPescadores = x >= 560 && x <= 1090 && z >= 460 && z <= 880;
  if (inPescadores) return true;
  // Causeway bridges
  if (x >= 1345 && x <= 1375 && z >= 380 && z <= 520) return true;
  if (x >= 810 && x <= 840 && z >= 220 && z <= 580) return true;
  // Cabo do Oeste & Praia Brava headland
  if (x >= -1380 && x <= -840 && z >= -320 && z <= 340) return true;
  // Pico Neblina alpine ridge
  if (x >= -620 && x <= 440 && z >= -1280 && z <= -900) return true;
  // Marina do Sol resort coast
  if (x >= 1610 && x <= 2240 && z >= -400 && z <= 420) return true;
  // Core & Western Island 1 + Northern Serra/Rural belt
  if (x >= -880 && x <= 196 && z >= -890 && z <= 200) return true;
  if (x >= -560 && x <= 520 && z >= -900 && z <= -310) return true;
  // Eastern Island (São Carioca, Porto Velho, Gamboa, Lapa, Airport, Vila/Praia do Povo)
  if (x >= 384 && x <= 1620 && z >= -390 && z <= 390) return true;
  return false;
}

/** Smooth organic elevation contribution for the expanded GTA-scale mega regions. */
export function getMegaRegionElevation(x: number, z: number): number | null {
  // Ilha do Sol bridge deck
  if (x >= 1350 && x <= 1370 && z >= 220 && z <= 560) {
    const t = (z - 220) / 340;
    const arch = Math.sin(t * Math.PI) * 6.5;
    return 1.6 + arch;
  }
  // Ponta dos Pescadores causeway bridge deck
  if (x >= 815 && x <= 835 && z >= 220 && z <= 580) {
    const t = (z - 220) / 360;
    return 1.4 + Math.sin(t * Math.PI) * 5.6;
  }
  // Ponta dos Pescadores island terrain
  if (x >= 560 && x <= 1090 && z >= 460 && z <= 880) {
    const lx = (x - 825) / 260;
    const lz = (z - 670) / 200;
    const r = Math.hypot(lx, lz);
    if (r > 1.05) return -1.8;
    const shore = Math.max(0, 1 - r);
    return 0.25 + Math.pow(shore, 1.25) * 6.2 + Math.sin(x * 0.025) * 0.9;
  }
  // Cabo do Oeste & Praia Brava cliffs
  if (x >= -1380 && x <= -840 && z >= -320 && z <= 340) {
    if (isOnMegaRoad(x, z, 2)) return 2.2;
    const cliffT = Math.max(0, Math.min(1, (-900 - x) / 340));
    if (z > 200) return Math.max(-1.6, 0.45 - (z - 200) * 0.04);
    return 0.8 + cliffT * 9.5 + Math.sin(z * 0.02) * 1.4;
  }
  // Pico Neblina alpine mountain ridge
  if (x >= -620 && x <= 440 && z >= -1280 && z <= -900) {
    if (Math.hypot(x + 90, z + 1120) < 62) return 29.0; // flat observatory / dam deck
    const t = Math.max(0, Math.min(1, (-900 - z) / 320));
    return 12.0 + t * 24.0 + Math.sin(x * 0.018) * 4.5 + Math.cos(z * 0.024) * 3.8;
  }
  // Marina do Sol resort coast
  if (x >= 1610 && x <= 2240 && z >= -400 && z <= 420) {
    if (x > 2140) return Math.max(-1.6, 0.4 - (x - 2140) * 0.05);
    return 0.75 + Math.max(0, Math.sin(z * 0.014) * 1.2);
  }
  // Serra viaduct deck
  if (x >= -128 && x <= 370 && Math.abs(z + 510) <= 7.5) {
    return 18.0 + Math.sin(((x + 128) / 498) * Math.PI) * 4.2;
  }
  // Ilha do Sol island terrain
  if (x >= 1180 && x <= 1620 && z >= 460 && z <= 840) {
    const lx = (x - 1400) / 210;
    const lz = (z - 650) / 180;
    const r = Math.hypot(lx, lz);
    if (r > 1.05) return -1.8;
    const shore = Math.max(0, 1 - r);
    const hill = Math.pow(shore, 1.3) * 8.5 + Math.sin(x * 0.03) * Math.cos(z * 0.035) * 1.4;
    return 0.2 + hill;
  }
  // Airport plateau (flat runway 09/27!)
  if (x >= 1090 && x <= 1610 && z >= -330 && z <= 110) {
    return 1.6;
  }
  // Rural Vale da Roça & Vila do Sapo
  if (z < -620 && x >= -620 && x <= 480) {
    const roll = Math.sin(x * 0.015) * 1.6 + Math.cos(z * 0.018) * 1.4;
    // Keep Vila do Sapo town center gentle & flat
    const townDist = Math.hypot(x + 128, z + 760);
    if (townDist < 90) return 8.2;
    return 8.2 + roll;
  }
  // Serra do Boleto mountains
  if (z < -280 && z >= -620 && x >= -245 && x <= 220) {
    const hDist = Math.hypot(x + 40, z + 510);
    if (hDist < 55) return 22.0; // flat Hotel Fantasma plateau
    const ridge = 14.0 + Math.sin(x * 0.022) * 5.2 + Math.cos(z * 0.028) * 4.5;
    return Math.max(4.0, ridge);
  }
  // Usina Desativada plateau
  if (x >= 220 && x <= 520 && z >= -620 && z <= -380) {
    return 6.0;
  }
  // Barra da Esperança lagoon & coastal flats
  if (x < -245 && x >= -820 && z >= -130 && z <= 220) {
    const ldx = (x - MEGA_POIS.barraLagoon.x) / MEGA_POIS.barraLagoon.rx;
    const ldz = (z - MEGA_POIS.barraLagoon.z) / MEGA_POIS.barraLagoon.rz;
    if (ldx * ldx + ldz * ldz < 0.92 && !isOnMegaRoad(x, z, 2)) {
      return -1.4;
    }
    if (z > 135) {
      return Math.max(-1.6, 0.35 - (z - 135) * 0.035);
    }
    return 0.35;
  }
  // Jacaré Velho suburban flats
  if (x < -245 && x >= -880 && z >= -440 && z < -130) {
    return 1.1 + Math.sin(x * 0.02) * 0.35;
  }
  // Alto da Cruz hillside
  if (x < -245 && x >= -880 && z >= -780 && z < -440) {
    const t = Math.min(1, (-440 - z) / 280);
    return 1.5 + t * 18.0 + Math.sin(x * 0.024) * 1.4;
  }
  // Porto Velho & Gamboa docks
  if (x >= 384 && x <= 1060 && z < -195 && z >= -390) {
    return 0.35;
  }
  // Lapa & Santa Teresa — seamless flush transition from São Carioca east edge (x=752..1090)!
  if (x >= 760 && x < 1090 && z >= -150 && z <= 120) {
    if (isOnMegaRoad(x, z, 5)) {
      return 0.08;
    }
    return 0.16;
  }
  // Praia do Povo & Vila do Povo
  if (x >= 430 && x <= 1480 && z > 120 && z <= 420) {
    if (z > 310 && x < 1040) {
      return Math.max(-1.6, 0.3 - (z - 310) * 0.03);
    }
    if (x > 1040) {
      const seamT = Math.max(0, Math.min(1, (x - 1040) / 90));
      const smoothSeam = seamT * seamT * (3 - 2 * seamT);
      return 0.35 + smoothSeam * (2.6 + Math.sin(x * 0.018) * 1.1);
    }
    return 0.35;
  }
  return null;
}

/** Projects mega world coordinates uniformly across MEGA_WORLD_BOUNDS to map canvas UVs (0..1). */
export function megaWorldToOfficialMapUV(x: number, z: number): { u: number; v: number } {
  const u = (x - MEGA_WORLD_BOUNDS.minX) / (MEGA_WORLD_BOUNDS.maxX - MEGA_WORLD_BOUNDS.minX);
  const v = (z - MEGA_WORLD_BOUNDS.minZ) / (MEGA_WORLD_BOUNDS.maxZ - MEGA_WORLD_BOUNDS.minZ);
  return { u: Math.max(0.03, Math.min(0.97, u)), v: Math.max(0.03, Math.min(0.97, v)) };
}
