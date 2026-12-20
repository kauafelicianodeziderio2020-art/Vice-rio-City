import * as THREE from 'three';
import { ChunkManager } from '../chunks/ChunkManager';
import { mulberry32 } from '../core/random';
import type { AabbCollider } from '../core/types';
import type { CharacterModelLibrary } from '../entities/CharacterModelLibrary';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import { mergeStaticMeshesByMaterial } from '../rendering/MeshMerge';
import { buildBuilding, buildPostoOuroLiquido, type BuildingSpec } from './BuildingBuilder';
import {
  CITY_BLOCKS,
  CITY_NORTH_EDGE,
  ESCADARIA,
  HORIZONTAL_ROADS,
  INTERSECTIONS,
  VERTICAL_ROADS,
  WORLD_POIS,
} from './CityLayout';
import { buildBayBridges } from './BridgeBuilder';
import { populatePhase3Districts } from './IndustrialDistrictBuilder';
import { buildSecondCity } from './SecondCityBuilder';
import { buildOrganicHalfIsland } from './OrganicIslandBuilder';
import { buildMegaWorld } from './MegaWorldBuilder';
import { buildPhase7WorldPolish } from './Phase7WorldPolish';
import {
  buildBeachUmbrellas,
  buildCoastalPalms,
  buildGranitePeaks,
  buildShadeTrees,
  type PalmSpec,
  type TreeSpec,
  type UmbrellaSpec,
} from './FoliageBuilder';
import {
  buildBancaDoFofoca,
  buildBeachKiosk,
  buildBotecoPatio,
  buildBusShelter,
  buildCamelodromoRow,
  buildEscadariaDoWifi,
  buildFutsalCourt,
  buildHarborPier,
  buildLifeguardPost,
  buildOrelhao,
  buildPlazaFountain,
  buildPortCrane,
} from './StreetProps';
import { CURB_HEIGHT, groundHeightAt, WATER_LEVEL } from './Terrain';
import {
  buildHillsideHouses,
  buildOverheadCables,
  buildShippingContainers,
  buildStreetFurniture,
  buildStreetLamps,
  buildTrafficLights,
  type LampSpec,
} from './UrbanDetailsBuilder';

export interface BuiltCity {
  root: THREE.Group;
  colliders: AabbCollider[];
  occluders: THREE.Object3D[];
  update: (
    elapsed: number,
    playerX: number,
    playerZ: number,
    ownedPropertyIds?: readonly string[],
    storyMarker?: { x: number; z: number; label: string } | null,
    nightFactor?: number,
    sunDir?: THREE.Vector3,
  ) => void;
}

const _dummy = new THREE.Object3D();

/**
 * Builds the complete expanded city of City Stories: Vice Rio City.
 * Continuous ground/ocean/road/horizon layers remain always visible while
 * per-block building & prop groups register with ChunkManager for spatial culling.
 */
export function buildCity(
  lib: MaterialLibrary,
  scene: THREE.Scene,
  chunks: ChunkManager,
  modelLib?: CharacterModelLibrary,
): BuiltCity {
  const root = new THREE.Group();
  root.name = 'vice-rio-city-root';
  const colliders: AabbCollider[] = [];
  const occluders: THREE.Object3D[] = [];

  // ---------------------------------------------------------------------------
  // 1. Always-visible continuous horizon: ocean, morro slope, beach, roads
  // ---------------------------------------------------------------------------
  // Continuous ocean covering entire expanded GTA-scale territory (~5800 × 4600 m)
  const oceanGeo = lib.trackGeo(new THREE.PlaneGeometry(5800, 4600, 64, 48));
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = lib.trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uShallow: { value: new THREE.Color('#27a8b5') },
        uDeep: { value: new THREE.Color('#0c4f78') },
        uFoam: { value: new THREE.Color('#eef9fc') },
        uFogColor: { value: new THREE.Color('#efd3b5') },
        uFogNear: { value: 260 },
        uFogFar: { value: 680 },
        uNightFactor: { value: 0.04 },
        uSunDir: { value: new THREE.Vector3(0.7, 0.52, 0.48).normalize() },
      },
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        void main() {
          vec3 p = position;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          float swell = sin(wp.x * 0.06 + uTime * 1.1) * 0.07 + cos(wp.z * 0.14 - uTime * 1.5) * 0.06;
          wp.y += swell;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uShallow;
        uniform vec3 uDeep;
        uniform vec3 uFoam;
        uniform vec3 uFogColor;
        uniform float uFogNear;
        uniform float uFogFar;
        uniform float uNightFactor;
        uniform vec3 uSunDir;
        varying vec3 vWorldPos;
        void main() {
          // Coastal depth south of both cities + mid-bay depth inside Baía de Guanabarata
          float southShore = max(0.0, vWorldPos.z - 25.5);
          float bayDepth = 0.0;
          if (vWorldPos.x > 192.0 && vWorldPos.x < 388.0) {
            bayDepth = min(vWorldPos.x - 192.0, 388.0 - vWorldPos.x);
          }
          float shoreDist = max(southShore, bayDepth);
          float depthT = smoothstep(0.0, 48.0, shoreDist);
          vec3 shallowCol = mix(uShallow, vec3(0.06, 0.24, 0.36), uNightFactor * 0.78);
          vec3 deepCol = mix(uDeep, vec3(0.02, 0.08, 0.18), uNightFactor * 0.82);
          vec3 col = mix(shallowCol, deepCol, depthT);

          // Animated rolling shoreline surf foam bands
          float wave = sin(shoreDist * 1.45 - uTime * 2.1 + sin(vWorldPos.x * 0.08) * 1.8);
          float foamBand = smoothstep(0.68, 0.92, wave) * (1.0 - smoothstep(0.0, 9.5, shoreDist));
          float edgeFoam = (1.0 - smoothstep(0.0, 1.9, shoreDist)) * 0.78;
          vec3 foamCol = mix(uFoam, vec3(0.45, 0.56, 0.72), uNightFactor * 0.72);
          col = mix(col, foamCol, clamp(foamBand * 0.62 + edgeFoam, 0.0, 0.9));

          // Sun/moon specular reflection sparkle along water wavelets
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          vec3 waveN = normalize(vec3(
            sin(vWorldPos.x * 0.42 + uTime * 1.8) * 0.06,
            1.0,
            cos(vWorldPos.z * 0.56 - uTime * 1.5) * 0.06
          ));
          vec3 halfV = normalize(uSunDir + viewDir);
          float spec = pow(max(dot(waveN, halfV), 0.0), mix(36.0, 58.0, uNightFactor));
          vec3 specCol = mix(vec3(1.0, 0.9, 0.72), vec3(0.7, 0.84, 1.0), uNightFactor);
          col += specCol * spec * mix(0.32, 0.48, uNightFactor);

          float glint = sin(vWorldPos.x * 0.55 + uTime * 2.0) * cos(vWorldPos.z * 0.72 - uTime * 1.6);
          col += mix(vec3(0.07, 0.09, 0.09), vec3(0.05, 0.08, 0.14), uNightFactor) * smoothstep(0.75, 0.98, glint);

          float dist = length(cameraPosition - vWorldPos);
          float fogF = smoothstep(uFogNear, uFogFar, dist);
          col = mix(col, uFogColor, fogF);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.set(450, WATER_LEVEL, 0);
  root.add(ocean);

  // Sculpted displaced Morro do Wi-Fi Fraco hillside mesh (west city only, ends cleanly before bay)
  const hillGeo = lib.trackGeo(new THREE.PlaneGeometry(430, 175, 96, 40));
  hillGeo.rotateX(-Math.PI / 2);
  const hPos = hillGeo.attributes.position as THREE.BufferAttribute;
  const hColors = new Float32Array(hPos.count * 3);
  const cGrassA = new THREE.Color('#2d5428');
  const cGrassB = new THREE.Color('#39632f');
  const cDirt = new THREE.Color('#6e553b');
  const hillCenterZ = CITY_NORTH_EDGE - 86;
  const hillCenterX = -22;
  for (let i = 0; i < hPos.count; i++) {
    const wx = hPos.getX(i) + hillCenterX;
    const wz = hPos.getZ(i) + hillCenterZ;
    const wy = groundHeightAt(wx, wz) - 0.04;
    hPos.setY(i, wy);
    const n = Math.sin(wx * 0.07) * Math.cos(wz * 0.08);
    const col = wy > 14 ? cGrassA : n > 0.35 ? cDirt : cGrassB;
    hColors[i * 3] = col.r;
    hColors[i * 3 + 1] = col.g;
    hColors[i * 3 + 2] = col.b;
  }
  hillGeo.setAttribute('color', new THREE.BufferAttribute(hColors, 3));
  hillGeo.computeVertexNormals();
  const hillMat = lib.trackMat(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.0 }),
  );
  const hillMesh = new THREE.Mesh(hillGeo, hillMat);
  hillMesh.position.set(hillCenterX, 0, hillCenterZ);
  hillMesh.receiveShadow = true;
  root.add(hillMesh);

  // Beach sand sloping gently south into the ocean (Vice Rio shore stops at bay x = 194)
  const sandGeo = lib.trackGeo(new THREE.PlaneGeometry(424, 38, 24, 10));
  sandGeo.rotateX(-Math.PI / 2);
  const sPos = sandGeo.attributes.position as THREE.BufferAttribute;
  const sandCenterX = -18;
  for (let i = 0; i < sPos.count; i++) {
    const wx = sPos.getX(i) + sandCenterX;
    const wz = sPos.getZ(i) + 29;
    sPos.setY(i, groundHeightAt(wx, wz));
  }
  sandGeo.computeVertexNormals();
  const sandMat = lib.standard('#ffffff', 0.95, 0.0, 'beach_sand');
  sandMat.map = lib.textures.createSandMap(26, 3);
  const sand = new THREE.Mesh(sandGeo, sandMat);
  sand.position.set(sandCenterX, 0, 29);
  sand.receiveShadow = true;
  root.add(sand);

  // Vice Rio asphalt base plane trimmed cleanly at x = 194 so bay water shows under both bridges
  const asphaltBase = new THREE.Mesh(
    lib.plane(424, 148),
    (() => {
      const m = lib.standard('#ffffff', 0.92, 0.02, 'asphalt_base');
      m.map = lib.textures.createAsphaltMap(48, 16);
      m.bumpMap = lib.textures.createAsphaltBump(48, 16);
      m.bumpScale = 0.03;
      return m;
    })(),
  );
  asphaltBase.rotation.x = -Math.PI / 2;
  asphaltBase.position.set(-18, 0.0, -65);
  asphaltBase.receiveShadow = true;
  root.add(asphaltBase);

  // Raised iconic Copabacana wavy calçadão + terracotta ciclovia (z = 2.0..10.2)
  const calcMat = lib.standard('#ffffff', 0.88, 0.02, 'calcadao_main');
  calcMat.map = lib.textures.createCalcadaoMap(48, 1);
  calcMat.bumpMap = lib.textures.createCalcadaoBump(48, 1);
  calcMat.bumpScale = 0.025;
  const calcadao = new THREE.Mesh(lib.box(424, CURB_HEIGHT, 8.3), calcMat);
  calcadao.position.set(-18, CURB_HEIGHT / 2, 6.15);
  calcadao.receiveShadow = true;
  root.add(calcadao);

  const ciclovia = new THREE.Mesh(lib.plane(424, 1.65), lib.standard('#a84632', 0.88, 0.0));
  ciclovia.rotation.x = -Math.PI / 2;
  ciclovia.position.set(-18, CURB_HEIGHT + 0.014, 3.05);
  ciclovia.receiveShadow = true;
  root.add(ciclovia);

  // Raised outer west/north sidewalk aprons bordering the expanded 7×4 road grid
  // (East edge is intentionally open for Ponte do Boleto Longo & Via Expressa da Baía!)
  const sidewalkMat = lib.standard('#ffffff', 0.9, 0.02, 'sw_gen');
  sidewalkMat.map = lib.textures.createSidewalkMap(10, 8);
  const curbEdgeMat = lib.standard('#b2a999', 0.88, 0.02);

  const slabsGroup = new THREE.Group();
  slabsGroup.name = 'city-block-slabs';

  const westApron = new THREE.Mesh(lib.box(46, CURB_HEIGHT, 138), curbEdgeMat);
  westApron.position.set(-210, CURB_HEIGHT / 2, -65.5);
  westApron.receiveShadow = true;
  const eastSeawall = new THREE.Mesh(lib.box(6, CURB_HEIGHT + 0.6, 108), curbEdgeMat);
  eastSeawall.position.set(191, (CURB_HEIGHT - 0.6) / 2, -66);
  eastSeawall.receiveShadow = true;
  const northApron = new THREE.Mesh(lib.box(424, CURB_HEIGHT, 5), curbEdgeMat);
  northApron.position.set(-18, CURB_HEIGHT / 2, CITY_NORTH_EDGE - 2);
  northApron.receiveShadow = true;
  slabsGroup.add(westApron, eastSeawall, northApron);

  // 8 raised block ground slabs with district-specific textures
  const portConcreteMat = lib.standard('#ffffff', 0.9, 0.02, 'port_slab');
  portConcreteMat.map = lib.textures.createConcretePortMap(10, 6);
  const cobbleMat = lib.standard('#ffffff', 0.9, 0.02, 'cobble_slab');
  cobbleMat.map = lib.textures.createCobbleMap(8, 5);
  const plazaMat = lib.standard('#ffffff', 0.86, 0.02, 'plaza_slab');
  plazaMat.map = lib.textures.createPlazaMosaicMap(5, 4);

  for (const blk of CITY_BLOCKS) {
    const bw = blk.maxX - blk.minX;
    const bd = blk.maxZ - blk.minZ;
    const cx = (blk.minX + blk.maxX) / 2;
    const cz = (blk.minZ + blk.maxZ) / 2;
    const topMat =
      blk.id.endsWith('-0') || blk.id.endsWith('-1')
        ? portConcreteMat
        : blk.id === 'block-1-2'
          ? cobbleMat
          : sidewalkMat;
    const slab = new THREE.Mesh(lib.box(bw, CURB_HEIGHT, bd), [
      curbEdgeMat,
      curbEdgeMat,
      topMat,
      curbEdgeMat,
      curbEdgeMat,
      curbEdgeMat,
    ]);
    slab.position.set(cx, CURB_HEIGHT / 2, cz);
    slab.receiveShadow = true;
    slabsGroup.add(slab);
  }

  // Beco do Samba cobblestone alley overlay (Copabacana Leste, x = 25)
  const beco = new THREE.Mesh(lib.plane(5.8, 30), cobbleMat);
  beco.rotation.x = -Math.PI / 2;
  beco.position.set(25.2, CURB_HEIGHT + 0.014, -25);
  beco.receiveShadow = true;
  slabsGroup.add(beco);

  // Largo da Garapa ornate plaza mosaic overlay (Centro & Praça)
  const largo = new THREE.Mesh(lib.plane(28, 23), plazaMat);
  largo.rotation.x = -Math.PI / 2;
  largo.position.set(30, CURB_HEIGHT + 0.015, -65.5);
  largo.receiveShadow = true;
  slabsGroup.add(largo);

  mergeStaticMeshesByMaterial(slabsGroup, lib);
  root.add(slabsGroup);

  // Instanced road dashes (1 draw call) & zebra crosswalks (1 draw call)
  const dashCoords: { x: number; z: number; rotY: number }[] = [];
  for (const h of HORIZONTAL_ROADS) {
    for (let x = -174; x <= 174; x += 6.5) {
      if (VERTICAL_ROADS.some((v) => Math.abs(x - v.coord) < v.width / 2 + 4.8)) continue;
      dashCoords.push({ x, z: h.coord, rotY: 0 });
    }
  }
  for (const v of VERTICAL_ROADS) {
    for (let z = -120; z <= -12; z += 6.5) {
      if (HORIZONTAL_ROADS.some((h) => Math.abs(z - h.coord) < h.width / 2 + 4.8)) continue;
      dashCoords.push({ x: v.coord, z, rotY: Math.PI / 2 });
    }
  }
  const dashMesh = new THREE.InstancedMesh(
    lib.plane(3.2, 0.24),
    lib.standard('#e5b935', 0.85, 0.0),
    dashCoords.length,
  );
  dashCoords.forEach((d, i) => {
    _dummy.position.set(d.x, 0.018, d.z);
    _dummy.rotation.set(-Math.PI / 2, 0, d.rotY);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    dashMesh.setMatrixAt(i, _dummy.matrix);
  });
  dashMesh.instanceMatrix.needsUpdate = true;
  root.add(dashMesh);

  const zebraCoords: { x: number; z: number; rotY: number }[] = [];
  for (const inter of INTERSECTIONS) {
    // E/W zebra bars on left & right of intersection
    for (const side of [-1, 1]) {
      const zx = inter.x + side * (inter.halfW + 1.8);
      if (zx < -186 || zx > 186) continue;
      for (let off = -inter.halfD + 1.4; off <= inter.halfD - 1.4; off += 1.55) {
        zebraCoords.push({ x: zx, z: inter.z + off, rotY: 0 });
      }
    }
    // N/S zebra bars above & below
    for (const side of [-1, 1]) {
      const zz = inter.z + side * (inter.halfD + 1.8);
      if (zz < -130 || zz > 1.5) continue;
      for (let off = -inter.halfW + 1.4; off <= inter.halfW - 1.4; off += 1.55) {
        zebraCoords.push({ x: inter.x + off, z: zz, rotY: Math.PI / 2 });
      }
    }
  }
  const zebraMesh = new THREE.InstancedMesh(
    lib.plane(2.4, 0.62),
    lib.standard('#ece7dc', 0.86, 0.0),
    zebraCoords.length,
  );
  zebraCoords.forEach((z, i) => {
    _dummy.position.set(z.x, 0.019, z.z);
    _dummy.rotation.set(-Math.PI / 2, 0, z.rotY);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    zebraMesh.setMatrixAt(i, _dummy.matrix);
  });
  zebraMesh.instanceMatrix.needsUpdate = true;
  root.add(zebraMesh);

  // Sculpted granite Rio peaks & 155 terraced hillside houses (always visible horizon!)
  const peaks = buildGranitePeaks(lib);
  root.add(peaks.group);
  root.add(buildHillsideHouses(lib));

  // Working 3-aspect semáforos at the 6 signalized intersections (batch static poles/housings)
  const trafficLights = buildTrafficLights(lib);
  mergeStaticMeshesByMaterial(trafficLights.group, lib);
  root.add(trafficLights.group);

  // ---------------------------------------------------------------------------
  // 2. Chunk-registered district groups (real spatial visibility culling!)
  // ---------------------------------------------------------------------------
  const makeChunkGroup = (name: string, cx: number, cz: number): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;
    root.add(g);
    chunks.registerTarget(cx, cz, g);
    return g;
  };

  const gPortoSul = makeChunkGroup('chunk-porto-sul', -92, -25);
  const gPortoNorte = makeChunkGroup('chunk-porto-norte', -92, -65);
  const gCopaOeste = makeChunkGroup('chunk-copa-oeste', -30, -25);
  const gCopaLeste = makeChunkGroup('chunk-copa-leste', 30, -25);
  const gVilaIpes = makeChunkGroup('chunk-vila-ipes', 92, -25);
  const gCamelodromo = makeChunkGroup('chunk-camelodromo', -30, -65);
  const gCentro = makeChunkGroup('chunk-centro-praca', 30, -65);
  const gJardim = makeChunkGroup('chunk-jardim-carioca', 92, -65);
  const gMirante = makeChunkGroup('chunk-mirante', 0, -148);
  const gOrlaOeste = makeChunkGroup('chunk-orla-oeste', -68, 14);
  const gOrlaCentro = makeChunkGroup('chunk-orla-centro', 0, 14);
  const gOrlaLeste = makeChunkGroup('chunk-orla-leste', 75, 14);
  // New Phase 3 expanded city chunks
  const gIndSul = makeChunkGroup('chunk-ind-sul', -153, -25);
  const gIndNorte = makeChunkGroup('chunk-ind-norte', -153, -65);
  const gIndTopo = makeChunkGroup('chunk-ind-topo', -153, -107);
  const gAuto = makeChunkGroup('chunk-auto', -92, -107);
  const gSuburbio = makeChunkGroup('chunk-suburbio', 0, -107);
  const gSanta = makeChunkGroup('chunk-santa-gambiarra', 92, -107);
  const gLeme = makeChunkGroup('chunk-leme', 153, -25);
  const gParqueLeste = makeChunkGroup('chunk-parque-leste', 153, -65);
  const gResBrisa = makeChunkGroup('chunk-res-brisa', 153, -107);

  const addBuildings = (target: THREE.Group, specs: BuildingSpec[]) => {
    for (const s of specs) {
      target.add(buildBuilding(s, lib, colliders, occluders));
    }
  };

  // --- Copabacana Oeste (Phase 1 origin preserved!) ---
  gCopaOeste.add(buildPostoOuroLiquido(-16, -24.8, lib, colliders, occluders));
  addBuildings(gCopaOeste, [
    {
      id: 'ed-brisa-cara',
      style: 'artDeco',
      x: -38.5,
      z: -21.5,
      width: 14.5,
      depth: 10.5,
      height: 11.4,
      wallColor: '#e8b996',
      trimColor: '#f5ede0',
      accentColor: '#c95c3f',
      hasBalconies: true,
      sign: {
        title: 'ED. BRISA CARA',
        subtitle: 'CONDOMÍNIO · SEM VAGA',
        bg: '#2b3b47',
        fg: '#fff7e0',
        accent: '#f5c332',
      },
      minimapColor: '#d99e74',
    },
    {
      id: 'ed-sol-boleto',
      style: 'residentialMid',
      x: -44.0,
      z: -33.2,
      width: 13.5,
      depth: 8.8,
      height: 8.8,
      wallColor: '#a8c6b8',
      trimColor: '#f3ede1',
      accentColor: '#2d6b57',
      facing: 'N',
      minimapColor: '#7fa896',
    },
  ]);
  gCopaOeste.add(buildBusShelter(-29.0, -10.8, lib, colliders));

  // --- Copabacana Leste (Boteco do Zé Boleto, Banca, Beco do Samba, Ed. Mar & Dívida) ---
  addBuildings(gCopaLeste, [
    {
      id: 'boteco-ze-boleto',
      style: 'commercialPopular',
      x: 15.5,
      z: -24.5,
      width: 11.2,
      depth: 9.2,
      height: 5.2,
      wallColor: '#f0d8a8',
      trimColor: '#ffffff',
      accentColor: '#c93a2b',
      awning: ['#c93a2b', '#f7f2e7'],
      sign: {
        title: 'BOTECO DO ZÉ BOLETO',
        subtitle: 'LITRINHO & COXINHA DE VENTO',
        bg: '#9e251a',
        fg: '#fff8e3',
        accent: '#f5c332',
      },
      minimapColor: '#d9a959',
    },
    {
      id: 'ed-mar-divida',
      style: 'artDeco',
      x: 38.5,
      z: -21.8,
      width: 15.5,
      depth: 10.5,
      height: 12.2,
      wallColor: '#f0e3cc',
      trimColor: '#fffaf0',
      accentColor: '#2c7873',
      hasBalconies: true,
      sign: {
        title: 'ED. MAR & DÍVIDA',
        subtitle: 'VISTA PARCIAL DO POSTE',
        bg: '#1c4d4a',
        fg: '#fff7e0',
        accent: '#f5c332',
      },
      minimapColor: '#d4c3a3',
    },
    {
      id: 'padaria-pao-ontem',
      style: 'commercialPopular',
      x: 14.5,
      z: -34.2,
      width: 11.0,
      depth: 8.2,
      height: 5.8,
      wallColor: '#e09e50',
      trimColor: '#fff5e4',
      awning: ['#1f6e4a', '#fff5e4'],
      facing: 'N',
      sign: {
        title: 'PÃO DE ONTEM',
        subtitle: 'PADARIA · PÃO FRANCÊS QUASE QUENTE',
        bg: '#6e3b17',
        fg: '#fff7e0',
        accent: '#f5c332',
      },
    },
    {
      id: 'farmacia-dose',
      style: 'commercialPopular',
      x: 38.5,
      z: -34.2,
      width: 14.0,
      depth: 8.2,
      height: 6.6,
      wallColor: '#d6e3e0',
      trimColor: '#1d6f8a',
      facing: 'N',
      sign: {
        title: 'FARMÁCIA DOSE CERTA',
        subtitle: 'ABERTA 24H · PROTETOR FPS 120',
        bg: '#125970',
        fg: '#ffffff',
        accent: '#7be0c3',
      },
    },
  ]);
  gCopaLeste.add(buildBotecoPatio(15.8, -16.8, lib, colliders));
  gCopaLeste.add(buildBancaDoFofoca(8.6, -13.0, lib, colliders));

  // --- Zona Portuária Sul ---
  addBuildings(gPortoSul, [
    {
      id: 'oficina-martelinho',
      style: 'portWarehouse',
      x: -76.0,
      z: -24.5,
      width: 12.5,
      depth: 10.2,
      height: 5.0,
      wallColor: '#9c9b94',
      accentColor: '#d97b1e',
      sign: {
        title: 'OFICINA MARTELINHO',
        subtitle: 'FUNILARIA & PINTURA EXPRESS',
        bg: '#232830',
        fg: '#fff7e0',
        accent: '#f5b841',
      },
      minimapColor: '#857d72',
    },
    {
      id: 'galpao-cais-01',
      style: 'portWarehouse',
      x: -102.0,
      z: -21.0,
      width: 18.0,
      depth: 12.0,
      height: 7.4,
      wallColor: '#7d8285',
      accentColor: '#1d567a',
      sign: {
        title: 'ARMAZÉM CAIS 01',
        subtitle: 'CARGAS & IMPORTADOS',
        bg: '#163d57',
        fg: '#f5f2ea',
        accent: '#f2b72b',
      },
      minimapColor: '#667178',
    },
  ]);
  gPortoSul.add(buildPortCrane(-113.0, -33.5, 0.25, lib, colliders));
  gPortoSul.add(
    buildShippingContainers(
      [
        { x: -94, z: -34.5, stack: 2, color: '#b53328', label: 'VRC-01' },
        { x: -86, z: -34.5, stack: 1, color: '#1d628c', label: 'RIO-88' },
        { x: -75, z: -34.5, stack: 2, color: '#c98a1c', label: 'PIX-404' },
      ],
      lib,
      colliders,
      occluders,
    ),
  );

  // --- Zona Portuária Norte ---
  addBuildings(gPortoNorte, [
    {
      id: 'galpao-logistica',
      style: 'portWarehouse',
      x: -99.0,
      z: -62.0,
      width: 21.0,
      depth: 13.5,
      height: 8.0,
      wallColor: '#848682',
      accentColor: '#8f3524',
      sign: {
        title: 'DOCAS VICE RIO CITY',
        subtitle: 'TERMINAL LOGÍSTICO',
        bg: '#632216',
        fg: '#fff5e4',
        accent: '#f5c332',
      },
    },
    {
      id: 'terminal-aduaneiro',
      style: 'commercialPopular',
      x: -75.0,
      z: -68.0,
      width: 12.0,
      depth: 11.0,
      height: 6.4,
      wallColor: '#c9c2b2',
      trimColor: '#36454f',
      sign: {
        title: 'ALFÂNDEGA & CAFÉ',
        subtitle: 'LIBERAÇÃO EM 90 DIAS ÚTEIS',
        bg: '#2c3a44',
        fg: '#fff7e0',
        accent: '#e0a938',
      },
    },
  ]);
  gPortoNorte.add(buildPortCrane(-112.5, -74.5, -0.35, lib, colliders));
  gPortoNorte.add(
    buildShippingContainers(
      [
        { x: -96, z: -74.8, stack: 2, color: '#1b7a58', label: 'CAP-22' },
        { x: -88, z: -74.8, stack: 1, color: '#b53328', label: 'SOL-09' },
        { x: -112, z: -58.0, stack: 1, rotY: Math.PI / 2, color: '#2b4d78', label: 'MAR-77' },
      ],
      lib,
      colliders,
      occluders,
    ),
  );

  // --- Camelódromo do Zap ---
  addBuildings(gCamelodromo, [
    {
      id: 'galeria-25',
      style: 'commercialPopular',
      x: -11.5,
      z: -65.5,
      width: 9.2,
      depth: 19.0,
      height: 7.8,
      wallColor: '#e6c57a',
      trimColor: '#fff5e0',
      awning: ['#1d6fa5', '#fff5e0'],
      facing: 'E',
      sign: {
        title: 'GALERIA DO BOLETO',
        subtitle: 'BOXES 01 A 199',
        bg: '#134c73',
        fg: '#fff7e0',
        accent: '#f5c332',
      },
    },
    {
      id: 'atacadao-cabo',
      style: 'commercialPopular',
      x: -47.5,
      z: -65.5,
      width: 9.2,
      depth: 19.0,
      height: 7.4,
      wallColor: '#d98a6c',
      trimColor: '#fff5e0',
      awning: ['#b83227', '#f5c332'],
      facing: 'W',
      sign: {
        title: 'ATACADÃO DO CABO',
        subtitle: 'CAPINHAS & PELÍCULAS',
        bg: '#8a1e16',
        fg: '#fff7e0',
        accent: '#f5c332',
      },
    },
  ]);
  gCamelodromo.add(buildCamelodromoRow(-29.5, -58.5, 5, lib, colliders));
  gCamelodromo.add(buildCamelodromoRow(-29.5, -69.5, 5, lib, colliders));
  // Overhead welcome portal arch at south edge of Camelódromo
  const archMat = lib.standard('#b83227', 0.55, 0.2);
  const apL = new THREE.Mesh(lib.box(0.38, 4.2, 0.38), archMat);
  apL.position.set(-34, CURB_HEIGHT + 2.1, -52);
  const apR = apL.clone();
  apR.position.x = -25;
  const archSignMat = lib.standard('#ffffff', 0.45, 0.1, 'cam_arch');
  archSignMat.map = lib.textures.createSignTexture({
    title: 'CAMELÓDROMO DO ZAP',
    subtitle: 'COMÉRCIO POPULAR · VICE RIO CITY',
    bg: '#155c3c',
    fg: '#fff7e0',
    accent: '#f5c332',
  });
  const archBoard = new THREE.Mesh(lib.box(9.6, 1.5, 0.3), [archMat, archMat, archMat, archMat, archSignMat, archSignMat]);
  archBoard.position.set(-29.5, CURB_HEIGHT + 4.1, -52);
  gCamelodromo.add(apL, apR, archBoard);

  // --- Centro & Praça (Largo da Garapa, Cine Gambiarra, glass towers) ---
  addBuildings(gCentro, [
    {
      id: 'cine-gambiarra',
      style: 'artDeco',
      x: 10.6,
      z: -60.5,
      width: 9.2,
      depth: 13.5,
      height: 9.8,
      wallColor: '#9c2d3a',
      trimColor: '#f5e4c3',
      accentColor: '#f2b72b',
      sign: {
        title: 'CINE GAMBIARRA',
        subtitle: 'SESSÃO DUPLA · PIPOCA EXTRA',
        bg: '#1e161a',
        fg: '#f5c332',
        accent: '#e05a3e',
      },
      minimapColor: '#9c2d3a',
    },
    {
      id: 'banco-boleto',
      style: 'modernGlass',
      x: 10.8,
      z: -74.0,
      width: 9.6,
      depth: 9.2,
      height: 15.8,
      wallColor: '#3a4652',
      glassColor: '#6d5d46',
      trimColor: '#d4c29a',
      accentColor: '#c99b2e',
      facing: 'W',
      sign: {
        title: 'BANCO DO BOLETO',
        subtitle: 'FILA ÚNICA DESDE 1994',
        bg: '#1f2833',
        fg: '#fff7e0',
        accent: '#f5c332',
      },
      minimapColor: '#4c5b69',
    },
    {
      id: 'torre-guanabara',
      style: 'modernGlass',
      x: 48.2,
      z: -59.5,
      width: 10.2,
      depth: 11.8,
      height: 24.5,
      wallColor: '#25394a',
      glassColor: '#3b7ba8',
      trimColor: '#cfd9e0',
      accentColor: '#1f4f73',
      minimapColor: '#2e5c7d',
    },
    {
      id: 'torre-bargas',
      style: 'modernGlass',
      x: 48.2,
      z: -73.0,
      width: 10.2,
      depth: 10.5,
      height: 19.6,
      wallColor: '#223b3b',
      glassColor: '#2e7d78',
      trimColor: '#d1e0de',
      accentColor: '#1a524e',
      facing: 'N',
      minimapColor: '#27615d',
    },
    {
      id: 'palacio-garapa',
      style: 'colonialSobrado',
      x: 30.0,
      z: -77.2,
      width: 16.5,
      depth: 5.8,
      height: 8.8,
      wallColor: '#e8c47a',
      trimColor: '#fff8eb',
      shutterColor: '#245e47',
      sign: {
        title: 'CASA DA CULTURA',
        subtitle: 'LARGO DA GARAPA',
        bg: '#244a3a',
        fg: '#fff7e0',
        accent: '#f5c332',
      },
    },
  ]);
  const fountain = buildPlazaFountain(30.0, -66.2, lib, colliders);
  fountain.waterJet.userData.noMerge = true;
  gCentro.add(fountain.group);

  // --- Vila dos Ipês (Colonial sobrados & blooming Ipês) ---
  addBuildings(gVilaIpes, [
    { id: 'sobrado-1', style: 'colonialSobrado', x: 75.5, z: -20.5, width: 10.0, depth: 9.0, height: 7.4, wallColor: '#e2a14c', trimColor: '#fff7e8', shutterColor: '#215742' },
    { id: 'sobrado-2', style: 'colonialSobrado', x: 89.0, z: -20.5, width: 10.0, depth: 9.0, height: 6.8, wallColor: '#d96b52', trimColor: '#fff7e8', shutterColor: '#2a4d69' },
    { id: 'sobrado-3', style: 'colonialSobrado', x: 106.5, z: -21.0, width: 11.2, depth: 9.5, height: 7.8, wallColor: '#5c9aa0', trimColor: '#fff7e8', shutterColor: '#8f3a2b' },
    { id: 'res-laranjeiras', style: 'residentialMid', x: 79.0, z: -33.5, width: 14.5, depth: 8.8, height: 10.4, wallColor: '#eadbc0', trimColor: '#fffaf0', hasBalconies: true, facing: 'N' },
    { id: 'sobrado-4', style: 'colonialSobrado', x: 105.0, z: -33.5, width: 12.0, depth: 8.8, height: 7.2, wallColor: '#e6c87a', trimColor: '#fff7e8', shutterColor: '#245e47', facing: 'N' },
  ]);

  // --- Jardim Carioca (Residential blocks & neighborhood futsal court) ---
  gJardim.add(buildFutsalCourt(82.5, -65.5, lib, colliders));
  addBuildings(gJardim, [
    { id: 'ed-jardim-sul', style: 'residentialMid', x: 107.5, z: -58.5, width: 12.0, depth: 10.0, height: 12.2, wallColor: '#d9c5a8', trimColor: '#fff7ea', hasBalconies: true },
    { id: 'ed-jardim-norte', style: 'residentialMid', x: 107.5, z: -72.8, width: 13.0, depth: 10.0, height: 14.4, wallColor: '#b7c9c1', trimColor: '#fff7ea', hasBalconies: true, facing: 'N' },
    { id: 'sobrado-jardim', style: 'colonialSobrado', x: 74.0, z: -76.2, width: 10.5, depth: 6.8, height: 6.8, wallColor: '#d98c72', trimColor: '#fff7ea', shutterColor: '#2c5c4a', facing: 'N' },
  ]);

  // --- Mirante do 1 Tracinho & Escadaria do Wi-Fi (shifted north of Av. Presidente Gambiarra) ---
  gMirante.add(buildEscadariaDoWifi(lib, colliders));
  gMirante.add(
    buildBuilding(
      {
        id: 'bar-da-laje',
        style: 'commercialPopular',
        x: -12.5,
        z: -156.5,
        y: ESCADARIA.miranteHeight,
        width: 7.8,
        depth: 5.2,
        height: 3.9,
        wallColor: '#e8b954',
        trimColor: '#fff7ea',
        awning: ['#1d6fa5', '#fff7ea'],
        sign: {
          title: 'BAR DA LAJE',
          subtitle: 'PASTEL · MATE · 1 TRACINHO',
          bg: '#16456b',
          fg: '#fff7e0',
          accent: '#f5c332',
        },
      },
      lib,
      colliders,
      occluders,
    ),
  );

  // --- Orla / Beachfront props (keeping x = -28..+18 wide open for Caio & title camera!) ---
  gOrlaCentro.add(buildOrelhao(4.4, 5.8, lib, colliders));
  gOrlaCentro.add(buildBeachKiosk(26.0, 12.8, 'QUIOSQUE DO COCO', lib, colliders));
  gOrlaCentro.add(buildLifeguardPost(12.5, 22.8, lib, colliders));

  gOrlaOeste.add(buildBeachKiosk(-38.0, 12.8, 'QUIOSQUE MARÉ MANSA', lib, colliders));
  gOrlaOeste.add(buildBeachKiosk(-86.0, 12.8, 'QUIOSQUE DO CAIS', lib, colliders));
  const pier = buildHarborPier(lib);
  pier.boat.userData.noMerge = true;
  gOrlaOeste.add(pier.group);

  gOrlaLeste.add(buildBeachKiosk(78.0, 12.8, 'QUIOSQUE DO IPÊ', lib, colliders));
  gOrlaLeste.add(buildBeachKiosk(152.0, 12.8, 'QUIOSQUE DO LEME', lib, colliders));
  gOrlaLeste.add(buildLifeguardPost(94.0, 22.8, lib, colliders));
  gOrlaLeste.add(buildLifeguardPost(168.0, 22.8, lib, colliders));

  // Populate all Phase 3 new industrial, automotive, suburb & east beach blocks
  populatePhase3Districts(
    {
      indSul: gIndSul,
      indNorte: gIndNorte,
      indTopo: gIndTopo,
      auto: gAuto,
      suburbio: gSuburbio,
      santa: gSanta,
      leme: gLeme,
      parqueLeste: gParqueLeste,
      resBrisa: gResBrisa,
    },
    lib,
    colliders,
    occluders,
  );

  // Subtle glowing floor mats marking accessible interior doors (Bar & Depósito do Zé)
  const doorGlowMat = lib.trackMat(
    new THREE.MeshBasicMaterial({
      color: '#f5c332',
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  for (const door of [WORLD_POIS.barDoor, WORLD_POIS.depotDoor]) {
    const ring = new THREE.Mesh(lib.trackGeo(new THREE.RingGeometry(0.65, 0.92, 18)), doorGlowMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(door.x, CURB_HEIGHT + 0.045, door.z);
    ring.userData.noMerge = true;
    (door === WORLD_POIS.barDoor ? gCopaLeste : gPortoSul).add(ring);
  }

  // Batch static building & prop meshes inside each chunk group by material
  // while keeping dynamic subtrees (fountain jet, bobbing boat, door rings) and occluders intact.
  const allChunkGroups = [
    gPortoSul,
    gPortoNorte,
    gCopaOeste,
    gCopaLeste,
    gVilaIpes,
    gCamelodromo,
    gCentro,
    gJardim,
    gMirante,
    gOrlaOeste,
    gOrlaCentro,
    gOrlaLeste,
    gIndSul,
    gIndNorte,
    gIndTopo,
    gAuto,
    gSuburbio,
    gSanta,
    gLeme,
    gParqueLeste,
    gResBrisa,
  ];
  for (const cg of allChunkGroups) {
    const prevVisible = cg.visible;
    cg.visible = true;
    mergeStaticMeshesByMaterial(cg, lib, occluders);
    cg.visible = prevVisible;
  }

  // ---------------------------------------------------------------------------
  // 3. Instanced foliage, streetlamps, catenary cables & street furniture
  // ---------------------------------------------------------------------------
  const palms: PalmSpec[] = [];
  for (let x = -170; x <= 174; x += 16) {
    // Keep Caio spawn & title camera cone (-22..+12) cleanly framed without poles/trunks blocking
    if (x > -24 && x < 14) continue;
    palms.push({ x, y: 0.02, z: 11.4, height: 7.4 + (Math.abs(x) % 5) * 0.45, leanYaw: x * 0.13 });
  }
  root.add(buildCoastalPalms(palms, lib));

  const trees: TreeSpec[] = [
    // Copabacana accents
    { x: 29.0, y: CURB_HEIGHT, z: -12.2, kind: 'amendoeira', scale: 0.95 },
    { x: -50.5, y: CURB_HEIGHT, z: -12.2, kind: 'amendoeira', scale: 1.0 },
    { x: 51.0, y: CURB_HEIGHT, z: -12.2, kind: 'ipeAmarelo', scale: 1.05 },
    // Centro · Largo da Garapa corners
    { x: 20.0, y: CURB_HEIGHT, z: -57.5, kind: 'amendoeira', scale: 1.1 },
    { x: 40.0, y: CURB_HEIGHT, z: -57.5, kind: 'ipeAmarelo', scale: 1.05 },
    { x: 20.0, y: CURB_HEIGHT, z: -72.0, kind: 'ipeRoxo', scale: 1.0 },
    { x: 40.0, y: CURB_HEIGHT, z: -72.0, kind: 'amendoeira', scale: 1.05 },
    // Vila dos Ipês blooming avenue!
    { x: 69.0, y: CURB_HEIGHT, z: -12.2, kind: 'ipeAmarelo', scale: 1.12 },
    { x: 82.0, y: CURB_HEIGHT, z: -12.2, kind: 'ipeRoxo', scale: 1.08 },
    { x: 98.0, y: CURB_HEIGHT, z: -12.2, kind: 'ipeAmarelo', scale: 1.1 },
    { x: 114.0, y: CURB_HEIGHT, z: -12.2, kind: 'ipeRoxo', scale: 1.05 },
    { x: 92.5, y: CURB_HEIGHT, z: -27.5, kind: 'ipeAmarelo', scale: 1.18 },
    { x: 69.5, y: CURB_HEIGHT, z: -37.5, kind: 'amendoeira', scale: 1.0 },
    // Jardim Carioca, Leme, Santa Gambiarra & Mirante
    { x: 70.0, y: CURB_HEIGHT, z: -54.0, kind: 'ipeRoxo', scale: 1.08 },
    { x: 96.5, y: CURB_HEIGHT, z: -54.0, kind: 'amendoeira', scale: 1.02 },
    { x: 96.5, y: CURB_HEIGHT, z: -75.5, kind: 'ipeAmarelo', scale: 1.1 },
    { x: 142.0, y: CURB_HEIGHT, z: -75.0, kind: 'ipeAmarelo', scale: 1.1 },
    { x: 170.0, y: CURB_HEIGHT, z: -52.5, kind: 'ipeRoxo', scale: 1.0 },
    { x: 89.0, y: CURB_HEIGHT, z: -96.0, kind: 'ipeAmarelo', scale: 1.12 },
    { x: 13.5, y: ESCADARIA.miranteHeight, z: -157.0, kind: 'ipeAmarelo', scale: 0.92 },
  ];
  root.add(buildShadeTrees(trees, lib));

  const rand = mulberry32(7707);
  const umbrellas: UmbrellaSpec[] = [];
  const umbColors = ['#d93b2b', '#1d75b5', '#f0b829', '#1b8f64', '#e86f2c', '#f2ede2'];
  for (let x = -112; x <= 174; x += 10.5) {
    if (x > -24 && x < 2) continue; // Keep title camera foreground sweep crystal clear!
    const ux = x + (rand() - 0.5) * 3.0;
    const uz = 16.5 + (rand() - 0.5) * 4.5;
    umbrellas.push({ x: ux, y: groundHeightAt(ux, uz), z: uz, color: umbColors[Math.floor(rand() * umbColors.length)] });
  }
  root.add(buildBeachUmbrellas(umbrellas, lib));

  // Gooseneck streetlamps along the 4 avenues (skipping intersections & title sightline)
  const lamps: LampSpec[] = [];
  for (const h of HORIZONTAL_ROADS) {
    for (let x = -170; x <= 170; x += 28) {
      if (VERTICAL_ROADS.some((v) => Math.abs(x - v.coord) < v.width / 2 + 5.5)) continue;
      lamps.push({ x, z: h.coord - h.width / 2 - 0.85, rotY: 0 });
      const skipForTitle = h.id === 'av-atlantida' && x >= -24 && x <= 4;
      if (!skipForTitle && Math.abs(x) > 8) {
        lamps.push({ x, z: h.coord + h.width / 2 + 0.85, rotY: Math.PI });
      }
    }
  }
  root.add(buildStreetLamps(lamps, lib));
  root.add(buildOverheadCables(lamps, lib));

  // Instanced benches, orange Comlurb trash bins, bollards & hydrants
  const benches: { x: number; y: number; z: number; rotY: number }[] = [
    { x: 16, y: CURB_HEIGHT, z: 8.6, rotY: 0 },
    { x: -32, y: CURB_HEIGHT, z: 8.6, rotY: 0 },
    { x: 46, y: CURB_HEIGHT, z: 8.6, rotY: 0 },
    { x: 86, y: CURB_HEIGHT, z: 8.6, rotY: 0 },
    { x: 24, y: CURB_HEIGHT, z: -60.5, rotY: 0 },
    { x: 36, y: CURB_HEIGHT, z: -60.5, rotY: 0 },
    { x: 24, y: CURB_HEIGHT, z: -72.0, rotY: Math.PI },
    { x: 36, y: CURB_HEIGHT, z: -72.0, rotY: Math.PI },
    { x: 8, y: ESCADARIA.miranteHeight, z: -155.0, rotY: 0 },
    { x: -8, y: ESCADARIA.miranteHeight, z: -155.0, rotY: 0 },
  ];
  const bins: { x: number; z: number }[] = [];
  const bollards: { x: number; z: number }[] = [];
  const hydrants: { x: number; z: number }[] = [];
  for (let x = -100; x <= 100; x += 26) {
    if (Math.abs(x) < 10) continue;
    bins.push({ x, z: 8.8 });
    bins.push({ x: x + 4, z: -10.9 });
    if (x % 52 !== 0) hydrants.push({ x: x - 6, z: -10.9 });
  }
  for (let x = 22.8; x <= 27.6; x += 1.6) {
    bollards.push({ x, z: -10.6 });
  }
  root.add(buildStreetFurniture(benches, bins, bollards, hydrants, lib, colliders));

  // Phase 4: Two real drivable bridges + full second city (Niterói do Pix)
  const bayBridges = buildBayBridges(lib, colliders, occluders);
  root.add(bayBridges.group);
  const secondCity = buildSecondCity(lib, chunks, colliders, occluders);
  root.add(secondCity.group);

  // Phase 5: Organic Eastern/Southern half of Island 1 (Cristo, Maracanã, Tijuca, Ipanemão, Lebrão)
  const organicIsland = buildOrganicHalfIsland(lib, chunks, colliders, occluders, modelLib);
  root.add(organicIsland.group);

  // Phase 6: Massively expanded mega world (Barra, Jacaré, Alto, Serra, Rural, Usina, Porto Velho, Gamboa, Lapa, Airport, Vila/Praia do Povo, Ilha do Sol)
  const megaWorld = buildMegaWorld(lib, chunks, colliders, occluders);
  root.add(megaWorld.group);

  // Phase 7: Highway gantries, Serra mountain tunnel, viaduct guardrails, 3 new scenic destinations & urban micro-detailing
  root.add(buildPhase7WorldPolish(lib, chunks, colliders, occluders));

  scene.add(root);

  // Sync fog parameters when lighting quality changes
  const fog = scene.fog as THREE.Fog | null;

  return {
    root,
    colliders,
    occluders,
    update: (
      elapsed: number,
      playerX: number,
      playerZ: number,
      ownedPropertyIds: readonly string[] = [],
      storyMarker: { x: number; z: number; label: string } | null = null,
      nightFactor = 0,
      sunDir?: THREE.Vector3,
    ) => {
      oceanMat.uniforms.uTime.value = elapsed;
      oceanMat.uniforms.uNightFactor.value = nightFactor;
      if (sunDir) oceanMat.uniforms.uSunDir.value.copy(sunDir);
      if (fog) {
        oceanMat.uniforms.uFogNear.value = fog.near;
        oceanMat.uniforms.uFogFar.value = fog.far;
        oceanMat.uniforms.uFogColor.value.copy(fog.color);
      }
      // Subtle animated water jet shimmer at Largo da Garapa fountain
      const jetScale = 0.88 + Math.sin(elapsed * 5.2) * 0.14;
      fountain.waterJet.scale.set(1, jetScale, 1);
      // Gentle boat bobbing at Píer da Guanabara
      pier.boat.position.y = -0.34 + Math.sin(elapsed * 1.4) * 0.12;
      pier.boat.rotation.z = Math.sin(elapsed * 1.1) * 0.04;
      // Blinking aviation beacon atop Pico do Sinal
      peaks.beacon.emissiveIntensity = Math.sin(elapsed * 2.4) > 0.2 ? 1.8 : 0.1;
      // Sync signalized intersection traffic lights & bridge beacons / activity rings
      trafficLights.update(elapsed);
      bayBridges.update(elapsed);
      secondCity.update(elapsed);
      organicIsland.update(elapsed, ownedPropertyIds, storyMarker, playerX, playerZ);
      megaWorld.update(elapsed);
    },
  };
}
