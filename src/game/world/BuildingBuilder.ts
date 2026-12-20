import * as THREE from 'three';
import type { AabbCollider } from '../core/types';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import type { SignTextureOptions } from '../rendering/TextureFactory';

export type BuildingStyle =
  | 'commercialPopular'
  | 'artDeco'
  | 'modernGlass'
  | 'colonialSobrado'
  | 'residentialMid'
  | 'portWarehouse';

export interface BuildingSpec {
  id: string;
  style: BuildingStyle;
  x: number;
  z: number;
  y?: number;
  width: number;
  depth: number;
  height: number;
  wallColor: string;
  trimColor?: string;
  accentColor?: string;
  roofColor?: string;
  shutterColor?: string;
  glassColor?: string;
  sign?: SignTextureOptions;
  /** Awning stripe colors on the south (+Z) storefront */
  awning?: [string, string];
  /** Faces with a sign/awning: default 'S' (+Z) */
  facing?: 'S' | 'N' | 'E' | 'W';
  hasWaterTank?: boolean;
  hasBalconies?: boolean;
  minimapColor?: string;
}

const faceMatCache = new WeakMap<MaterialLibrary, Map<string, THREE.MeshStandardMaterial>>();

function getCachedTexMat(
  lib: MaterialLibrary,
  key: string,
  create: () => THREE.MeshStandardMaterial,
): THREE.MeshStandardMaterial {
  let map = faceMatCache.get(lib);
  if (!map) {
    map = new Map();
    faceMatCache.set(lib, map);
  }
  const hit = map.get(key);
  if (hit) return hit;
  const mat = lib.trackMat(create());
  map.set(key, mat);
  return mat;
}

/**
 * Builds a remodeled multi-face stylized Rio building where ALL four facades
 * carry architectural windows/pilasters/trim (eliminating blank side walls),
 * using cached MaterialLibrary geometries & 6-face material arrays to keep
 * draw calls lean (~6–10 per building).
 */
export function buildBuilding(
  spec: BuildingSpec,
  lib: MaterialLibrary,
  colliders: AabbCollider[],
  occluders: THREE.Object3D[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = `bldg-${spec.id}`;
  const baseY = spec.y ?? 0.16;
  group.position.set(spec.x, baseY, spec.z);

  const w = spec.width;
  const d = spec.depth;
  const h = spec.height;
  const trim = spec.trimColor ?? '#ede4d3';
  const accent = spec.accentColor ?? '#c9563c';
  const roofHex = spec.roofColor ?? '#6d6962';
  const glassHex = spec.glassColor ?? '#28455c';
  const facing = spec.facing ?? 'S';

  const wallMat = lib.standard(spec.wallColor, 0.88, 0.02);
  const trimMat = lib.standard(trim, 0.8, 0.03);
  const accentMat = lib.standard(accent, 0.78, 0.05);
  const roofMat = lib.standard(roofHex, 0.92, 0.02);
  const darkMat = lib.standard('#23272c', 0.65, 0.18);
  const tankBlueMat = lib.standard('#1e70b8', 0.45, 0.08);
  const acMat = lib.standard('#d9d6cf', 0.68, 0.12);

  const cargoDoorMat = lib.standard('#434f5c', 0.56, 0.24);

  // Build shared windowed facade material (zero texture cloning — UVs are scaled per face!)
  const makeFacadeMat = (): THREE.MeshStandardMaterial => {
    const key = `${spec.style}_${spec.wallColor}_${trim}_${glassHex}_${spec.shutterColor ?? ''}`;
    return getCachedTexMat(lib, key, () => {
      let baseTex: THREE.CanvasTexture;
      if (spec.style === 'modernGlass') {
        baseTex = lib.textures.createModernGlassMap(glassHex, trim, 3, 2);
      } else if (spec.style === 'colonialSobrado') {
        baseTex = lib.textures.createColonialFacadeMap(
          spec.wallColor,
          trim,
          spec.shutterColor ?? '#2c6b53',
        );
      } else {
        baseTex = lib.textures.createFacadeWindowMap(spec.wallColor, trim, glassHex, 2, 1);
      }
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: baseTex,
        roughness: spec.style === 'modernGlass' ? 0.22 : 0.84,
        metalness: spec.style === 'modernGlass' ? 0.55 : 0.03,
      });
    });
  };

  if (spec.style === 'portWarehouse') {
    // Industrial corrugated warehouse shed
    const body = new THREE.Mesh(lib.box(w, h, d), wallMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
    occluders.push(body);

    // Lower darker concrete plinth band wrapping all 4 sides
    const plinth = new THREE.Mesh(lib.box(w + 0.16, 1.35, d + 0.16), lib.standard('#5e5d58', 0.92, 0.02));
    plinth.position.y = 0.68;
    group.add(plinth);

    // Clerestory dark skylight ribbon wrapping all 4 sides near roofline
    const ribbon = new THREE.Mesh(lib.box(w + 0.12, 0.85, d + 0.12), lib.standard('#273540', 0.35, 0.35));
    ribbon.position.y = h - 1.1;
    group.add(ribbon);

    // Crisp industrial accent parapet
    const parapet = new THREE.Mesh(lib.box(w + 0.45, 0.55, d + 0.45), accentMat);
    parapet.position.y = h + 0.25;
    parapet.castShadow = true;
    group.add(parapet);

    // Roll-up steel cargo doors on facing side
    const doorCount = Math.max(1, Math.floor((facing === 'S' || facing === 'N' ? w : d) / 6.5));
    for (let i = 0; i < doorCount; i++) {
      const offset = (i - (doorCount - 1) / 2) * 5.2;
      const door = new THREE.Mesh(lib.box(3.4, 3.6, 0.16), cargoDoorMat);
      if (facing === 'S') door.position.set(offset, 1.85, d / 2 + 0.05);
      else if (facing === 'N') door.position.set(offset, 1.85, -d / 2 - 0.05);
      else if (facing === 'E') {
        door.rotation.y = Math.PI / 2;
        door.position.set(w / 2 + 0.05, 1.85, offset);
      } else {
        door.rotation.y = Math.PI / 2;
        door.position.set(-w / 2 - 0.05, 1.85, offset);
      }
      group.add(door);
    }
  } else {
    // Ground-floor podium / commercial base (3.2m tall for multi-story, full height for 1-story)
    const hasUpper = h > 5.0;
    const baseH = hasUpper ? 3.2 : h;
    const upperH = hasUpper ? h - baseH : 0;

    // Ground floor body
    const baseMat = spec.style === 'modernGlass' ? darkMat : wallMat;
    const baseMesh = new THREE.Mesh(lib.box(w, baseH, d), baseMat);
    baseMesh.position.y = baseH / 2;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);
    occluders.push(baseMesh);

    // Ground-floor tinted storefront band on primary facing + subtle trim band
    const belt = new THREE.Mesh(lib.box(w + 0.24, 0.28, d + 0.24), trimMat);
    belt.position.y = baseH;
    group.add(belt);

    const storefrontMat = getCachedTexMat(lib, 'storefront_shared', () => {
      return lib.registerNightEmissive(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: lib.textures.createStorefrontMap(),
          roughness: 0.34,
          metalness: 0.14,
          emissive: '#ffbe63',
          emissiveIntensity: 0.08,
        }),
        0.08,
        0.95,
      );
    });
    const storeFaceW = facing === 'S' || facing === 'N' ? w * 0.72 : d * 0.72;
    const shopWin = new THREE.Mesh(lib.box(storeFaceW, Math.min(2.2, baseH - 0.65), 0.14), storefrontMat);
    if (facing === 'S') shopWin.position.set(0, 1.15, d / 2 + 0.04);
    else if (facing === 'N') shopWin.position.set(0, 1.15, -d / 2 - 0.04);
    else if (facing === 'E') {
      shopWin.rotation.y = Math.PI / 2;
      shopWin.position.set(w / 2 + 0.04, 1.15, 0);
    } else {
      shopWin.rotation.y = Math.PI / 2;
      shopWin.position.set(-w / 2 - 0.04, 1.15, 0);
    }
    group.add(shopWin);

    // Ground-floor side glazed transom so side walls stay lively from every camera angle
    if (spec.style !== 'modernGlass') {
      const sideFaceW = facing === 'S' || facing === 'N' ? d * 0.48 : w * 0.48;
      const sideWin = new THREE.Mesh(
        lib.box(
          facing === 'S' || facing === 'N' ? w + 0.08 : sideFaceW,
          1.15,
          facing === 'S' || facing === 'N' ? sideFaceW : d + 0.08,
        ),
        storefrontMat,
      );
      sideWin.position.y = Math.min(1.65, baseH * 0.54);
      group.add(sideWin);
    }

    // Upper windowed volume — ALL FOUR SIDES textured via UV-scaled BoxGeometry (zero cloned textures!)
    if (hasUpper) {
      const tileW = spec.style === 'modernGlass' ? 4.2 : 4.8;
      const tileH = spec.style === 'colonialSobrado' ? 3.8 : 3.4;
      const repFB = Math.max(1, Math.round(w / tileW));
      const repLR = Math.max(1, Math.round(d / tileW));
      const repY = Math.max(1, Math.round(upperH / tileH));

      const upperGeo = new THREE.BoxGeometry(w, upperH, d);
      const uv = upperGeo.attributes.uv as THREE.BufferAttribute;
      // BoxGeometry vertex order: 0..7 = +X/-X, 8..15 = +Y/-Y, 16..23 = +Z/-Z
      for (let i = 0; i < 8; i++) {
        uv.setXY(i, uv.getX(i) * repLR, uv.getY(i) * repY);
      }
      for (let i = 16; i < 24; i++) {
        uv.setXY(i, uv.getX(i) * repFB, uv.getY(i) * repY);
      }
      uv.needsUpdate = true;

      const wallTexMat = makeFacadeMat();
      const upperMesh = new THREE.Mesh(upperGeo, [
        wallTexMat,
        wallTexMat,
        roofMat,
        roofMat,
        wallTexMat,
        wallTexMat,
      ]);
      upperMesh.userData.disposeGeoOnMerge = true;
      upperMesh.position.y = baseH + upperH / 2;
      upperMesh.castShadow = true;
      upperMesh.receiveShadow = true;
      group.add(upperMesh);
      occluders.push(upperMesh);
    }

    // Roof cornice / parapet or colonial terracotta roof
    if (spec.style === 'colonialSobrado') {
      const cornice = new THREE.Mesh(lib.box(w + 0.48, 0.34, d + 0.48), trimMat);
      cornice.position.y = h + 0.14;
      group.add(cornice);
      const tileRoof = new THREE.Mesh(
        lib.box(w + 0.72, 0.65, d + 0.72),
        lib.standard('#9e472f', 0.88, 0.02),
      );
      tileRoof.position.y = h + 0.58;
      tileRoof.castShadow = true;
      group.add(tileRoof);
    } else {
      const cornice = new THREE.Mesh(lib.box(w + 0.38, 0.42, d + 0.38), trimMat);
      cornice.position.y = h + 0.2;
      cornice.castShadow = true;
      group.add(cornice);

      if (spec.style === 'artDeco') {
        // Stepped Art Deco crown + 2 vertical decorative front corner pilasters
        const crown = new THREE.Mesh(lib.box(w * 0.66, 0.95, d * 0.66), accentMat);
        crown.position.y = h + 0.82;
        crown.castShadow = true;
        group.add(crown);
      } else if (spec.style === 'modernGlass') {
        const crown = new THREE.Mesh(lib.box(w * 0.88, 0.85, d * 0.88), accentMat);
        crown.position.y = h + 0.78;
        group.add(crown);
      }
    }

    // Vertical projecting accent pilasters on front/back corners for silhouette depth
    if (spec.style === 'artDeco' || spec.style === 'residentialMid' || spec.style === 'modernGlass') {
      const pilGeo = lib.box(0.55, h, 0.55);
      const corners: [number, number][] = [
        [-w / 2, d / 2],
        [w / 2, d / 2],
        [-w / 2, -d / 2],
        [w / 2, -d / 2],
      ];
      for (const [cx, cz] of corners) {
        const pil = new THREE.Mesh(pilGeo, trimMat);
        pil.position.set(cx, h / 2, cz);
        group.add(pil);
      }
    }

    // Optional projecting continuous balcony slabs for Copacabana residential feel
    if (spec.hasBalconies && hasUpper) {
      const floors = Math.min(3, Math.floor(upperH / 3.4));
      for (let f = 0; f < floors; f++) {
        const by = baseH + 1.0 + f * 3.4;
        const balc = new THREE.Mesh(lib.box(w * 0.78, 0.24, d + 1.1), trimMat);
        balc.position.y = by;
        group.add(balc);
      }
    }

    // Subtle exterior AC condenser units on side wall for grounded Rio street grit
    if (hasUpper && spec.style !== 'modernGlass') {
      const ac = new THREE.Mesh(lib.box(0.45, 0.52, 0.72), acMat);
      ac.position.set(w / 2 + 0.2, baseH + 1.8, -d * 0.16);
      group.add(ac);
    }

    // Iconic Brazilian rooftop blue water tank ("caixa d'água") on non-glass buildings
    if (spec.hasWaterTank !== false && spec.style !== 'modernGlass' && spec.style !== 'colonialSobrado') {
      const tank = new THREE.Mesh(lib.cylinder(0.95, 0.85, 1.35, 10), tankBlueMat);
      tank.position.set(-w * 0.26, h + 1.05, -d * 0.2);
      tank.castShadow = true;
      group.add(tank);
    }
  }

  // Striped fabric awning over storefront
  if (spec.awning) {
    const awTex = lib.textures.createStripeAwningMap(spec.awning[0], spec.awning[1]);
    const awMat = getCachedTexMat(lib, `aw_${spec.awning[0]}_${spec.awning[1]}`, () => {
      return new THREE.MeshStandardMaterial({ color: 0xffffff, map: awTex, roughness: 0.9 });
    });
    const span = facing === 'S' || facing === 'N' ? w * 0.78 : d * 0.78;
    const aw = new THREE.Mesh(lib.box(span, 0.14, 1.65), awMat);
    aw.castShadow = true;
    if (facing === 'S') {
      aw.position.set(0, 2.75, d / 2 + 0.72);
      aw.rotation.x = 0.28;
    } else if (facing === 'N') {
      aw.position.set(0, 2.75, -d / 2 - 0.72);
      aw.rotation.x = -0.28;
    } else if (facing === 'E') {
      aw.rotation.y = Math.PI / 2;
      aw.rotation.z = -0.28;
      aw.position.set(w / 2 + 0.72, 2.75, 0);
    } else {
      aw.rotation.y = -Math.PI / 2;
      aw.rotation.z = 0.28;
      aw.position.set(-w / 2 - 0.72, 2.75, 0);
    }
    group.add(aw);
  }

  // Painted satirical storefront signboard
  if (spec.sign) {
    const signTex = lib.textures.createSignTexture(spec.sign);
    const signMat = getCachedTexMat(lib, `sgn_${spec.sign.title}`, () => {
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: signTex,
        roughness: 0.52,
        metalness: 0.08,
      });
    });
    const span = Math.min(8.6, (facing === 'S' || facing === 'N' ? w : d) * 0.78);
    const signMesh = new THREE.Mesh(lib.plane(span, span * 0.28), signMat);
    const signY = spec.style === 'portWarehouse' ? h - 1.8 : Math.min(h - 0.7, 3.65);
    if (facing === 'S') {
      signMesh.position.set(0, signY, d / 2 + 0.14);
    } else if (facing === 'N') {
      signMesh.rotation.y = Math.PI;
      signMesh.position.set(0, signY, -d / 2 - 0.14);
    } else if (facing === 'E') {
      signMesh.rotation.y = Math.PI / 2;
      signMesh.position.set(w / 2 + 0.14, signY, 0);
    } else {
      signMesh.rotation.y = -Math.PI / 2;
      signMesh.position.set(-w / 2 - 0.14, signY, 0);
    }
    group.add(signMesh);
  }

  colliders.push({
    id: `col-${spec.id}`,
    minX: spec.x - w / 2,
    maxX: spec.x + w / 2,
    minZ: spec.z - d / 2,
    maxZ: spec.z + d / 2,
    kind: 'building',
    color: spec.minimapColor ?? spec.wallColor,
  });

  return group;
}

/**
 * Iconic Phase 1–2 "Posto Ouro Líquido" gas station landmark preserved at
 * Copabacana Oeste with remodeled canopy, convenience store, pump islands,
 * and satirical price totem ("Gasolina R$ 9,99¾ · Cafezinho R$ 14").
 */
export function buildPostoOuroLiquido(
  x: number,
  z: number,
  lib: MaterialLibrary,
  colliders: AabbCollider[],
  occluders: THREE.Object3D[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'posto-ouro-liquido';
  group.position.set(x, 0.16, z);

  const greenMat = lib.standard('#0f6a3c', 0.45, 0.16);
  const goldMat = lib.standard('#f5c332', 0.38, 0.22);
  const whiteMat = lib.standard('#efe9dc', 0.65, 0.06);
  const padMat = lib.standard('#5c6360', 0.9, 0.02);
  const darkMat = lib.standard('#23262b', 0.55, 0.28);

  // Concrete forecourt apron
  const apron = new THREE.Mesh(lib.box(17.5, 0.06, 17.5), padMat);
  apron.position.set(0, 0.03, 0.6);
  apron.receiveShadow = true;
  group.add(apron);

  // Wide green & gold canopy (centered over fueling bays at local z = +1.8)
  const canopyZ = 1.8;
  const canopy = new THREE.Mesh(lib.box(13.6, 0.82, 8.2), greenMat);
  canopy.position.set(0, 4.9, canopyZ);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  group.add(canopy);
  occluders.push(canopy);

  const stripe = new THREE.Mesh(lib.box(13.8, 0.22, 8.4), goldMat);
  stripe.position.set(0, 4.55, canopyZ);
  group.add(stripe);

  const fasciaTex = lib.textures.createSignTexture({
    title: 'POSTO OURO LÍQUIDO',
    subtitle: 'AUTO POSTO 24H · PIX',
    bg: '#0f6a3c',
    fg: '#fff7e0',
    accent: '#f5c332',
    width: 512,
    height: 112,
  });
  const fasciaMat = getCachedTexMat(lib, 'posto_fascia', () => {
    return new THREE.MeshStandardMaterial({ color: 0xffffff, map: fasciaTex, roughness: 0.42 });
  });
  const frontFascia = new THREE.Mesh(lib.plane(10.6, 1.05), fasciaMat);
  frontFascia.position.set(0, 5.05, canopyZ + 4.18);
  group.add(frontFascia);
  const backFascia = new THREE.Mesh(lib.plane(10.6, 1.05), fasciaMat);
  backFascia.rotation.y = Math.PI;
  backFascia.position.set(0, 5.05, canopyZ - 4.18);
  group.add(backFascia);

  // 4 sturdy white canopy columns
  const colPositions: [number, number][] = [
    [-4.8, canopyZ - 2.2],
    [4.8, canopyZ - 2.2],
    [-4.8, canopyZ + 2.2],
    [4.8, canopyZ + 2.2],
  ];
  for (let i = 0; i < colPositions.length; i++) {
    const [cx, cz] = colPositions[i];
    const col = new THREE.Mesh(lib.box(0.56, 4.55, 0.56), whiteMat);
    col.position.set(cx, 2.28, cz);
    col.castShadow = true;
    group.add(col);
    colliders.push({
      id: `posto-col-${i}`,
      minX: x + cx - 0.30,
      maxX: x + cx + 0.30,
      minZ: z + cz - 0.30,
      maxZ: z + cz + 0.30,
      kind: 'canopy',
    });
  }

  // Two fuel pump islands (centered safely so parked car at (-19.2, -18.8) fits in front lane)
  const islandXs = [-2.0, 2.4];
  for (let i = 0; i < islandXs.length; i++) {
    const ix = islandXs[i];
    const curb = new THREE.Mesh(lib.box(1.1, 0.22, 3.0), goldMat);
    curb.position.set(ix, 0.14, canopyZ - 0.6);
    group.add(curb);
    const pump = new THREE.Mesh(lib.box(0.76, 1.65, 0.92), whiteMat);
    pump.position.set(ix, 1.05, canopyZ - 0.6);
    pump.castShadow = true;
    group.add(pump);
    const head = new THREE.Mesh(lib.box(0.8, 0.42, 0.96), greenMat);
    head.position.set(ix, 1.72, canopyZ - 0.6);
    group.add(head);
    colliders.push({
      id: `posto-pump-${i}`,
      minX: x + ix - 0.58,
      maxX: x + ix + 0.58,
      minZ: z + canopyZ - 2.1,
      maxZ: z + canopyZ + 0.9,
      kind: 'prop',
    });
  }

  // Convenience store building along north edge of forecourt
  const shop = buildBuilding(
    {
      id: 'posto-loja',
      style: 'commercialPopular',
      x,
      z: z - 7.8,
      width: 14.5,
      depth: 5.2,
      height: 4.3,
      wallColor: '#e7e0d0',
      trimColor: '#0f6a3c',
      accentColor: '#f5c332',
      sign: {
        title: 'CONVENIÊNCIA VIP',
        subtitle: 'CAFÉ R$ 14 · PÃO DE QUEIJO',
        bg: '#0f6a3c',
        fg: '#fff7e0',
        accent: '#f5c332',
      },
      minimapColor: '#0f6a3c',
    },
    lib,
    colliders,
    occluders,
  );
  shop.position.set(0, 0, -7.8);
  group.add(shop);

  // Iconic roadside price totem at (-8.6, -13.6) -> local (+7.4, +11.2)
  const totemGroup = new THREE.Group();
  totemGroup.position.set(7.4, 0, 11.2);
  const pole = new THREE.Mesh(lib.box(0.32, 4.6, 0.32), darkMat);
  pole.position.y = 2.3;
  pole.castShadow = true;
  totemGroup.add(pole);
  const boardTex = lib.textures.createPriceTotemTexture();
  const boardMat = getCachedTexMat(lib, 'posto_totem', () => {
    return new THREE.MeshStandardMaterial({ color: 0xffffff, map: boardTex, roughness: 0.4 });
  });
  const board = new THREE.Mesh(lib.box(1.55, 2.35, 0.24), [
    greenMat,
    greenMat,
    greenMat,
    greenMat,
    boardMat,
    boardMat,
  ]);
  board.position.y = 3.55;
  board.castShadow = true;
  totemGroup.add(board);
  group.add(totemGroup);

  colliders.push({
    id: 'posto-totem-col',
    minX: x + 7.4 - 0.55,
    maxX: x + 7.4 + 0.55,
    minZ: z + 11.2 - 0.4,
    maxZ: z + 11.2 + 0.4,
    kind: 'prop',
  });

  return group;
}
