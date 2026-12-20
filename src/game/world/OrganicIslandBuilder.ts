import * as THREE from 'three';
import type { ChunkManager } from '../chunks/ChunkManager';
import { WORLD_SHOPS } from '../economy/EconomySystem';
import { WORLD_PROPERTIES } from '../economy/PropertySystem';
import { STORY_CHARACTERS } from '../missions/StorySystem';
import { mulberry32 } from '../core/random';
import type { AabbCollider } from '../core/types';
import type { MaterialLibrary } from '../rendering/MaterialLibrary';
import { mergeStaticMeshesByMaterial } from '../rendering/MeshMerge';
import { assignNamedModel } from '../entities/CharacterModelCatalog';
import type { CharacterModelLibrary, GlbCharacterController } from '../entities/CharacterModelLibrary';
import { isInsideLandmarkClearZone, RIO_HALF_ISLAND_POIS } from './RioGeography';
import { groundHeightAt, WATER_LEVEL } from './Terrain';

export interface OrganicIslandHandle {
  group: THREE.Group;
  update: (
    elapsed: number,
    ownedPropertyIds: readonly string[],
    storyMarker: { x: number; z: number; label: string } | null,
    playerX?: number,
    playerZ?: number,
  ) => void;
}

function addBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = false,
  receiveShadow = true,
  rotY = 0,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (rotY !== 0) mesh.rotation.y = rotY;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

function buildStoryNpcMesh(
  name: string,
  shirtHex: string,
  pantsHex: string,
  skinHex: string,
  lib: MaterialLibrary,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const skinMat = lib.standard(skinHex, 0.72);
  const shirtMat = lib.standard(shirtHex, 0.78);
  const pantsMat = lib.standard(pantsHex, 0.85);
  const hairMat = lib.standard('#1f1916', 0.9);
  const shoeMat = lib.standard('#262320', 0.9);

  // Legs
  addBox(g, 0.2, 0.78, 0.22, -0.13, 0.42, 0, pantsMat, true);
  addBox(g, 0.2, 0.78, 0.22, 0.13, 0.42, 0, pantsMat, true);
  addBox(g, 0.22, 0.1, 0.28, -0.13, 0.05, 0.03, shoeMat);
  addBox(g, 0.22, 0.1, 0.28, 0.13, 0.05, 0.03, shoeMat);
  // Torso & arms
  addBox(g, 0.5, 0.62, 0.26, 0, 1.12, 0, shirtMat, true);
  addBox(g, 0.16, 0.56, 0.16, -0.34, 1.1, 0, shirtMat, true);
  addBox(g, 0.16, 0.56, 0.16, 0.34, 1.1, 0, shirtMat, true);
  // Hands
  addBox(g, 0.13, 0.13, 0.13, -0.34, 0.78, 0, skinMat);
  addBox(g, 0.13, 0.13, 0.13, 0.34, 0.78, 0, skinMat);
  // Head & hair
  addBox(g, 0.3, 0.32, 0.3, 0, 1.62, 0, skinMat, true);
  addBox(g, 0.32, 0.12, 0.32, 0, 1.76, -0.01, hairMat);

  return g;
}

/**
 * Builds the real-scale organic Eastern/Southern half of Island 1 (VICE RIO CITY)
 * anchored to the attached official map (/assets/aistudio/image_93416030.png):
 *  - Monumental Cristo da Esperança peak & Art Deco statue (52, -228)
 *  - Real-scale oval Estádio Maracanã & floodlight esplanade (-128, -206)
 *  - Lush Maciço da Tijuca ridge (-206, -195)
 *  - Curved Copacabana do Sul / Ipanemão / Lebrão sandy bays, rocky headlands & offshore islets
 *  - Interactive 3D markers for Shops, Properties, and Story NPCs (Dra. Bia & Seu Valdir)
 */
export function buildOrganicHalfIsland(
  lib: MaterialLibrary,
  chunks: ChunkManager,
  colliders: AabbCollider[],
  occluders: THREE.Object3D[],
  modelLib?: CharacterModelLibrary,
): OrganicIslandHandle {
  const group = new THREE.Group();
  group.name = 'vice-rio-organic-half-island';

  const rand = mulberry32(5510);

  // Materials
  const graniteMat = lib.standard('#6b645c', 0.94, 0.04);
  const graniteDarkMat = lib.standard('#4d4842', 0.96, 0.04);
  const foliageDarkMat = lib.standard('#274d24', 0.92);
  const foliageMidMat = lib.standard('#37672f', 0.9);
  const trunkMat = lib.standard('#5c4632', 0.95);
  const sandMat = lib.standard('#e6cf9e', 0.94);
  const promenadeMat = lib.standard('#d8d0c0', 0.85);
  const asphaltMat = lib.standard('#3a3d42', 0.9);
  const concreteMat = lib.standard('#bfb9ae', 0.86);
  const concreteTrimMat = lib.standard('#ded9cf', 0.82);
  const grassFieldMat = lib.standard('#2d8a3c', 0.88);
  const roofWhiteMat = lib.standard('#ece9e1', 0.62, 0.08);
  const statueWhiteMat = lib.registerNightEmissive(
    lib.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#ece8df',
        roughness: 0.56,
        metalness: 0.06,
        emissive: new THREE.Color('#fff0cf'),
        emissiveIntensity: 0.14,
      }),
    ),
    0.1,
    1.15,
  );
  const glassBlueMat = lib.standard('#3c6f89', 0.25, 0.45);
  const woodDeckMat = lib.standard('#8f6743', 0.88);
  const seatBlueMat = lib.standard('#1f5a99', 0.75);
  const seatYellowMat = lib.standard('#e6b228', 0.75);
  const floodGlowMat = lib.registerNightEmissive(
    lib.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fff6db',
        emissive: new THREE.Color('#ffe8a3'),
        emissiveIntensity: 0.9,
        roughness: 0.2,
      }),
    ),
    0.65,
    2.8,
  );

  // ---------------------------------------------------------------------------
  // 1. Cristo da Esperança Summit & Monumental Art Deco Statue (52, -228)
  // ---------------------------------------------------------------------------
  const gCristo = new THREE.Group();
  gCristo.name = 'chunk-cristo-esperanca';
  const cx = RIO_HALF_ISLAND_POIS.cristo.x;
  const cz = RIO_HALF_ISLAND_POIS.cristo.z;
  const summitY = RIO_HALF_ISLAND_POIS.cristo.elevation;

  // Dramatic Corcovado granite peak pedestal massif
  const peakGeo = new THREE.CylinderGeometry(16, 46, summitY + 2, 18, 4);
  const peakPos = peakGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < peakPos.count; i++) {
    const px = peakPos.getX(i);
    const py = peakPos.getY(i);
    const pz = peakPos.getZ(i);
    const noise = Math.sin(px * 0.14 + pz * 0.1) * 2.2 + Math.cos(py * 0.2) * 1.4;
    if (py < (summitY + 2) * 0.42) {
      peakPos.setX(i, px + (px >= 0 ? noise * 0.65 : -noise * 0.5));
      peakPos.setZ(i, pz + noise * 0.6);
    }
  }
  peakGeo.computeVertexNormals();
  const peakMesh = new THREE.Mesh(peakGeo, graniteMat);
  peakMesh.position.set(cx, (summitY + 2) * 0.5 - 2, cz);
  peakMesh.castShadow = true;
  peakMesh.receiveShadow = true;
  gCristo.add(peakMesh);

  // Lush hillside skirt around base of Cristo peak
  const skirtMesh = new THREE.Mesh(new THREE.ConeGeometry(62, 26, 16), foliageDarkMat);
  skirtMesh.position.set(cx - 2, 11, cz + 4);
  skirtMesh.scale.set(1.15, 1, 1.0);
  skirtMesh.receiveShadow = true;
  gCristo.add(skirtMesh);

  // Flat lookout mirante deck at south side of summit
  const deckMesh = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 17.5, 2.2, 20), promenadeMat);
  deckMesh.position.set(cx, summitY - 0.9, cz);
  deckMesh.receiveShadow = true;
  gCristo.add(deckMesh);

  // South access terrace platform matching Story/Activity waypoint (cx, cz + 18)
  addBox(gCristo, 18, 1.4, 14, cx, summitY - 0.7, cz + 16, promenadeMat, false, true);
  // Subtle zig-zag paved access ramp connecting lower Morro ridge to Cristo lookout
  addBox(gCristo, 9.5, 0.8, 38, cx, summitY - 11.5, cz + 38, asphaltMat, false, true);
  addBox(gCristo, 1.0, 1.2, 18, cx - 8.5, summitY + 0.5, cz + 16, concreteTrimMat);
  addBox(gCristo, 1.0, 1.2, 18, cx + 8.5, summitY + 0.5, cz + 16, concreteTrimMat);

  // Stone pedestal & monumental white Art Deco statue (~18m tall + 5m pedestal)
  addBox(gCristo, 6.2, 5.2, 6.2, cx, summitY + 2.6, cz, concreteTrimMat, true, true);
  addBox(gCristo, 7.6, 1.1, 7.6, cx, summitY + 0.55, cz, concreteMat, true, true);

  const statueGroup = new THREE.Group();
  statueGroup.position.set(cx, summitY + 5.2, cz);
  // Robe / torso (tapered Art Deco silhouette)
  const robeMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 2.45, 12.2, 10), statueWhiteMat);
  robeMesh.position.y = 6.1;
  robeMesh.castShadow = true;
  statueGroup.add(robeMesh);
  // Broad shoulders & outstretched arms (total wingspan ~19m)
  addBox(statueGroup, 18.8, 1.55, 1.85, 0, 11.6, 0.1, statueWhiteMat, true, false);
  // Hands slightly angled downward
  addBox(statueGroup, 1.45, 0.9, 1.35, -9.8, 11.35, 0.15, statueWhiteMat);
  addBox(statueGroup, 1.45, 0.9, 1.35, 9.8, 11.35, 0.15, statueWhiteMat);
  // Head tilted slightly forward watching over Vice Rio City
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(1.38, 12, 10), statueWhiteMat);
  headMesh.position.set(0, 13.7, 0.35);
  headMesh.scale.set(0.88, 1.08, 0.92);
  headMesh.castShadow = true;
  statueGroup.add(headMesh);
  // Base uplights framing Cristo at dusk/night
  const haloLightGeo = new THREE.RingGeometry(4.0, 5.6, 20);
  const haloLightMesh = new THREE.Mesh(haloLightGeo, floodGlowMat);
  haloLightMesh.rotation.x = -Math.PI / 2;
  haloLightMesh.position.set(cx, summitY + 0.25, cz);
  gCristo.add(haloLightMesh);
  gCristo.add(statueGroup);

  const cristoBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.65, 8, 8),
    lib.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#ffdf8c',
        emissive: new THREE.Color('#ffcf5e'),
        emissiveIntensity: 1.9,
      }),
    ),
  );
  cristoBeacon.position.set(cx, summitY + 20.5, cz);
  gCristo.add(cristoBeacon);

  group.add(gCristo);
  mergeStaticMeshesByMaterial(gCristo, lib, occluders);
  chunks.registerTarget(cx, cz, gCristo);
  colliders.push({
    id: 'cristo-pedestal',
    minX: cx - 4.0,
    maxX: cx + 4.0,
    minZ: cz - 4.0,
    maxZ: cz + 4.0,
    kind: 'building',
    color: '#ded9cf',
  });

  // ---------------------------------------------------------------------------
  // 2. Real-Scale Oval Estádio Maracanã (-128, -206) — Rebuilt Phase 6
  // ---------------------------------------------------------------------------
  const gMaracana = new THREE.Group();
  gMaracana.name = 'chunk-estadio-maracana';
  const mx = RIO_HALF_ISLAND_POIS.maracana.x;
  const mz = RIO_HALF_ISLAND_POIS.maracana.z;
  const mBaseY = RIO_HALF_ISLAND_POIS.maracana.elevation;

  // Double-sided structural materials (eliminates backface-culled hollow walls)
  const bowlWallMat = lib.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#bfb9ae',
      roughness: 0.86,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
  );
  const bowlGlassMat = lib.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#3c6f89',
      roughness: 0.25,
      metalness: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  const seatLowerDS = lib.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1f5a99',
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const seatUpperDS = lib.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e6b228',
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const roofRingDS = lib.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ece9e1',
      roughness: 0.62,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
  );
  const pitchLineMat = lib.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f7f5f0',
      roughness: 0.65,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.DoubleSide,
    }),
  );
  const goalPostMat = lib.standard('#f4f4f2', 0.35, 0.25);
  const netMat = lib.trackMat(
    new THREE.MeshBasicMaterial({
      color: '#e6eef2',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      wireframe: false,
      depthWrite: false,
    }),
  );
  const tunnelDarkMat = lib.standard('#1c1f24', 0.96, 0.04);
  const grassStripeMat = lib.standard('#257733', 0.9);
  const flagRedMat = lib.standard('#d9322b', 0.7);
  const dugoutGlassMat = lib.standard('#5e8ca3', 0.3, 0.35);

  // Paved esplanade plaza surrounding the stadium (top surface flush at mBaseY + 0.01)
  const espMesh = new THREE.Mesh(new THREE.CylinderGeometry(64, 65, 0.5, 36), promenadeMat);
  espMesh.scale.set(1.16, 1, 0.94);
  espMesh.position.set(mx, mBaseY - 0.24, mz);
  espMesh.receiveShadow = true;
  gMaracana.add(espMesh);

  // Lower concourse walls split into 4 arc segments leaving N/S/E/W entry tunnels visually open
  const wallGap = 0.28;
  const seatGap = 0.36;
  const wallArc = Math.PI / 2 - wallGap;
  const seatArc = Math.PI / 2 - seatGap;
  for (let q = 0; q < 4; q++) {
    const thetaStart = q * (Math.PI / 2) + wallGap * 0.5;
    const outerLow = new THREE.Mesh(
      new THREE.CylinderGeometry(50.3, 48.5, 7.6, 12, 1, true, thetaStart, wallArc),
      bowlWallMat,
    );
    outerLow.scale.set(1.12, 1, 0.88);
    outerLow.position.set(mx, mBaseY + 3.8, mz);
    outerLow.castShadow = true;
    outerLow.receiveShadow = true;
    gMaracana.add(outerLow);

    const innerLow = new THREE.Mesh(
      new THREE.CylinderGeometry(47.9, 46.8, 7.6, 12, 1, true, thetaStart, wallArc),
      bowlWallMat,
    );
    innerLow.scale.set(1.12, 1, 0.88);
    innerLow.position.set(mx, mBaseY + 3.8, mz);
    gMaracana.add(innerLow);

    // Lower concourse skirt ring capping wall base cleanly between portals
    const baseCapGeo = new THREE.TorusGeometry(48.6, 1.4, 8, 12, wallArc);
    baseCapGeo.rotateZ(thetaStart);
    baseCapGeo.rotateX(Math.PI / 2);
    const baseCap = new THREE.Mesh(baseCapGeo, concreteTrimMat);
    baseCap.scale.set(1.12, 1, 0.88);
    baseCap.position.set(mx, mBaseY + 0.9, mz);
    gMaracana.add(baseCap);

    // Stepped blue lower seating ring split at N/S/E/W so player walks straight onto the pitch
    const sTheta = q * (Math.PI / 2) + seatGap * 0.5;
    const seatLowSeg = new THREE.Mesh(
      new THREE.CylinderGeometry(42.5, 31.2, 7.6, 12, 1, true, sTheta, seatArc),
      seatLowerDS,
    );
    seatLowSeg.scale.set(1.12, 1, 0.86);
    seatLowSeg.position.set(mx, mBaseY + 4.1, mz);
    gMaracana.add(seatLowSeg);
  }

  // Continuous upper outer/inner concourse bowl shells above the 4 portal lintels (y = 7.6..16.5)
  const outerHigh = new THREE.Mesh(new THREE.CylinderGeometry(52.5, 50.3, 8.9, 40, 1, true), bowlWallMat);
  outerHigh.scale.set(1.12, 1, 0.88);
  outerHigh.position.set(mx, mBaseY + 12.05, mz);
  outerHigh.castShadow = true;
  outerHigh.receiveShadow = true;
  gMaracana.add(outerHigh);

  const innerHigh = new THREE.Mesh(new THREE.CylinderGeometry(49.2, 47.9, 8.4, 40, 1, true), bowlWallMat);
  innerHigh.scale.set(1.12, 1, 0.88);
  innerHigh.position.set(mx, mBaseY + 11.8, mz);
  gMaracana.add(innerHigh);

  // Horizontal exterior fin ribbon & double-sided glass facade accent (above portal arches)
  const finBand = new THREE.Mesh(new THREE.TorusGeometry(51.4, 1.35, 8, 40), concreteTrimMat);
  finBand.rotation.x = Math.PI / 2;
  finBand.scale.set(1.12, 0.88, 1);
  finBand.position.set(mx, mBaseY + 12.8, mz);
  gMaracana.add(finBand);

  const glassBand = new THREE.Mesh(new THREE.CylinderGeometry(52.2, 51.4, 2.8, 36, 1, true), bowlGlassMat);
  glassBand.scale.set(1.12, 1, 0.88);
  glassBand.position.set(mx, mBaseY + 10.2, mz);
  gMaracana.add(glassBand);

  const tierMidDivider = new THREE.Mesh(new THREE.TorusGeometry(42.4, 0.85, 6, 40), concreteTrimMat);
  tierMidDivider.rotation.x = Math.PI / 2;
  tierMidDivider.scale.set(1.12, 0.86, 1);
  tierMidDivider.position.set(mx, mBaseY + 7.9, mz);
  gMaracana.add(tierMidDivider);

  const seatUpper = new THREE.Mesh(new THREE.CylinderGeometry(48.6, 41.8, 7.2, 40, 1, true), seatUpperDS);
  seatUpper.scale.set(1.12, 1, 0.86);
  seatUpper.position.set(mx, mBaseY + 11.4, mz);
  gMaracana.add(seatUpper);

  // Stepped concrete outer buttress ribs (12 radial ribs offset by 15° so none block N/S/E/W portals)
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const bx = mx + Math.cos(ang) * 55.2;
    const bz = mz + Math.sin(ang) * 43.2;
    addBox(gMaracana, 1.3, 15.6, 2.2, bx, mBaseY + 7.8, bz, concreteTrimMat, false, true, -ang + Math.PI / 2);
  }

  const makeBannerMat = (
    line1: string,
    line2: string,
    bg: string,
    accent: string,
    canvasW = 1024,
    canvasH = 176,
  ) => {
    if (typeof document === 'undefined') return seatBlueMat;
    const c = document.createElement('canvas');
    c.width = canvasW;
    c.height = canvasH;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvasW, canvasH);
      const borderInset = 12;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 8;
      ctx.strokeRect(borderInset, borderInset, canvasW - borderInset * 2, canvasH - borderInset * 2);

      const maxTextW = canvasW - 128;
      const fitFont = (text: string, startPx: number, minPx: number) => {
        let size = startPx;
        ctx.font = `bold ${size}px sans-serif`;
        while (size > minPx && ctx.measureText(text).width > maxTextW) {
          size -= 2;
          ctx.font = `bold ${size}px sans-serif`;
        }
      };

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      fitFont(line1, Math.round(canvasH * 0.34), 26);
      ctx.fillText(line1, canvasW / 2, line2 ? canvasH * 0.4 : canvasH * 0.5, maxTextW);
      if (line2) {
        ctx.fillStyle = accent;
        fitFont(line2, Math.round(canvasH * 0.175), 18);
        ctx.fillText(line2, canvasW / 2, canvasH * 0.72, maxTextW);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    lib.trackTexture(tex);
    return lib.registerNightEmissive(
      lib.trackMat(
        new THREE.MeshStandardMaterial({
          map: tex,
          emissive: new THREE.Color('#ffffff'),
          emissiveMap: tex,
          emissiveIntensity: 0.25,
          roughness: 0.4,
        }),
      ),
      0.22,
      1.35,
    );
  };

  // 4 Prominent Walkable Entry Portals / Tunnels (N, S, E, W)
  const portalSpecs = [
    { x: mx, z: mz + 43.5, rotY: 0, w: 12.5, d: 10.5, label: 'PORTÃO SUL · MARACANÃ' },
    { x: mx, z: mz - 43.5, rotY: Math.PI, w: 12.5, d: 10.5, label: 'PORTÃO NORTE · MARACANÃ' },
    { x: mx + 54.5, z: mz, rotY: Math.PI / 2, w: 12.5, d: 10.5, label: 'PORTÃO LESTE · MARACANÃ' },
    { x: mx - 54.5, z: mz, rotY: -Math.PI / 2, w: 12.5, d: 10.5, label: 'PORTÃO OESTE · MARACANÃ' },
  ];
  for (const p of portalSpecs) {
    const pGroup = new THREE.Group();
    pGroup.position.set(p.x, mBaseY, p.z);
    pGroup.rotation.y = p.rotY;
    // Left & right portal piers
    addBox(pGroup, 2.0, 7.2, p.d, -p.w / 2 + 1, 3.6, 0, concreteTrimMat, true, true);
    addBox(pGroup, 2.0, 7.2, p.d, p.w / 2 - 1, 3.6, 0, concreteTrimMat, true, true);
    // Overhead concrete arch lintel
    addBox(pGroup, p.w + 1.4, 2.2, p.d + 0.6, 0, 7.4, 0, concreteTrimMat, true, true);
    // Blue Carioca sign band above entrance
    addBox(pGroup, p.w + 1.6, 0.9, p.d + 0.8, 0, 8.6, 0, seatBlueMat);
    // Exterior readable PORTÃO sign
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(10.8, 1.85),
      makeBannerMat(p.label, 'ACESSO LIVRE AO GRAMADO', '#113c70', '#f5c842'),
    );
    signMesh.position.set(0, 7.55, p.d * 0.5 + 0.36);
    signMesh.userData.noMerge = true;
    pGroup.add(signMesh);
    // Dark recessed soffit ceiling & warm illuminated guide strips inside tunnel
    addBox(pGroup, p.w - 3.6, 0.3, p.d - 0.5, 0, 6.2, 0, tunnelDarkMat);
    addBox(pGroup, 0.55, 0.14, p.d - 2.0, -2.4, 6.02, 0, floodGlowMat);
    addBox(pGroup, 0.55, 0.14, p.d - 2.0, 2.4, 6.02, 0, floodGlowMat);
    gMaracana.add(pGroup);
  }

  // Interior LED scoreboard banner under the north roof rim (matched 18:4.4 aspect ratio)
  const scoreBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 4.4),
    makeBannerMat('MARACANÃ · VICE RIO', 'VRC 2 × 1 BOLETO FC  ·  2º TEMPO', '#0c1626', '#ffd43b', 1024, 250),
  );
  scoreBoard.position.set(mx, mBaseY + 14.0, mz - 36.2);
  scoreBoard.userData.noMerge = true;
  gMaracana.add(scoreBoard);

  // Cantilevered double-sided white tensioned roof ring
  const roofRing = new THREE.Mesh(new THREE.RingGeometry(29.5, 54.5, 44), roofRingDS);
  roofRing.rotation.x = -Math.PI / 2;
  roofRing.scale.set(1.12, 0.88, 1);
  roofRing.position.set(mx, mBaseY + 16.5, mz);
  roofRing.castShadow = true;
  roofRing.receiveShadow = true;
  gMaracana.add(roofRing);

  const roofRim = new THREE.Mesh(new THREE.TorusGeometry(54.2, 0.95, 6, 44), roofWhiteMat);
  roofRim.rotation.x = Math.PI / 2;
  roofRim.scale.set(1.12, 0.88, 1);
  roofRim.position.set(mx, mBaseY + 16.5, mz);
  gMaracana.add(roofRim);

  // Lush mowed-stripe soccer pitch (flat slab flush above esplanade)
  const pitchTopY = mBaseY + 0.06;
  addBox(gMaracana, 56, 0.26, 38, mx, mBaseY - 0.07, mz, grassFieldMat, false, true);
  // Subtle alternating dark-green turf stripes (slightly offset to avoid Z-fighting)
  for (let s = -24; s <= 24; s += 8) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(4, 36.2), grassStripeMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(mx + s, pitchTopY + 0.006, mz);
    stripe.receiveShadow = true;
    gMaracana.add(stripe);
  }

  // Crisp chalk markings using PlaneGeometry + polygonOffset (ZERO Z-fighting)
  const lineY = pitchTopY + 0.035;
  const addLineRect = (w: number, d: number, ox: number, oz: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), pitchLineMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(mx + ox, lineY, mz + oz);
    gMaracana.add(mesh);
  };
  // Touchlines, goal lines & halfway line
  addLineRect(52.0, 0.38, 0, -17.0);
  addLineRect(52.0, 0.38, 0, 17.0);
  addLineRect(0.38, 34.4, -26.0, 0);
  addLineRect(0.38, 34.4, 26.0, 0);
  addLineRect(0.38, 34.0, 0, 0);
  // Center circle & center spot
  const centerCircle = new THREE.Mesh(new THREE.RingGeometry(4.4, 4.78, 32), pitchLineMat);
  centerCircle.rotation.x = -Math.PI / 2;
  centerCircle.position.set(mx, lineY + 0.004, mz);
  gMaracana.add(centerCircle);
  const centerSpot = new THREE.Mesh(new THREE.CircleGeometry(0.45, 16), pitchLineMat);
  centerSpot.rotation.x = -Math.PI / 2;
  centerSpot.position.set(mx, lineY + 0.005, mz);
  gMaracana.add(centerSpot);

  // West & East penalty boxes, 6-yard goal areas & penalty spots
  for (const side of [-1, 1]) {
    const gx = side * 26.0;
    const penFront = gx - side * 8.4;
    addLineRect(0.36, 18.0, penFront, 0);
    addLineRect(8.4, 0.36, gx - side * 4.2, -9.0);
    addLineRect(8.4, 0.36, gx - side * 4.2, 9.0);

    const sixFront = gx - side * 3.0;
    addLineRect(0.34, 8.8, sixFront, 0);
    addLineRect(3.0, 0.34, gx - side * 1.5, -4.4);
    addLineRect(3.0, 0.34, gx - side * 1.5, 4.4);

    const penSpot = new THREE.Mesh(new THREE.CircleGeometry(0.32, 12), pitchLineMat);
    penSpot.rotation.x = -Math.PI / 2;
    penSpot.position.set(mx + gx - side * 5.8, lineY + 0.005, mz);
    gMaracana.add(penSpot);

    // 3D Goalposts, crossbar & translucent net planes
    const postX = mx + gx + side * 0.15;
    addBox(gMaracana, 0.18, 2.55, 0.18, postX, pitchTopY + 1.275, mz - 3.66, goalPostMat, true);
    addBox(gMaracana, 0.18, 2.55, 0.18, postX, pitchTopY + 1.275, mz + 3.66, goalPostMat, true);
    addBox(gMaracana, 0.18, 0.18, 7.5, postX, pitchTopY + 2.55, mz, goalPostMat, true);
    // Back frame supports & net volume
    const netDepth = 1.9;
    const backX = postX + side * netDepth;
    addBox(gMaracana, 0.1, 2.55, 0.1, backX, pitchTopY + 1.275, mz - 3.66, goalPostMat);
    addBox(gMaracana, 0.1, 2.55, 0.1, backX, pitchTopY + 1.275, mz + 3.66, goalPostMat);
    addBox(gMaracana, 0.1, 0.1, 7.4, backX, pitchTopY + 2.55, mz, goalPostMat);
    const backNet = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 2.5), netMat);
    backNet.rotation.y = Math.PI / 2;
    backNet.position.set(backX, pitchTopY + 1.25, mz);
    backNet.userData.noMerge = true;
    gMaracana.add(backNet);
    const topNet = new THREE.Mesh(new THREE.PlaneGeometry(netDepth, 7.32), netMat);
    topNet.rotation.x = -Math.PI / 2;
    topNet.position.set(postX + side * netDepth * 0.5, pitchTopY + 2.52, mz);
    topNet.userData.noMerge = true;
    gMaracana.add(topNet);
    for (const zSide of [-1, 1]) {
      const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(netDepth, 2.5), netMat);
      sideNet.position.set(postX + side * netDepth * 0.5, pitchTopY + 1.25, mz + zSide * 3.66);
      sideNet.userData.noMerge = true;
      gMaracana.add(sideNet);
    }
  }

  // 4 Corner flags
  for (const cxOff of [-26, 26]) {
    for (const czOff of [-17, 17]) {
      addBox(gMaracana, 0.08, 1.5, 0.08, mx + cxOff, pitchTopY + 0.75, mz + czOff, goalPostMat);
      addBox(gMaracana, 0.48, 0.3, 0.04, mx + cxOff + (cxOff < 0 ? 0.24 : -0.24), pitchTopY + 1.35, mz + czOff, flagRedMat);
    }
  }

  // 2 Team dugouts along the North sideline
  for (const dxOff of [-8.5, 8.5]) {
    addBox(gMaracana, 7.2, 2.1, 2.0, mx + dxOff, pitchTopY + 1.05, mz - 19.6, dugoutGlassMat);
    addBox(gMaracana, 7.5, 0.22, 2.4, mx + dxOff, pitchTopY + 2.15, mz - 19.6, concreteTrimMat);
    addBox(gMaracana, 6.8, 0.45, 0.8, mx + dxOff, pitchTopY + 0.5, mz - 19.8, seatBlueMat);
  }

  // 4 Floodlight pylons rising around the Maracanã bowl
  const pylonOffsets = [
    [-56, -40],
    [56, -40],
    [-56, 40],
    [56, 40],
  ];
  for (const [ox, oz] of pylonOffsets) {
    addBox(gMaracana, 1.8, 30, 1.8, mx + ox, mBaseY + 15, mz + oz, concreteTrimMat, true);
    addBox(gMaracana, 7.2, 2.8, 1.4, mx + ox, mBaseY + 30.2, mz + oz, floodGlowMat, false, false, Math.atan2(-ox, -oz));
  }

  // Sloped paved avenue ramp connecting Av. Presidente Gambiarra (-132.4) up to Maracanã esplanade (-145.8)
  const rampZ0 = -132.4;
  const rampZ1 = -145.8;
  const rampY0 = 0.18;
  const rampY1 = mBaseY + 0.025;
  const rampRun = rampZ0 - rampZ1;
  const rampRise = rampY1 - rampY0;
  const rampLen = Math.hypot(rampRun, rampRise);
  const rampPitch = Math.atan2(rampRise, rampRun);
  const rampMidZ = (rampZ0 + rampZ1) * 0.5;
  const rampMidTopY = (rampY0 + rampY1) * 0.5;

  const rampSlab = new THREE.Mesh(new THREE.BoxGeometry(16, 0.42, rampLen), asphaltMat);
  rampSlab.position.set(mx, rampMidTopY - 0.21, rampMidZ);
  rampSlab.rotation.x = rampPitch;
  rampSlab.receiveShadow = true;
  gMaracana.add(rampSlab);

  // Short transition apron from Av. Presidente Gambiarra asphalt (0.0) onto ramp start (0.18)
  const apronSlab = new THREE.Mesh(new THREE.BoxGeometry(16, 0.24, Math.hypot(1.6, 0.16)), asphaltMat);
  apronSlab.position.set(mx, 0.1 - 0.12, -132.2);
  apronSlab.rotation.x = Math.atan2(0.16, 1.6);
  apronSlab.receiveShadow = true;
  gMaracana.add(apronSlab);

  // Concrete side curbs & subtle dashed yellow centerline along the south approach avenue
  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, rampLen), concreteTrimMat);
    curb.position.set(mx + side * 8.3, rampMidTopY + 0.04, rampMidZ);
    curb.rotation.x = rampPitch;
    curb.receiveShadow = true;
    gMaracana.add(curb);
  }
  for (let i = 0; i < 3; i++) {
    const t = (i + 0.5) / 3;
    const dz = rampZ0 + (rampZ1 - rampZ0) * t;
    const dy = rampY0 + (rampY1 - rampY0) * t;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 2.2), seatYellowMat);
    dash.position.set(mx, dy + 0.025, dz);
    dash.rotation.x = rampPitch;
    gMaracana.add(dash);
  }

  // Esplanade marker ring for story objective spot (-128, -158), seated flush on esplanade
  const storyPad = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.2, 24), seatYellowMat);
  storyPad.rotation.x = -Math.PI / 2;
  storyPad.position.set(mx, mBaseY + 0.035, mz + 48);
  gMaracana.add(storyPad);

  group.add(gMaracana);
  mergeStaticMeshesByMaterial(gMaracana, lib, occluders);
  chunks.registerTarget(mx, mz, gMaracana);
  // 8 segmented perimeter colliders leaving 4 wide walkable entry tunnels (N, S, E, W ~14m openings!)
  colliders.push(
    // North segments (gap at mx - 7 .. mx + 7)
    { id: 'maracana-nw', minX: mx - 48, maxX: mx - 7, minZ: mz - 38, maxZ: mz - 25, kind: 'building', color: '#bfb9ae' },
    { id: 'maracana-ne', minX: mx + 7, maxX: mx + 48, minZ: mz - 38, maxZ: mz - 25, kind: 'building', color: '#bfb9ae' },
    // South segments (gap at mx - 7 .. mx + 7)
    { id: 'maracana-sw', minX: mx - 48, maxX: mx - 7, minZ: mz + 25, maxZ: mz + 38, kind: 'building', color: '#bfb9ae' },
    { id: 'maracana-se', minX: mx + 7, maxX: mx + 48, minZ: mz + 25, maxZ: mz + 38, kind: 'building', color: '#bfb9ae' },
    // West segments (gap at mz - 7 .. mz + 7)
    { id: 'maracana-wn', minX: mx - 54, maxX: mx - 40, minZ: mz - 30, maxZ: mz - 7, kind: 'building', color: '#bfb9ae' },
    { id: 'maracana-ws', minX: mx - 54, maxX: mx - 40, minZ: mz + 7, maxZ: mz + 30, kind: 'building', color: '#bfb9ae' },
    // East segments (gap at mz - 7 .. mz + 7)
    { id: 'maracana-en', minX: mx + 40, maxX: mx + 54, minZ: mz - 30, maxZ: mz - 7, kind: 'building', color: '#bfb9ae' },
    { id: 'maracana-es', minX: mx + 40, maxX: mx + 54, minZ: mz + 7, maxZ: mz + 30, kind: 'building', color: '#bfb9ae' },
  );

  // ---------------------------------------------------------------------------
  // 3. Maciço da Tijuca Lush Forest Ridge (-206, -195)
  // ---------------------------------------------------------------------------
  const gTijuca = new THREE.Group();
  gTijuca.name = 'chunk-macico-tijuca';
  const tx = RIO_HALF_ISLAND_POIS.tijuca.x;
  const tz = RIO_HALF_ISLAND_POIS.tijuca.z;

  // Positioned cleanly west/north/east of Maracanã's esplanade so no mound clips the stadium bowl
  const ridgeSpecs = [
    { x: tx - 48, z: tz - 4, r: 42, h: 32 },
    { x: tx - 44, z: tz + 24, r: 32, h: 24 },
    { x: tx - 32, z: tz - 62, r: 34, h: 27 },
    { x: -8, z: -248, r: 42, h: 30 },
  ];
  for (const rs of ridgeSpecs) {
    const mound = new THREE.Mesh(new THREE.ConeGeometry(rs.r, rs.h, 14), foliageDarkMat);
    mound.position.set(rs.x, rs.h * 0.45 - 2, rs.z);
    mound.receiveShadow = true;
    gTijuca.add(mound);
    const rockOutcrop = new THREE.Mesh(new THREE.DodecahedronGeometry(rs.r * 0.34, 0), graniteDarkMat);
    rockOutcrop.position.set(rs.x + 8, rs.h * 0.56, rs.z + 5);
    rockOutcrop.scale.set(1.2, 0.72, 1.0);
    gTijuca.add(rockOutcrop);
  }

  // Scatter instanced Atlantic Forest canopies across Tijuca ridge & Cristo slopes
  const treeCount = 80;
  const crownGeo = new THREE.IcosahedronGeometry(3.8, 0);
  const treeTrunkGeo = new THREE.CylinderGeometry(0.45, 0.6, 5.2, 6);
  const crownInst = new THREE.InstancedMesh(crownGeo, foliageMidMat, treeCount);
  const trunkInst = new THREE.InstancedMesh(treeTrunkGeo, trunkMat, treeCount);
  const dummy = new THREE.Object3D();
  let placedTrees = 0;
  let treeAttempts = 0;
  while (placedTrees < treeCount && treeAttempts < 1000) {
    treeAttempts++;
    const isTijuca = placedTrees < 48;
    const bx = isTijuca ? tx - 38 + (rand() - 0.5) * 110 : cx + (rand() - 0.5) * 105;
    const bz = isTijuca ? tz - 12 + (rand() - 0.5) * 105 : cz + 14 + (rand() - 0.25) * 70;
    if (bz > -138) continue;
    if (isInsideLandmarkClearZone(bx, bz, 4.5)) continue;
    const by = groundHeightAt(bx, bz);
    if (by < 1.2) continue;
    const s = 0.8 + rand() * 0.9;
    dummy.position.set(bx, by + 2.4 * s, bz);
    dummy.scale.set(s, s, s);
    dummy.rotation.y = rand() * Math.PI * 2;
    dummy.updateMatrix();
    trunkInst.setMatrixAt(placedTrees, dummy.matrix);
    dummy.position.set(bx, by + 5.8 * s, bz);
    dummy.scale.set(s * 1.15, s * 0.95, s * 1.15);
    dummy.updateMatrix();
    crownInst.setMatrixAt(placedTrees, dummy.matrix);
    placedTrees++;
  }
  crownInst.count = placedTrees;
  trunkInst.count = placedTrees;
  crownInst.instanceMatrix.needsUpdate = true;
  trunkInst.instanceMatrix.needsUpdate = true;
  gTijuca.add(trunkInst, crownInst);
  group.add(gTijuca);
  chunks.registerTarget(tx, tz, gTijuca);

  // ---------------------------------------------------------------------------
  // 4. Curved Copacabana do Sul -> Ipanemão -> Lebrão Peninsula & Islets
  // ---------------------------------------------------------------------------
  const gPeninsula = new THREE.Group();
  gPeninsula.name = 'chunk-ipanemao-lebrao';

  // Promenade causeway cleanly east of x=0 (so x=0,z=36 stays open ocean for Terrain.test.ts!)
  addBox(gPeninsula, 16, 0.9, 48, 24, 0.0, 32, promenadeMat, false, true);
  addBox(gPeninsula, 10, 0.35, 48, 24, 0.38, 32, asphaltMat, false, true);

  // Sculpted sandy crescent bay: Praia de Ipanemão (16, 74)
  const ipanemaBase = new THREE.Mesh(new THREE.CylinderGeometry(36, 40, 1.35, 24), sandMat);
  ipanemaBase.scale.set(1.38, 1, 0.92);
  ipanemaBase.position.set(10, -0.35, 68);
  ipanemaBase.receiveShadow = true;
  gPeninsula.add(ipanemaBase);

  const ipanemaProm = new THREE.Mesh(new THREE.CylinderGeometry(28, 30, 0.55, 22), promenadeMat);
  ipanemaProm.scale.set(1.25, 1, 0.72);
  ipanemaProm.position.set(10, 0.16, 60);
  ipanemaProm.receiveShadow = true;
  gPeninsula.add(ipanemaProm);

  // Sculpted coastal avenue ribbon connecting Ipanemão -> Lebrão
  addBox(gPeninsula, 12, 0.35, 58, -6, 0.28, 94, asphaltMat, false, true, 0.24);
  addBox(gPeninsula, 20, 0.95, 58, -6, -0.1, 94, sandMat, false, true, 0.24);

  // Rocky headland Arpoador overlooking the curved bay
  const arpoadorRock = new THREE.Mesh(new THREE.DodecahedronGeometry(12, 1), graniteMat);
  arpoadorRock.scale.set(1.5, 0.55, 0.95);
  arpoadorRock.position.set(52, 2.2, 66);
  arpoadorRock.castShadow = true;
  arpoadorRock.receiveShadow = true;
  gPeninsula.add(arpoadorRock);

  // Ponta do Lebrão peninsula (-18, 122) + Cobertura Lebrão beachfront tower (-14, 96)
  const lebraoBase = new THREE.Mesh(new THREE.CylinderGeometry(34, 38, 1.5, 24), sandMat);
  lebraoBase.scale.set(1.18, 1, 0.96);
  lebraoBase.position.set(-18, -0.32, 114);
  lebraoBase.receiveShadow = true;
  gPeninsula.add(lebraoBase);

  const lebraoProm = new THREE.Mesh(new THREE.CylinderGeometry(24, 25, 0.65, 22), promenadeMat);
  lebraoProm.position.set(-18, 0.22, 108);
  lebraoProm.receiveShadow = true;
  gPeninsula.add(lebraoProm);

  // Twin Morro Dois Irmãos-inspired granite peaks west of Lebrão
  const rockA = new THREE.Mesh(new THREE.ConeGeometry(16, 26, 10), graniteDarkMat);
  rockA.position.set(-54, 11.5, 116);
  gPeninsula.add(rockA);
  const rockB = new THREE.Mesh(new THREE.ConeGeometry(14, 21, 10), graniteMat);
  rockB.position.set(-68, 9.2, 106);
  gPeninsula.add(rockB);

  // Luxury beachfront tower: Cobertura Lebrão (-14, 96)
  addBox(gPeninsula, 14, 22, 10, -14, 11.2, 89, concreteTrimMat, true, true);
  addBox(gPeninsula, 14.4, 16, 0.6, -14, 12.2, 94.1, glassBlueMat);
  addBox(gPeninsula, 15.2, 0.9, 11.2, -14, 22.6, 89, roofWhiteMat);
  addBox(gPeninsula, 8.5, 1.8, 3.2, -14, 0.9, 95.8, woodDeckMat);
  colliders.push({
    id: 'cobertura-lebrao-tower',
    minX: -21.2,
    maxX: -6.8,
    minZ: 83.8,
    maxZ: 94.4,
    kind: 'building',
    color: '#ded9cf',
  });

  // Beachfront residential mid-rises along Ipanemão crescent
  const ipanemaBuildings = [
    { x: -24, z: 58, w: 12, h: 14, d: 9 },
    { x: -6, z: 56, w: 11, h: 18, d: 9 },
    { x: 10, z: 52, w: 10, h: 12, d: 8 },
    { x: 34, z: 56, w: 12, h: 15, d: 9 },
  ];
  for (const b of ipanemaBuildings) {
    addBox(gPeninsula, b.w, b.h, b.d, b.x, b.h * 0.5 + 0.1, b.z, concreteMat, true, true);
    addBox(gPeninsula, b.w * 0.96, b.h * 0.65, 0.5, b.x, b.h * 0.55, b.z + b.d * 0.5 + 0.15, glassBlueMat);
    colliders.push({
      id: `ipanema-bldg-${b.x}`,
      minX: b.x - b.w * 0.5,
      maxX: b.x + b.w * 0.5,
      minZ: b.z - b.d * 0.5,
      maxZ: b.z + b.d * 0.5,
      kind: 'building',
      color: '#bfb9ae',
    });
  }

  // Beach kiosks & palm clusters along Ipanemão and Lebrão bays
  const palmSpots: [number, number][] = [
    [22, 68], [32, 64], [0, 74], [-10, 78], [-22, 92], [-4, 108], [-12, 122], [-28, 120],
  ];
  for (const [px, pz] of palmSpots) {
    addBox(gPeninsula, 0.45, 7.6, 0.45, px, 4.0, pz, trunkMat, true);
    const frond = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.2, 6), foliageMidMat);
    frond.position.set(px, 8.2, pz);
    gPeninsula.add(frond);
  }
  addBox(gPeninsula, 4.4, 2.6, 3.2, 18, 1.5, 73, woodDeckMat, true);
  addBox(gPeninsula, 5.2, 0.35, 4.0, 18, 2.9, 73, roofWhiteMat);
  addBox(gPeninsula, 4.4, 2.6, 3.2, -16, 1.5, 118, woodDeckMat, true);
  addBox(gPeninsula, 5.2, 0.35, 4.0, -16, 2.9, 118, roofWhiteMat);

  // 4 Offshore archipelago islets in Baía de Guanabarata / South Coast matching reference map
  const islets = [
    { x: 112, z: 98, r: 16, h: 12 },
    { x: 168, z: 118, r: 21, h: 15 },
    { x: 245, z: 74, r: 19, h: 13 },
    { x: 298, z: -178, r: 22, h: 16 },
  ];
  for (const isl of islets) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(isl.r * 0.85, isl.r * 1.15, 2.5, 12), graniteDarkMat);
    base.position.set(isl.x, WATER_LEVEL + 0.7, isl.z);
    gPeninsula.add(base);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(isl.r * 0.8, isl.h, 10), foliageDarkMat);
    cap.position.set(isl.x, WATER_LEVEL + isl.h * 0.5 + 1.0, isl.z);
    gPeninsula.add(cap);
  }

  group.add(gPeninsula);
  mergeStaticMeshesByMaterial(gPeninsula, lib, occluders);
  chunks.registerTarget(8, 84, gPeninsula);

  // ---------------------------------------------------------------------------
  // 5. Glowing 3D Interactive Markers: Shops, Properties & Story NPCs
  // ---------------------------------------------------------------------------
  const shopRingMat = lib.trackMat(
    new THREE.MeshBasicMaterial({
      color: '#38d9a9',
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  const shopRings: THREE.Mesh[] = [];
  for (const s of WORLD_SHOPS) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.55, 24), shopRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(s.x, groundHeightAt(s.x, s.z) + 0.14, s.z);
    group.add(ring);
    shopRings.push(ring);
  }

  const propertyRings: { id: string; mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  for (const p of WORLD_PROPERTIES) {
    const mat = lib.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#f5b841',
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.9, 26), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p.x, groundHeightAt(p.x, p.z) + 0.16, p.z);
    group.add(ring);
    propertyRings.push({ id: p.id, mesh: ring, mat });
  }

  // Story NPCs: Dra. Bia Startup (Coworking do Pix) & Seu Valdir das Docas (Porto Velho)
  // Positioned >= 6m away from door rings so they never block interior entry.
  const biaRoot = new THREE.Group();
  biaRoot.name = 'story-npc-bia';
  biaRoot.position.set(STORY_CHARACTERS.bia.x, groundHeightAt(STORY_CHARACTERS.bia.x, STORY_CHARACTERS.bia.z), STORY_CHARACTERS.bia.z);
  biaRoot.rotation.y = Math.PI * 0.8;
  const biaFallback = buildStoryNpcMesh('story-npc-bia-fallback', STORY_CHARACTERS.bia.shirtColor, '#1f2937', '#c8926e', lib);
  biaRoot.add(biaFallback);
  const biaShadow = lib.createContactShadow(0.46, 0.72);
  biaShadow.position.y = 0.03;
  biaRoot.add(biaShadow);
  group.add(biaRoot);

  const valdirRoot = new THREE.Group();
  valdirRoot.name = 'story-npc-valdir';
  valdirRoot.position.set(STORY_CHARACTERS.valdir.x, groundHeightAt(STORY_CHARACTERS.valdir.x, STORY_CHARACTERS.valdir.z), STORY_CHARACTERS.valdir.z);
  valdirRoot.rotation.y = Math.PI * 0.15;
  const valdirFallback = buildStoryNpcMesh('story-npc-valdir-fallback', STORY_CHARACTERS.valdir.shirtColor, '#2e3844', '#b37a58', lib);
  valdirRoot.add(valdirFallback);
  const valdirShadow = lib.createContactShadow(0.46, 0.72);
  valdirShadow.position.y = 0.03;
  valdirRoot.add(valdirShadow);
  group.add(valdirRoot);

  let biaGlb: GlbCharacterController | null = null;
  let valdirGlb: GlbCharacterController | null = null;
  if (modelLib) {
    const biaAssign = assignNamedModel('story-bia');
    if (biaAssign) {
      modelLib.requestInstance(
        biaAssign,
        (ctrl) => {
          biaGlb = ctrl;
          biaRoot.add(ctrl.root);
          biaFallback.visible = false;
        },
        true,
      );
    }
    const valdirAssign = assignNamedModel('story-valdir');
    if (valdirAssign) {
      modelLib.requestInstance(
        valdirAssign,
        (ctrl) => {
          valdirGlb = ctrl;
          valdirRoot.add(ctrl.root);
          valdirFallback.visible = false;
        },
        true,
      );
    }
  }

  // Pulsing gold Story beacon (moves between Dra. Bia, Maracanã spreadsheet, Seu Valdir & Cristo mirante)
  const storyBeaconMat = lib.trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ffd43b',
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  const storyBeacon = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.55, 28), storyBeaconMat);
  storyBeacon.rotation.x = -Math.PI / 2;
  storyBeacon.visible = false;
  group.add(storyBeacon);

  const storyPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.45, 7.5, 10, 1, true),
    lib.trackMat(
      new THREE.MeshBasicMaterial({ color: '#ffd43b', transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }),
    ),
  );
  storyPillar.visible = false;
  group.add(storyPillar);

  let prevElapsed = 0;

  return {
    group,
    update: (elapsed, ownedPropertyIds, storyMarker, playerX = 0, playerZ = 0) => {
      const dt = Math.min(0.12, Math.max(0, elapsed - prevElapsed));
      prevElapsed = elapsed;

      // Gently blink Cristo aviation light
      cristoBeacon.visible = Math.sin(elapsed * 2.2) > -0.25;

      const pulse = 0.92 + Math.sin(elapsed * 4.2) * 0.1;
      for (let i = 0; i < shopRings.length; i++) {
        shopRings[i].scale.setScalar(pulse);
      }

      for (let i = 0; i < propertyRings.length; i++) {
        const pr = propertyRings[i];
        const owned = ownedPropertyIds.includes(pr.id);
        pr.mat.color.set(owned ? '#2ecc71' : '#f5b841');
        pr.mesh.scale.setScalar(0.94 + Math.sin(elapsed * 3.6 + i) * 0.08);
      }

      if (storyMarker) {
        const sy = groundHeightAt(storyMarker.x, storyMarker.z);
        storyBeacon.visible = true;
        storyBeacon.position.set(storyMarker.x, sy + 0.22, storyMarker.z);
        storyBeacon.scale.setScalar(0.9 + Math.sin(elapsed * 5.0) * 0.16);
        storyPillar.visible = true;
        storyPillar.position.set(storyMarker.x, sy + 3.8, storyMarker.z);
      } else {
        storyBeacon.visible = false;
        storyPillar.visible = false;
      }

      const biaBaseY = groundHeightAt(STORY_CHARACTERS.bia.x, STORY_CHARACTERS.bia.z);
      if (biaGlb) {
        biaRoot.position.y = biaBaseY;
        const dBia = Math.hypot(playerX - STORY_CHARACTERS.bia.x, playerZ - STORY_CHARACTERS.bia.z);
        if (dBia < 110) {
          biaGlb.setState(dBia < 6.5 ? 'wave' : 'idle', 0, dBia < 6.5 ? 'happy' : 'neutral');
          if (dBia < 8) {
            biaRoot.rotation.y = Math.atan2(playerX - STORY_CHARACTERS.bia.x, playerZ - STORY_CHARACTERS.bia.z);
          }
          biaGlb.update(dt, elapsed);
        }
      } else {
        biaRoot.position.y = biaBaseY + Math.sin(elapsed * 2.1) * 0.02;
      }

      const valBaseY = groundHeightAt(STORY_CHARACTERS.valdir.x, STORY_CHARACTERS.valdir.z);
      if (valdirGlb) {
        valdirRoot.position.y = valBaseY;
        const dVal = Math.hypot(playerX - STORY_CHARACTERS.valdir.x, playerZ - STORY_CHARACTERS.valdir.z);
        if (dVal < 110) {
          valdirGlb.setState(dVal < 6.5 ? 'wave' : 'idle', 0, dVal < 6.5 ? 'happy' : 'neutral');
          if (dVal < 8) {
            valdirRoot.rotation.y = Math.atan2(playerX - STORY_CHARACTERS.valdir.x, playerZ - STORY_CHARACTERS.valdir.z);
          }
          valdirGlb.update(dt, elapsed);
        }
      } else {
        valdirRoot.position.y = valBaseY + Math.sin(elapsed * 1.9 + 1) * 0.02;
      }
    },
  };
}
