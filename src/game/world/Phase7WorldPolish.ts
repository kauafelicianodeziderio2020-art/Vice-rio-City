import * as THREE from 'three';
import type { ChunkManager } from '../chunks/ChunkManager';
import { mulberry32 } from '../core/random';
import type { AabbCollider } from '../core/types';
import type { MaterialLibrary } from '../rendering/MaterialLibrary';
import { mergeStaticMeshesByMaterial } from '../rendering/MeshMerge';
import { isInsideLandmarkClearZone } from './RioGeography';
import { CURB_HEIGHT, groundHeightAt } from './Terrain';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function createSignMaterial(
  lib: MaterialLibrary,
  key: string,
  title: string,
  subtitle: string,
  bg: string,
  fg: string,
  accent: string,
  width = 1024,
  height = 204,
): THREE.MeshStandardMaterial {
  if (typeof document === 'undefined') {
    return lib.standard(bg, 0.55, 0.08, key);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, width - 28, height - 28);

    const maxTextW = width - 112;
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
    ctx.fillStyle = fg;
    fitFont(title, Math.round(height * 0.34), 26);
    ctx.fillText(title, width / 2, subtitle ? height * 0.41 : height * 0.5, maxTextW);
    if (subtitle) {
      ctx.fillStyle = accent;
      fitFont(subtitle, Math.round(height * 0.175), 18);
      ctx.fillText(subtitle, width / 2, height * 0.73, maxTextW);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  lib.trackTexture(tex);
  return lib.registerNightEmissive(
    lib.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissive: new THREE.Color(fg),
        emissiveMap: tex,
        emissiveIntensity: 0.14,
        roughness: 0.48,
        metalness: 0.08,
      }),
    ),
    0.12,
    0.95,
  );
}

export const HIGHWAY_GANTRIES = [
  { x: 162, z: -4, span: 15.5, rotY: Math.PI / 2, title: 'SÃO CARIOCA ↗', sub: 'PONTE DO BOLETO LONGO · LAPA · AEROPORTO', bg: '#0f5c3e' },
  { x: -162, z: -4, span: 15.5, rotY: Math.PI / 2, title: '← BARRA DA ESPERANÇA', sub: 'LAGOA · FORTE DO BOLETO · JACARÉ', bg: '#0f5c3e' },
  // Positioned cleanly on Rodovia da Serra north of Maracanã (clear of South Gate & M2 pad)
  { x: -128, z: -302, span: 14.0, rotY: 0, title: 'SERRA DO BOLETO ↑', sub: 'TÚNEL DA SERRA · VILA DO SAPO', bg: '#154d8a' },
  { x: 780, z: -4, span: 15.5, rotY: Math.PI / 2, title: 'AEROPORTO INT. ✈', sub: 'LAPA · VILA DO POVO · ILHA DO SOL', bg: '#0f5c3e' },
  { x: 420, z: -178, span: 14.0, rotY: 0, title: 'PORTO VELHO · GAMBOA ↑', sub: 'CERVEJARIA CARIOCA · USINA NORTE', bg: '#154d8a' },
  { x: 1360, z: 248, span: 13.5, rotY: 0, title: 'ILHA DO SOL ↓', sub: 'FAROL · ENSEADA SECRETA', bg: '#154d8a' },
] as const;

/**
 * Phase 7 world polish:
 *  - Overhead directional highway gantries with readable signage
 *  - Serra do Boleto mountain tunnel portal & illuminated barrel vault
 *  - Viaduct / bridge concrete guardrails (Serra viaduct & Ilha do Sol bridge)
 *  - Three handcrafted scenic destinations anchored to real terrain height:
 *      1. Mirante da Reserva da Floresta (-232, -308)
 *      2. Forte do Boleto (-736, 112)
 *      3. Pátio da Cervejaria Carioca 1928 (1012, -236)
 *  - Instanced urban detailing: extra awnings/parasols, bollards, utility cabinets,
 *    blue street-side water-tower drums, and varied-tint tropical canopy trees.
 */
export function buildPhase7WorldPolish(
  lib: MaterialLibrary,
  chunks: ChunkManager,
  colliders: AabbCollider[],
  occluders: THREE.Object3D[],
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'phase7-world-polish';

  const steelMat = lib.standard('#4b545e', 0.42, 0.65);
  const concreteMat = lib.standard('#b8b2a7', 0.88, 0.04);
  const concreteDarkMat = lib.standard('#5e6166', 0.92, 0.04);
  const brickMat = lib.standard('#8d4430', 0.88, 0.04);
  const copperMat = lib.standard('#b86f3e', 0.34, 0.72);
  const woodMat = lib.standard('#7d5434', 0.88, 0.02);
  const stoneMat = lib.standard('#7c7568', 0.94, 0.02);
  const roofTerracotta = lib.standard('#a84d32', 0.86, 0.04);
  const blueTankMat = lib.standard('#1e74b8', 0.46, 0.12);
  const warmStripMat = lib.registerNightEmissive(
    lib.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fff4d4',
        emissive: '#ffcf70',
        emissiveIntensity: 0.7,
        roughness: 0.25,
      }),
    ),
    0.55,
    2.4,
  );
  const curbYellowMat = lib.standard('#e8b225', 0.72, 0.05);

  const addMesh = (
    parent: THREE.Group,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    castShadow = false,
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rotY !== 0) m.rotation.y = rotY;
    m.castShadow = castShadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // -------------------------------------------------------------------------
  // 1. Directional Highway Overhead Gantries
  // -------------------------------------------------------------------------
  const gantries = HIGHWAY_GANTRIES;

  const gGantries = new THREE.Group();
  gGantries.name = 'phase7-highway-gantries';
  for (let i = 0; i < gantries.length; i += 1) {
    const gt = gantries[i];
    const gy = Math.max(0.0, groundHeightAt(gt.x, gt.z));
    const unit = new THREE.Group();
    unit.position.set(gt.x, gy, gt.z);
    unit.rotation.y = gt.rotY;
    const half = gt.span * 0.5;
    // Deeply grounded support poles extending clearly above sign top (y=8.4)
    addMesh(unit, lib.cylinder(0.24, 0.3, 9.9, 8), steelMat, -half, 3.45, 0, 0, true);
    addMesh(unit, lib.cylinder(0.24, 0.3, 9.9, 8), steelMat, half, 3.45, 0, 0, true);
    // Horizontal crossbeam mounted cleanly ABOVE the sign so it never slices through text from either side
    addMesh(unit, lib.box(gt.span + 0.8, 0.44, 0.44), steelMat, 0, 8.15, 0, 0, true);
    const signW = Math.min(10.8, gt.span - 2.6);
    // Twin vertical hanger brackets connecting top beam down to the sign frame
    addMesh(unit, lib.box(0.2, 0.65, 0.24), steelMat, -signW * 0.32, 7.72, 0, 0, false);
    addMesh(unit, lib.box(0.2, 0.65, 0.24), steelMat, signW * 0.32, 7.72, 0, 0, false);
    const signMat = createSignMaterial(lib, `gantry_${i}`, gt.title, gt.sub, gt.bg, '#ffffff', '#f5d469');
    const board = new THREE.Mesh(lib.box(signW, 2.2, 0.22), [
      steelMat, steelMat, steelMat, steelMat, signMat, signMat,
    ]);
    board.position.set(0, 6.55, 0);
    board.castShadow = true;
    board.userData.noMerge = true;
    unit.add(board);
    gGantries.add(unit);
  }
  root.add(gGantries);

  // -------------------------------------------------------------------------
  // 2. Serra do Boleto Mountain Tunnel (x = -128, z = -346..-390)
  // -------------------------------------------------------------------------
  const gTunnel = new THREE.Group();
  gTunnel.name = 'phase7-serra-tunnel';
  const tx = -128;
  const tzCenter = -368;
  const tLen = 44;
  const tBaseY = Math.max(groundHeightAt(tx, -346), groundHeightAt(tx, -390), 8.0);
  // Wide twin-lane clearance (inner width 13.6m, ceiling height 7.4m)
  addMesh(gTunnel, lib.box(2.4, 8.2, tLen), concreteDarkMat, tx - 8.0, tBaseY + 3.4, tzCenter, 0, true);
  addMesh(gTunnel, lib.box(2.4, 8.2, tLen), concreteDarkMat, tx + 8.0, tBaseY + 3.4, tzCenter, 0, true);
  addMesh(gTunnel, lib.box(18.6, 2.8, tLen), concreteMat, tx, tBaseY + 8.2, tzCenter, 0, true);
  // Rocky vegetated mountain cap spanning over the tunnel barrel
  const capGeo = lib.trackGeo(new THREE.CylinderGeometry(16, 24, 14, 12));
  const cap = addMesh(gTunnel, capGeo, stoneMat, tx, tBaseY + 13.5, tzCenter, 0.3, false);
  cap.scale.set(1.25, 0.72, 1.35);
  // Portal lintels & signage on south and north mouths
  const tunnelSign = createSignMaterial(lib, 'tunnel_serra', 'TÚNEL DA SERRA', '440m · ACENDA OS FARÓIS', '#1c2b3a', '#fff6dc', '#f5c332');
  for (const dir of [1, -1]) {
    const pz = tzCenter + dir * (tLen * 0.5 + 0.4);
    addMesh(gTunnel, lib.box(20.4, 2.4, 1.2), concreteMat, tx, tBaseY + 9.1, pz, 0, true);
    const s = new THREE.Mesh(lib.plane(9.4, 1.55), tunnelSign);
    s.position.set(tx, tBaseY + 9.15, pz + dir * 0.65);
    if (dir === -1) s.rotation.y = Math.PI;
    s.userData.noMerge = true;
    gTunnel.add(s);
    // Yellow portal safety curb bollards
    addMesh(gTunnel, lib.box(0.55, 1.2, 1.4), curbYellowMat, tx - 6.7, tBaseY + 0.5, pz);
    addMesh(gTunnel, lib.box(0.55, 1.2, 1.4), curbYellowMat, tx + 6.7, tBaseY + 0.5, pz);
  }
  // Warm interior ceiling strip lamps
  for (let lz = -16; lz <= 16; lz += 8) {
    addMesh(gTunnel, lib.box(1.1, 0.16, 3.6), warmStripMat, tx, tBaseY + 6.72, tzCenter + lz);
  }
  colliders.push(
    { id: 'serra-tunnel-w', minX: tx - 9.2, maxX: tx - 6.8, minZ: tzCenter - tLen * 0.5, maxZ: tzCenter + tLen * 0.5, kind: 'barrier' },
    { id: 'serra-tunnel-e', minX: tx + 6.8, maxX: tx + 9.2, minZ: tzCenter - tLen * 0.5, maxZ: tzCenter + tLen * 0.5, kind: 'barrier' },
  );
  mergeStaticMeshesByMaterial(gTunnel, lib, occluders);
  chunks.registerTarget(tx, tzCenter, gTunnel);
  root.add(gTunnel);

  // -------------------------------------------------------------------------
  // 3. Viaduct & Bridge Concrete Guardrails (InstancedMesh)
  // -------------------------------------------------------------------------
  const railMatrices: THREE.Matrix4[] = [];
  // Serra do Boleto viaduct (x: -120..362, z = -510, width 12)
  for (let x = -114; x <= 356; x += 12) {
    const y = groundHeightAt(x, -510);
    for (const side of [-6.3, 6.3]) {
      _dummy.position.set(x, y + 0.52, -510 + side);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(11.6, 0.95, 0.42);
      _dummy.updateMatrix();
      railMatrices.push(_dummy.matrix.clone());
    }
  }
  // Ilha do Sol coastal bridge (x = 1360, z: 232..548, width 11)
  for (let z = 238; z <= 544; z += 12) {
    const y = groundHeightAt(1360, z);
    for (const side of [-5.8, 5.8]) {
      _dummy.position.set(1360 + side, y + 0.52, z);
      _dummy.rotation.set(0, Math.PI / 2, 0);
      _dummy.scale.set(11.6, 0.95, 0.42);
      _dummy.updateMatrix();
      railMatrices.push(_dummy.matrix.clone());
    }
  }
  if (railMatrices.length > 0) {
    const railInst = new THREE.InstancedMesh(lib.box(1, 1, 1), concreteMat, railMatrices.length);
    for (let i = 0; i < railMatrices.length; i += 1) railInst.setMatrixAt(i, railMatrices[i]);
    railInst.instanceMatrix.needsUpdate = true;
    railInst.receiveShadow = true;
    root.add(railInst);
  }

  // -------------------------------------------------------------------------
  // 4. Three New Handcrafted Scenic Destinations
  // -------------------------------------------------------------------------
  // 4A. Mirante da Reserva da Floresta (-232, -308)
  const gReserva = new THREE.Group();
  gReserva.name = 'phase7-reserva-floresta';
  const rx = -232;
  const rz = -308;
  const ry = Math.max(2.0, groundHeightAt(rx, rz));
  addMesh(gReserva, lib.box(14, 1.2, 12), woodMat, rx, ry - 0.1, rz, 0, true);
  // Timber posts supporting deck on uneven ridge
  for (const [px, pz] of [[-6.2, -5.2], [6.2, -5.2], [-6.2, 5.2], [6.2, 5.2]]) {
    addMesh(gReserva, lib.cylinder(0.28, 0.34, 6.0, 6), woodMat, rx + px, ry - 3.2, rz + pz);
  }
  addMesh(gReserva, lib.box(14, 0.95, 0.22), woodMat, rx, ry + 0.95, rz - 5.8);
  addMesh(gReserva, lib.box(0.22, 0.95, 11.6), woodMat, rx - 6.8, ry + 0.95, rz);
  addMesh(gReserva, lib.box(0.22, 0.95, 11.6), woodMat, rx + 6.8, ry + 0.95, rz);
  // Trailhead pergola & glowing lantern
  addMesh(gReserva, lib.cylinder(0.16, 0.18, 3.6, 6), woodMat, rx - 4.2, ry + 2.2, rz - 3.6);
  addMesh(gReserva, lib.cylinder(0.16, 0.18, 3.6, 6), woodMat, rx + 4.2, ry + 2.2, rz - 3.6);
  addMesh(gReserva, lib.box(9.6, 0.28, 3.2), roofTerracotta, rx, ry + 4.1, rz - 3.6, 0, true);
  addMesh(gReserva, lib.sphere(0.32, 8, 8), warmStripMat, rx, ry + 3.65, rz - 3.6);
  const resSignMat = createSignMaterial(lib, 'reserva_sign', 'RESERVA DA FLORESTA', 'MIRANTE DA TIJUCA · PRESERVE', '#1f4d2e', '#fff7e6', '#f2c94c');
  const resSign = new THREE.Mesh(lib.plane(5.8, 1.3), resSignMat);
  resSign.position.set(rx, ry + 2.9, rz - 5.4);
  resSign.userData.noMerge = true;
  gReserva.add(resSign);
  mergeStaticMeshesByMaterial(gReserva, lib, occluders);
  chunks.registerTarget(rx, rz, gReserva);
  root.add(gReserva);

  // 4B. Forte do Boleto (-736, 112) — western coastal stone fort
  const gForte = new THREE.Group();
  gForte.name = 'phase7-forte-boleto';
  const fx = -736;
  const fz = 112;
  const fy = Math.max(0.2, groundHeightAt(fx, fz));
  addMesh(gForte, lib.box(24, 3.8, 22), stoneMat, fx, fy + 1.4, fz, 0, true);
  // Battlement ramparts
  for (const [bx, bz, bw, bd] of [
    [-11.2, 0, 1.4, 22], [11.2, 0, 1.4, 22], [0, -10.2, 22, 1.4], [-6.8, 10.2, 8.8, 1.4], [6.8, 10.2, 8.8, 1.4],
  ] as const) {
    addMesh(gForte, lib.box(bw, 1.4, bd), concreteMat, fx + bx, fy + 4.0, fz + bz, 0, true);
  }
  // Corner cylindrical watchtower & lantern
  addMesh(gForte, lib.cylinder(3.2, 3.6, 8.8, 12), stoneMat, fx - 9.4, fy + 7.2, fz + 8.6, 0, true);
  addMesh(gForte, lib.sphere(3.0, 10, 8), roofTerracotta, fx - 9.4, fy + 11.4, fz + 8.6);
  addMesh(gForte, lib.sphere(0.45, 8, 8), warmStripMat, fx - 9.4, fy + 10.0, fz + 11.4);
  // Colonial bronze cannons facing ocean
  for (const cx of [-4, 4]) {
    const barrel = addMesh(gForte, lib.cylinder(0.24, 0.34, 2.8, 8), concreteDarkMat, fx + cx, fy + 3.9, fz + 10.8);
    barrel.rotation.x = Math.PI / 2;
  }
  const forteSignMat = createSignMaterial(lib, 'forte_sign', 'FORTE DO BOLETO', 'SÉC. XVIII · PONTA OESTE', '#3b2e22', '#f7ecd6', '#e6b85c');
  const forteSign = new THREE.Mesh(lib.plane(6.2, 1.35), forteSignMat);
  forteSign.position.set(fx, fy + 2.4, fz + 11.2);
  forteSign.userData.noMerge = true;
  gForte.add(forteSign);
  colliders.push({ id: 'forte-boleto-base', minX: fx - 12, maxX: fx + 12, minZ: fz - 11, maxZ: fz + 11, kind: 'building', color: '#7c7568' });
  mergeStaticMeshesByMaterial(gForte, lib, occluders);
  chunks.registerTarget(fx, fz, gForte);
  root.add(gForte);

  // 4C. Pátio da Cervejaria Carioca 1928 (1012, -236) — heritage brick brewery
  const gBrew = new THREE.Group();
  gBrew.name = 'phase7-cervejaria-carioca';
  const bx = 1012;
  const bz = -236;
  const by = Math.max(0.3, groundHeightAt(bx, bz));
  addMesh(gBrew, lib.box(22, 9.4, 15), brickMat, bx, by + 4.5, bz, 0, true);
  addMesh(gBrew, lib.box(23, 0.8, 16), roofTerracotta, bx, by + 9.4, bz, 0, true);
  // Iconic tall brick chimney & glowing band
  addMesh(gBrew, lib.cylinder(1.1, 1.9, 21, 10), brickMat, bx - 7.8, by + 10.5, bz - 5.2, 0, true);
  addMesh(gBrew, lib.cylinder(1.22, 1.22, 0.5, 10), warmStripMat, bx - 7.8, by + 19.6, bz - 5.2);
  // Twin copper brewing silos
  for (const sx of [6.2, 10.4]) {
    addMesh(gBrew, lib.cylinder(1.9, 1.9, 11.2, 12), copperMat, bx + sx, by + 5.6, bz - 2.4, 0, true);
    addMesh(gBrew, lib.sphere(1.9, 10, 8), copperMat, bx + sx, by + 11.2, bz - 2.4);
  }
  const brewSignMat = createSignMaterial(lib, 'brew_sign', 'CERVEJARIA CARIOCA', 'DESDE 1928 · GAMBOA', '#3b1512', '#ffefd2', '#f2b84b');
  const brewSign = new THREE.Mesh(lib.plane(11.0, 2.2), brewSignMat);
  brewSign.position.set(bx - 1.5, by + 7.2, bz + 7.62);
  brewSign.userData.noMerge = true;
  gBrew.add(brewSign);
  colliders.push({ id: 'cervejaria-carioca', minX: bx - 11.2, maxX: bx + 12.6, minZ: bz - 7.8, maxZ: bz + 7.6, kind: 'building', color: '#8d4430' });
  mergeStaticMeshesByMaterial(gBrew, lib, occluders);
  chunks.registerTarget(bx, bz, gBrew);
  root.add(gBrew);

  // -------------------------------------------------------------------------
  // 5. Instanced Urban Micro-Detailing (Utility Cabinets, Awnings, Blue Tanks)
  // -------------------------------------------------------------------------
  const cabinetCoords: [number, number][] = [
    [-116, -10.8], [-44, -10.8], [38, -10.8], [108, -10.8], [-116, -51.2],
    [16, -51.2], [74, -51.2], [140, -51.2], [-72, -92.2], [44, -92.2],
    [412, -10.8], [486, -10.8], [552, -10.8], [448, -58.2], [520, -58.2],
  ];
  const cabInst = new THREE.InstancedMesh(lib.box(0.82, 1.35, 0.56), concreteDarkMat, cabinetCoords.length);
  for (let i = 0; i < cabinetCoords.length; i += 1) {
    const [cx, cz] = cabinetCoords[i];
    _dummy.position.set(cx, CURB_HEIGHT + 0.65, cz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    cabInst.setMatrixAt(i, _dummy.matrix);
  }
  cabInst.instanceMatrix.needsUpdate = true;
  cabInst.receiveShadow = true;
  root.add(cabInst);

  // Ground-mounted blue water-tank reserves on port/industrial/favela yards
  const tankCoords: [number, number][] = [
    [-148, -18], [-164, -22], [-152, -62], [-108, -108], [-92, -110],
    [684, -112], [696, -116], [968, -242], [1028, -246], [-142, -748],
  ];
  const tankInst = new THREE.InstancedMesh(lib.cylinder(0.82, 0.68, 1.15, 10), blueTankMat, tankCoords.length);
  for (let i = 0; i < tankCoords.length; i += 1) {
    const [kx, kz] = tankCoords[i];
    const ky = groundHeightAt(kx, kz);
    _dummy.position.set(kx, ky + 0.55, kz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    tankInst.setMatrixAt(i, _dummy.matrix);
  }
  tankInst.instanceMatrix.needsUpdate = true;
  tankInst.receiveShadow = true;
  root.add(tankInst);

  // Extra street benches along São Carioca & Vice Rio avenues (keeps spawn clear)
  const extraBenches: [number, number, number][] = [
    [136, 8.6, 0], [160, 8.6, 0], [-68, 8.6, 0], [-108, 8.6, 0],
    [432, 7.6, 0], [496, 7.6, 0], [568, 7.6, 0], [636, 7.6, 0],
    [548, -68, Math.PI / 2], [588, -68, -Math.PI / 2], [548, -84, Math.PI / 2],
  ];
  const benchInst = new THREE.InstancedMesh(lib.box(2.1, 0.52, 0.62), woodMat, extraBenches.length);
  for (let i = 0; i < extraBenches.length; i += 1) {
    const [ex, ez, er] = extraBenches[i];
    _dummy.position.set(ex, CURB_HEIGHT + 0.24, ez);
    _dummy.rotation.set(0, er, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    benchInst.setMatrixAt(i, _dummy.matrix);
  }
  benchInst.instanceMatrix.needsUpdate = true;
  benchInst.receiveShadow = true;
  root.add(benchInst);

  // -------------------------------------------------------------------------
  // 6. Varied-Tint Tropical Canopy Trees (Reserva, Barra, Serra, São Carioca)
  // -------------------------------------------------------------------------
  const rand = mulberry32(202607);
  const clusters: { cx: number; cz: number; radius: number; count: number }[] = [
    { cx: -235, cz: -295, radius: 58, count: 44 }, // Reserva da Floresta
    { cx: -195, cz: -385, radius: 68, count: 38 }, // Serra west slopes
    { cx: -52, cz: -365, radius: 62, count: 32 },  // Serra east of tunnel
    { cx: -660, cz: 55, radius: 75, count: 28 },   // Barra west greenbelt
    { cx: 568, cz: -76, radius: 42, count: 16 },   // São Carioca park edges
    { cx: 1410, cz: 640, radius: 110, count: 30 }, // Ilha do Sol lush palms/canopy
  ];
  const treePts: { x: number; y: number; z: number; s: number; shade: number }[] = [];
  for (const c of clusters) {
    for (let i = 0; i < c.count; i += 1) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * c.radius;
      const px = c.cx + Math.cos(ang) * dist;
      const pz = c.cz + Math.sin(ang) * dist;
      // Keep Serra road/tunnel mouth, Maracanã/Cristo landmarks, Reserva deck, and park lake clear
      if (Math.abs(px + 128) < 16 && pz < -250 && pz > -520) continue;
      if (isInsideLandmarkClearZone(px, pz, 4.5)) continue;
      if (Math.hypot(px - rx, pz - rz) < 12) continue;
      if (Math.hypot(px - 568, pz + 76) < 18) continue;
      const py = groundHeightAt(px, pz);
      if (py < 0.35) continue;
      treePts.push({ x: px, y: py, z: pz, s: 0.85 + rand() * 0.36, shade: rand() });
    }
  }
  if (treePts.length > 0) {
    const trunkMat = lib.standard('#5a432e', 0.94, 0.02);
    const canopyMat = lib.standard('#ffffff', 0.88, 0.02, 'p7_canopy_tinted');
    const trunks = new THREE.InstancedMesh(lib.cylinder(0.24, 0.42, 4.6, 6), trunkMat, treePts.length);
    const crowns = new THREE.InstancedMesh(lib.sphere(2.8, 8, 6), canopyMat, treePts.length);
    const palette = ['#2d612a', '#3a7432', '#265225', '#4c7e31', '#346838', '#68852f'];
    for (let i = 0; i < treePts.length; i += 1) {
      const t = treePts[i];
      _dummy.position.set(t.x, t.y + 2.1 * t.s - 0.15, t.z);
      _dummy.rotation.set(0, t.shade * Math.PI * 2, 0);
      _dummy.scale.set(t.s, t.s, t.s);
      _dummy.updateMatrix();
      trunks.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(t.x, t.y + 5.1 * t.s, t.z);
      _dummy.scale.set(t.s * (0.95 + t.shade * 0.28), t.s * 0.82, t.s * (0.95 + (1 - t.shade) * 0.24));
      _dummy.updateMatrix();
      crowns.setMatrixAt(i, _dummy.matrix);

      _color.set(palette[Math.floor(t.shade * palette.length) % palette.length]);
      crowns.setColorAt(i, _color);
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.receiveShadow = true;
    crowns.receiveShadow = true;
    root.add(trunks, crowns);
  }

  return root;
}
