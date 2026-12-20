import type { SurfaceType } from '../core/types';
import {
  CITY_NORTH_EDGE,
  ESCADARIA,
  HARBOR_PIER,
  isOnAsphalt,
  PLAYABLE_BOUNDS,
  roadRecessMask,
} from './CityLayout';

import {
  getBridgeElevationAt,
  isOnBridgeRoad,
  NITEROI_NORTH_EDGE,
  NITEROI_SOUTH_SHORE,
  SECOND_CITY_POIS,
} from './SecondCityLayout';
import { getMegaRegionElevation, isOnMegaRoad, MEGA_WORLD_BOUNDS } from './MegaWorldLayout';

export { PLAYABLE_BOUNDS, MEGA_WORLD_BOUNDS };

export const WATER_LEVEL = -0.58;
export const CURB_HEIGHT = 0.16;

export const PLAYER_SPAWN = {
  x: 0,
  z: 6.4,
  facingYaw: Math.PI, // Facing north (-Z) toward Av. Atlântida & Rua do Boleto
} as const;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Pure elevation function shared between rendering, prop grounding, NPCs,
 * vehicles, police, and player simulation across BOTH cities, bay bridges & Phase 6 mega world.
 */
export function groundHeightAt(x: number, z: number): number {
  // Seamless drivable highway bridge arches across Baía de Guanabarata!
  const bridgeY = getBridgeElevationAt(x, z);
  if (bridgeY !== null) {
    return bridgeY;
  }

  // Phase 6 mega regions strictly outside preserved Phase 1–5 urban cores
  const inCoreWest = x >= -245 && x <= 196 && z >= -265 && z <= 145;
  const inCoreEast = x >= 384 && x <= 752 && z >= -195 && z <= 80;
  if (!inCoreWest && !inCoreEast) {
    const megaY = getMegaRegionElevation(x, z);
    if (megaY !== null) return megaY;
  }

  // Smooth east transition band (x=752..780) connecting São Carioca flat avenues to Lapa & Via Expressa Leste
  if (x > 752 && x <= 780 && z >= -195 && z <= 80) {
    const coreH = z > 10.1 ? CURB_HEIGHT * (1 - smoothstep(10.1, NITEROI_SOUTH_SHORE, z)) - 0.04 * smoothstep(10.1, NITEROI_SOUTH_SHORE, z) : z >= 2.25 ? CURB_HEIGHT : CURB_HEIGHT * (1 - roadRecessMask(x, z, 0.25));
    const megaH = getMegaRegionElevation(x, z);
    if (megaH !== null) {
      const t = smoothstep(752, 780, x);
      return coreH * (1 - t) + megaH * t;
    }
    return coreH;
  }

  // Open water channel between Vice Rio City (x=194) and Niterói do Pix (x=386).
  if (x > 196 && x < 384) {
    return WATER_LEVEL - 1.2;
  }

  // ----- CITY 2: NITERÓI DO PIX (x >= 384) -----
  if (x >= 384) {
    // Southern beach sand sloping into bay
    if (z > NITEROI_SOUTH_SHORE) {
      const slope = smoothstep(NITEROI_SOUTH_SHORE, 34, z);
      return -0.04 - slope * 1.1;
    }
    if (z > 10.1) {
      const t = smoothstep(10.1, NITEROI_SOUTH_SHORE, z);
      return CURB_HEIGHT * (1 - t) - 0.04 * t;
    }
    // Modern coastal promenade (Orla de Icaraí Fake)
    if (z >= 2.25) return CURB_HEIGHT;

    // Flat urban road grid with recessed asphalt
    if (z >= NITEROI_NORTH_EDGE) {
      // Gentle sunken reflecting pond inside Parque da Laje Verde
      const ldx = x - SECOND_CITY_POIS.parkLake.x;
      const ldz = z - SECOND_CITY_POIS.parkLake.z;
      if (ldx * ldx + ldz * ldz < 14 * 14) {
        return -0.25;
      }
      const mask = roadRecessMask(x, z, 0.25);
      return CURB_HEIGHT * (1 - mask);
    }

    // Gentle green hills north of Perimetral Niterói Norte
    const ramp = smoothstep(NITEROI_NORTH_EDGE, NITEROI_NORTH_EDGE - 14, z) * 3.2;
    const steep = z < NITEROI_NORTH_EDGE - 14 ? Math.pow((NITEROI_NORTH_EDGE - 14 - z) / 50, 1.15) * 12.5 : 0;
    const wave = Math.sin(x * 0.036) * 1.6 + Math.cos(z * 0.06) * 0.8;
    return CURB_HEIGHT + ramp + steep + wave * smoothstep(NITEROI_NORTH_EDGE, NITEROI_NORTH_EDGE - 20, z);
  }

  // ----- CITY 1: VICE RIO CITY (x <= 196, preserved verbatim) -----
  // Walkable wooden harbor pier on the far-west port corner.
  if (
    x >= HARBOR_PIER.minX &&
    x <= HARBOR_PIER.maxX &&
    z >= HARBOR_PIER.minZ &&
    z <= HARBOR_PIER.maxZ
  ) {
    return CURB_HEIGHT + 0.06;
  }

  // Beach sand sloping gently south toward the ocean (preserving open ocean at (0, 36)).
  if (z > 10.6) {
    // Promenade causeway east of center leading south to Ipanemão
    if (x >= 16 && x <= 32 && z <= 58) {
      return 0.42;
    }
    // Praia de Ipanemão crescent peninsula (keeps (0, 36) open ocean)
    const ipDx = (x - 10) / 48;
    const ipDz = (z - 70) / 26;
    if (ipDx * ipDx + ipDz * ipDz <= 1.0) {
      return 0.24;
    }
    // Connecting coastal avenue between Ipanemão and Lebrão
    if (x >= -24 && x <= 8 && z >= 68 && z <= 108) {
      return 0.28;
    }
    // Ponta do Lebrão peninsula & Cobertura Lebrão platform
    const lbDx = (x + 18) / 40;
    const lbDz = (z - 114) / 32;
    if (lbDx * lbDx + lbDz * lbDz <= 1.0) {
      return 0.28;
    }
    const sandSlope = smoothstep(10.6, 36, z);
    const farDrop = z > 36 ? (z - 36) * 0.08 : 0;
    return -0.04 - sandSlope * 1.05 - Math.min(farDrop, 4.0);
  }

  // Smooth drop from boardwalk to sand (10.1 -> 10.6).
  if (z > 10.1) {
    const t = smoothstep(10.1, 10.6, z);
    return CURB_HEIGHT * (1 - t) + -0.04 * t;
  }

  // Boardwalk (calçadão).
  if (z >= 2.25) {
    return CURB_HEIGHT;
  }

  // Flat urban grid (CITY_NORTH_EDGE to +2.25) with smoothly recessed asphalt roads.
  if (z >= CITY_NORTH_EDGE) {
    const mask = roadRecessMask(x, z, 0.25);
    return CURB_HEIGHT * (1 - mask);
  }

  // Rising hillside of Morro do Wi-Fi Fraco north of Av. Presidente Gambiarra.
  const footStart = CITY_NORTH_EDGE;
  const footMid = footStart - 9.5;
  const footRamp = smoothstep(footStart, footMid, z) * 2.4;
  const steepSlope = z < footMid ? Math.pow((footMid - z) / 68, 1.18) * 21.0 : 0;
  const ridgeWave =
    z < footMid - 3 ? Math.sin(x * 0.042 + 0.6) * 2.2 + Math.cos(x * 0.088 - 0.3) * 1.0 : 0;
  const waveMask = smoothstep(footMid, footMid - 25, z);
  const rawHill = CURB_HEIGHT + footRamp + steepSlope + ridgeWave * waveMask;

  // Walkable Escadaria do Wi-Fi ramp up to the flat Mirante terrace.
  if (z >= ESCADARIA.endZ && z < ESCADARIA.startZ) {
    const stairBlendX = 1 - smoothstep(ESCADARIA.maxX, ESCADARIA.maxX + 2.8, Math.abs(x));
    if (stairBlendX > 0) {
      const climbT = (ESCADARIA.startZ - z) / (ESCADARIA.startZ - ESCADARIA.endZ);
      const stairY = CURB_HEIGHT + climbT * (ESCADARIA.miranteHeight - CURB_HEIGHT);
      return rawHill * (1 - stairBlendX) + stairY * stairBlendX;
    }
  }

  // Flat Mirante do 1 Tracinho lookout deck.
  if (z >= ESCADARIA.miranteEndZ - 3 && z <= ESCADARIA.endZ + 1) {
    const deckX = 1 - smoothstep(ESCADARIA.miranteMaxX - 1.5, ESCADARIA.miranteMaxX + 4.0, Math.abs(x));
    const deckZ =
      z < ESCADARIA.miranteEndZ
        ? 1 - smoothstep(ESCADARIA.miranteEndZ, ESCADARIA.miranteEndZ - 3, z)
        : 1;
    const blend = deckX * deckZ;
    if (blend > 0) {
      return rawHill * (1 - blend) + ESCADARIA.miranteHeight * blend;
    }
  }

  // Estádio Maracanã flat oval esplanade (-128, -206; matches 75.4 x 61.1 m plaza disc)
  const mdx = x + 128;
  const mdz = z + 206;
  const mEllip = Math.hypot(mdx / 76, mdz / 62);
  let h = rawHill;
  if (mEllip < 1.38) {
    const mBlend = 1 - smoothstep(1.0, 1.38, mEllip);
    h = h * (1 - mBlend) + 0.4 * mBlend;
  }

  // Smooth south access avenue ramp tying Av. Presidente Gambiarra (CITY_NORTH_EDGE) to the esplanade (-146)
  if (Math.abs(mdx) < 17.5 && z >= -152 && z < CITY_NORTH_EDGE) {
    const tRamp = Math.max(0, Math.min(1, (CITY_NORTH_EDGE - z) / (CITY_NORTH_EDGE - -146)));
    const roadY = CURB_HEIGHT + tRamp * (0.4 - CURB_HEIGHT);
    const blendX = 1 - smoothstep(9.0, 17.5, Math.abs(mdx));
    const blendZ = z < -146 ? 1 - smoothstep(-146, -152, z) : 1;
    const blend = blendX * blendZ;
    if (blend > 0) {
      h = h * (1 - blend) + roadY * blend;
    }
  }
  if (mEllip < 1.38 || (Math.abs(mdx) < 17.5 && z >= -152 && z < CITY_NORTH_EDGE)) {
    return h;
  }

  // Cristo da Esperança Corcovado summit (52, -228)
  const cdx = x - 52;
  const cdz = z + 228;
  const cDist = Math.hypot(cdx, cdz);
  if (cDist < 54) {
    const cBlend = 1 - smoothstep(14, 54, cDist);
    return rawHill * (1 - cBlend) + 44.0 * cBlend;
  }

  return rawHill;
}

export function getSurfaceType(x: number, z: number): SurfaceType {
  if (isOnBridgeRoad(x, z, 0.2) || isOnMegaRoad(x, z, 0.2)) return 'asphalt';
  if (x >= 384) {
    if (z > 10.3) return 'sand';
    if (z >= 2.0) return 'boardwalk';
    if (isOnAsphalt(x, z)) return 'asphalt';
    if (z < NITEROI_NORTH_EDGE) return 'slope';
    if (x >= 607 && x <= 736 && z <= -57 && z >= -143) return 'concrete';
    if (x >= 675 && x <= 736 && z <= -10 && z >= -47) return 'asphalt';
    return 'sidewalk';
  }
  if (z > 10.3) return 'sand';
  if (z >= 2.0) return 'boardwalk';
  if (isOnAsphalt(x, z)) return 'asphalt';
  if (z < CITY_NORTH_EDGE) {
    if (Math.abs(x) <= ESCADARIA.maxX && z >= ESCADARIA.endZ) return 'cobble';
    if (Math.abs(x) <= ESCADARIA.miranteMaxX && z >= ESCADARIA.miranteEndZ) return 'sidewalk';
    if (Math.hypot((x + 128) / 76, (z + 206) / 62) <= 1.0) return 'concrete';
    if (Math.abs(x + 128) <= 8.2 && z >= -148) return 'asphalt';
    return 'slope';
  }
  // West industrial & port concrete dockyard
  if (x <= -65 && z <= -10) return 'concrete';
  // Beco do Samba cobblestone alley & Camelódromo & Centro plaza
  if (x >= 22.2 && x <= 28.2 && z <= -10 && z >= -40) return 'cobble';
  if (x >= 16 && x <= 44 && z <= -54 && z >= -77) return 'boardwalk';
  // East public parking lot asphalt/concrete
  if (x >= 131 && x <= 176 && z <= -11 && z >= -39) return 'concrete';
  return 'sidewalk';
}
