export interface RioLandmarkPoi {
  id: string;
  name: string;
  realInspiration: string;
  regionGroup: 'Zona Sul' | 'Centro & Histórico' | 'Zona Portuária' | 'Zona Norte';
  x: number;
  z: number;
  elevation: number;
}

/**
 * Exact real-Rio-inspired landmarks anchored on the Eastern/Southern Half
 * of Island 1 (Vice Rio City) matching the attached official map image
 * (/assets/aistudio/image_93416030.png).
 */
export const RIO_HALF_ISLAND_POIS = {
  cristo: {
    id: 'cristo-esperanca',
    name: 'Cristo da Esperança',
    realInspiration: 'Corcovado / Cristo Redentor',
    regionGroup: 'Zona Norte' as const,
    x: 52,
    z: -228,
    elevation: 44,
  },
  maracana: {
    id: 'estadio-maracana',
    name: 'Estádio Maracanã',
    realInspiration: 'Maracanã',
    regionGroup: 'Zona Norte' as const,
    x: -128,
    z: -206,
    elevation: 0.4,
  },
  tijuca: {
    id: 'tijuca-verde',
    name: 'Maciço da Tijuca',
    realInspiration: 'Floresta da Tijuca',
    regionGroup: 'Zona Norte' as const,
    x: -206,
    z: -195,
    elevation: 18,
  },
  ipanemao: {
    id: 'ipanemao',
    name: 'Praia de Ipanemão',
    realInspiration: 'Ipanema / Arpoador',
    regionGroup: 'Zona Sul' as const,
    x: 16,
    z: 74,
    elevation: 0.16,
  },
  lebrao: {
    id: 'lebrao',
    name: 'Ponta do Lebrão',
    realInspiration: 'Leblon',
    regionGroup: 'Zona Sul' as const,
    x: -18,
    z: 122,
    elevation: 0.16,
  },
} as const;

export const GEOGRAPHY_REPORT_MAPPING = [
  {
    city: 'Vice Rio City (Ilha Oeste — Metade Leste/Sul construída)',
    realRef: 'Zona Sul + Centro Histórico + Maracanã/Tijuca/Corcovado',
    fictionalAreas: 'Copacabana do Sul, Ipanemão, Lebrão, Largo da Garapa, Escadaria do Wi-Fi, Maracanã, Cristo da Esperança, Tijuca',
    status: 'Construída (Metade Leste/Sul em escala real orgânica)',
  },
  {
    city: 'Vice Rio City (Ilha Oeste — Metade Oeste planejada)',
    realRef: 'Barra da Tijuca / Jacarepaguá / Alto da Boa Vista',
    fictionalAreas: 'Barra da Esperança, Jacaré Velho, Alto da Cruz',
    status: 'Prevista para Fase 6 (indicada no Mapa Oficial)',
  },
  {
    city: 'São Carioca (Ilha Leste / Niterói do Pix)',
    realRef: 'Zona Portuária (Gamboa/Saúde) + Lapa + Santa Teresa + Ilha/Aeroporto',
    fictionalAreas: 'Porto Velho, Gamboa, Lapa, Santa Teresa, Vila do Povo, Praia do Povo, Ilha do Sol, Aeroporto Internacional',
    status: 'Conectada pelas 2 pontes (expansão orgânica prevista)',
  },
] as const;

/** Normalized UV coordinates (0..1) on /assets/aistudio/image_93416030.png for live world projection. */
export function worldToOfficialMapUV(x: number, z: number): { u: number; v: number } {
  // Core Vice Rio City (x: -220..195, z: -260..145) -> image center-west peninsula
  if (x >= -220 && x <= 240 && z >= -270 && z <= 160) {
    const u = 0.24 + ((x + 220) / 420) * 0.26;
    const v = 0.16 + ((z + 250) / 400) * 0.72;
    return { u: Math.max(0.04, Math.min(0.96, u)), v: Math.max(0.04, Math.min(0.96, v)) };
  }
  // Core East Island (São Carioca / Niterói do Pix x: 380..780) -> right island of image
  if (x >= 380 && x <= 780 && z >= -195 && z <= 90) {
    const u = 0.56 + ((x - 380) / 390) * 0.32;
    const v = 0.26 + ((z + 185) / 230) * 0.54;
    return { u: Math.max(0.04, Math.min(0.96, u)), v: Math.max(0.04, Math.min(0.96, v)) };
  }
  // Expanded GTA-scale mega regions mapped across full canvas (3800 × 2700 m)
  const u = (x + 1450) / 3800;
  const v = (z + 1350) / 2700;
  return { u: Math.max(0.04, Math.min(0.96, u)), v: Math.max(0.04, Math.min(0.96, v)) };
}

/**
 * True when (x, z) lies inside Estádio Maracanã's oval bowl, paved esplanade
 * (~75.4 x 61.1 m), or any of its four gate entry corridors.
 */
export function isInsideMaracanaClearZone(x: number, z: number, pad = 0): boolean {
  const mx = RIO_HALF_ISLAND_POIS.maracana.x;
  const mz = RIO_HALF_ISLAND_POIS.maracana.z;
  const dx = x - mx;
  const dz = z - mz;
  const rx = 82 + pad;
  const rz = 68 + pad;
  if ((dx * dx) / (rx * rx) + (dz * dz) / (rz * rz) <= 1) return true;
  // South & north gate approach avenues (Av. Presidente Gambiarra <-> Rodovia da Serra)
  if (Math.abs(dx) <= 18 + pad && z >= mz - 82 - pad && z <= -130) return true;
  // East & west gate entry aprons
  if (Math.abs(dz) <= 16 + pad && Math.abs(dx) <= 90 + pad) return true;
  return false;
}

/** True when (x, z) overlaps a protected northern landmark (Maracanã or Cristo summit). */
export function isInsideLandmarkClearZone(x: number, z: number, pad = 0): boolean {
  if (isInsideMaracanaClearZone(x, z, pad)) return true;
  const cx = RIO_HALF_ISLAND_POIS.cristo.x;
  const cz = RIO_HALF_ISLAND_POIS.cristo.z;
  const cr = 34 + pad;
  return (x - cx) * (x - cx) + (z - cz) * (z - cz) <= cr * cr;
}
