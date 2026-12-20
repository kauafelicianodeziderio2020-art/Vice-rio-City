import * as THREE from 'three';
import type { AabbCollider } from '../core/types';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import { mergeStaticMeshesByMaterial } from '../rendering/MeshMerge';
import { BAY_BRIDGES, getBridgeElevationAt } from './SecondCityLayout';
import { WATER_LEVEL } from './Terrain';

export interface BuiltBridges {
  group: THREE.Group;
  update: (elapsed: number) => void;
}

const _dummy = new THREE.Object3D();

/**
 * Builds both real drivable bridges spanning Baía de Guanabarata:
 * - Ponte do Boleto Longo (z = -4): twin cable-stayed pylons, instanced stay cables,
 *   "PEDÁGIO EMOCIONAL R$ 0,00" gantry, deck lamps, piers, and exact jersey-barrier colliders.
 * - Via Expressa da Baía (z = -128): highway causeway with piers, lamps, and jersey barriers.
 */
export function buildBayBridges(
  lib: MaterialLibrary,
  colliders: AabbCollider[],
  occluders: THREE.Object3D[],
): BuiltBridges {
  const group = new THREE.Group();
  group.name = 'bay-bridges-root';

  const concreteMat = lib.standard('#c8c4bc', 0.86, 0.04, 'bridge_concrete');
  const pierMat = lib.standard('#9a968e', 0.9, 0.04, 'bridge_pier');
  const pylonMat = lib.standard('#e5b935', 0.52, 0.18, 'bridge_pylon_yellow');
  const deckAsphaltMat = lib.standard('#343940', 0.92, 0.02, 'bridge_asphalt');
  deckAsphaltMat.map = lib.textures.createAsphaltMap(26, 2);
  const deckSideMat = lib.standard('#b8b4ab', 0.88, 0.04, 'bridge_side');
  const cableMat = lib.standard('#dde4ea', 0.45, 0.55, 'bridge_cable');
  const lampPoleMat = lib.standard('#3d4650', 0.5, 0.55, 'bridge_lamp_pole');
  const lampBulbMat = lib.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fff4cf',
      emissive: '#ffcf70',
      emissiveIntensity: 0.9,
      roughness: 0.3,
    }),
  );
  const stripeMat = lib.standard('#f0c430', 0.8, 0.0, 'bridge_dash');
  const edgeLineMat = lib.standard('#ebe7de', 0.85, 0.0, 'bridge_edge');

  const beaconMeshes: THREE.Mesh[] = [];
  const lampCoords: { x: number; y: number; z: number }[] = [];
  const dashCoords: { x: number; y: number; z: number; rotZ: number }[] = [];
  const edgeCoords: { x: number; y: number; z: number; rotZ: number }[] = [];
  const cableMatrices: THREE.Matrix4[] = [];

  for (const bridge of BAY_BRIDGES) {
    const length = bridge.endX - bridge.startX;
    const segsX = 48;
    const deckGeo = lib.trackGeo(new THREE.BoxGeometry(length, 0.56, bridge.width, segsX, 1, 1));
    const pos = deckGeo.attributes.position as THREE.BufferAttribute;
    const centerX = (bridge.startX + bridge.endX) / 2;

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const wx = lx + centerX;
      const elev = getBridgeElevationAt(wx, bridge.z) ?? 0.04;
      pos.setY(i, pos.getY(i) + elev - 0.28);
    }
    deckGeo.computeVertexNormals();

    const deck = new THREE.Mesh(deckGeo, [
      deckSideMat,
      deckSideMat,
      deckAsphaltMat,
      concreteMat,
      deckSideMat,
      deckSideMat,
    ]);
    deck.position.set(centerX, 0, bridge.z);
    deck.receiveShadow = true;
    group.add(deck);

    // Sidewalks / outer jersey barriers (thin exact colliders leave full 12-14m deck open!)
    for (const side of [-1, 1]) {
      const bz = bridge.z + side * (bridge.width / 2 + 0.35);
      const barrierGeo = lib.trackGeo(new THREE.BoxGeometry(length, 1.05, 0.62, segsX, 1, 1));
      const bPos = barrierGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < bPos.count; i++) {
        const wx = bPos.getX(i) + centerX;
        const elev = getBridgeElevationAt(wx, bridge.z) ?? 0.04;
        bPos.setY(i, bPos.getY(i) + elev + 0.45);
      }
      barrierGeo.computeVertexNormals();
      const barrier = new THREE.Mesh(barrierGeo, concreteMat);
      barrier.position.set(centerX, 0, bz);
      barrier.castShadow = true;
      barrier.receiveShadow = true;
      group.add(barrier);
      occluders.push(barrier);

      // Single crisp longitudinal collider matching the visible barrier wall
      const colliderId = `bridge-${bridge.id}-bar-${side > 0 ? 's' : 'n'}`;
      colliders.push({
        id: colliderId,
        minX: bridge.startX + 4,
        maxX: bridge.endX - 4,
        minZ: bz - 0.32,
        maxZ: bz + 0.32,
        kind: 'barrier',
        color: '#b8b4ab',
      });
    }

    // Center dashed yellow lines, solid outer edge lines & deck lamps following slope
    for (let x = bridge.startX + 4; x <= bridge.endX - 4; x += 6.5) {
      const y0 = getBridgeElevationAt(x - 1, bridge.z) ?? 0.04;
      const y1 = getBridgeElevationAt(x + 1, bridge.z) ?? 0.04;
      const slope = Math.atan2(y1 - y0, 2);
      const y = (y0 + y1) / 2;
      dashCoords.push({ x, y: y + 0.035, z: bridge.z, rotZ: slope });
      edgeCoords.push({ x, y: y + 0.032, z: bridge.z - bridge.width / 2 + 0.45, rotZ: slope });
      edgeCoords.push({ x, y: y + 0.032, z: bridge.z + bridge.width / 2 - 0.45, rotZ: slope });
    }
    for (let x = bridge.startX + 18; x <= bridge.endX - 18; x += 24) {
      const y = getBridgeElevationAt(x, bridge.z) ?? 0.04;
      lampCoords.push({ x, y: y + 0.85, z: bridge.z - bridge.width / 2 - 0.35 });
      lampCoords.push({ x, y: y + 0.85, z: bridge.z + bridge.width / 2 + 0.35 });
    }

    // Underwater concrete support piers descending deep into Baía de Guanabarata
    for (let x = bridge.startX + 26; x <= bridge.endX - 24; x += 34) {
      const y = getBridgeElevationAt(x, bridge.z) ?? 0.04;
      const pierH = y - (WATER_LEVEL - 4.5);
      const pier = new THREE.Mesh(
        lib.box(2.8, pierH, bridge.width - 1.2),
        pierMat,
      );
      pier.position.set(x, WATER_LEVEL - 4.5 + pierH / 2, bridge.z);
      group.add(pier);
    }

    // Twin iconic yellow cable-stayed pylons + toll gantry on Ponte do Boleto Longo
    if (bridge.hasPylons) {
      for (const px of [246, 336]) {
        const deckY = getBridgeElevationAt(px, bridge.z) ?? 4.0;
        const pylonH = 26;
        for (const side of [-1, 1]) {
          const pz = bridge.z + side * (bridge.width / 2 + 0.55);
          const leg = new THREE.Mesh(lib.box(2.4, pylonH, 1.8), pylonMat);
          leg.position.set(px, deckY + pylonH / 2 - 2.0, pz);
          leg.castShadow = true;
          group.add(leg);
        }
        // Upper & mid crossbeams tying the twin pylon legs
        const beamTop = new THREE.Mesh(lib.box(2.0, 1.8, bridge.width + 2.4), pylonMat);
        beamTop.position.set(px, deckY + pylonH - 4.2, bridge.z);
        const beamMid = new THREE.Mesh(lib.box(1.6, 1.4, bridge.width + 2.0), concreteMat);
        beamMid.position.set(px, deckY + 12.2, bridge.z);
        group.add(beamTop, beamMid);

        // Aviation warning beacon atop each pylon
        const beacon = new THREE.Mesh(
          lib.sphere(0.32, 8),
          lib.trackMat(
            new THREE.MeshStandardMaterial({
              color: '#ff422e',
              emissive: '#ff422e',
              emissiveIntensity: 1.6,
            }),
          ),
        );
        beacon.position.set(px, deckY + pylonH - 1.6, bridge.z);
        beacon.userData.noMerge = true;
        group.add(beacon);
        beaconMeshes.push(beacon);

        // Stay cables radiating smoothly to deck shoulders on both sides
        const anchorY = deckY + pylonH - 5.2;
        for (const side of [-1, 1]) {
          const pz = bridge.z + side * (bridge.width / 2 + 0.4);
          for (const dist of [12, 22, 32, 42]) {
            for (const dir of [-1, 1]) {
              const targetX = px + dir * dist;
              const targetY = (getBridgeElevationAt(targetX, bridge.z) ?? 1.0) + 0.9;
              const start = new THREE.Vector3(px, anchorY - dist * 0.14, pz);
              const end = new THREE.Vector3(targetX, targetY, pz);
              const mid = start.clone().add(end).multiplyScalar(0.5);
              const len = start.distanceTo(end);
              const quat = new THREE.Quaternion().setFromUnitVectors(
                new THREE.Vector3(0, 1, 0),
                end.clone().sub(start).normalize(),
              );
              _dummy.position.copy(mid);
              _dummy.quaternion.copy(quat);
              _dummy.scale.set(1, len, 1);
              _dummy.updateMatrix();
              cableMatrices.push(_dummy.matrix.clone());
            }
          }
        }
      }

      // Satirical "PEDÁGIO EMOCIONAL R$ 0,00" overhead welcome gantry on west entrance
      const gx = 204;
      const gy = getBridgeElevationAt(gx, bridge.z) ?? 0.5;
      const gPostL = new THREE.Mesh(lib.box(0.55, 6.2, 0.55), lampPoleMat);
      gPostL.position.set(gx, gy + 3.1, bridge.z - bridge.width / 2 - 0.35);
      const gPostR = gPostL.clone();
      gPostR.position.z = bridge.z + bridge.width / 2 + 0.35;
      const gSignMat = lib.standard('#ffffff', 0.42, 0.12, 'bridge_toll_sign');
      gSignMat.map = lib.textures.createSignTexture({
        title: 'PEDÁGIO EMOCIONAL · R$ 0,00',
        subtitle: 'PONTE DO BOLETO LONGO · NITERÓI DO PIX →',
        bg: '#15446b',
        fg: '#fff8e3',
        accent: '#f5c332',
      });
      const gBoard = new THREE.Mesh(
        lib.box(0.36, 1.85, bridge.width + 0.8),
        [gSignMat, gSignMat, concreteMat, concreteMat, concreteMat, concreteMat],
      );
      gBoard.position.set(gx, gy + 5.8, bridge.z);
      gBoard.userData.noMerge = true;
      group.add(gPostL, gPostR, gBoard);

      // Welcome sign facing eastbound back to Vice Rio City
      const ex = 378;
      const ey = getBridgeElevationAt(ex, bridge.z) ?? 0.5;
      const ePostL = gPostL.clone();
      ePostL.position.set(ex, ey + 3.1, bridge.z - bridge.width / 2 - 0.35);
      const ePostR = gPostL.clone();
      ePostR.position.set(ex, ey + 3.1, bridge.z + bridge.width / 2 + 0.35);
      const eSignMat = lib.standard('#ffffff', 0.42, 0.12, 'bridge_welcome_vice');
      eSignMat.map = lib.textures.createSignTexture({
        title: 'BEM-VINDO A VICE RIO CITY',
        subtitle: '← VOLTANDO DA PONTE DO BOLETO LONGO',
        bg: '#165c42',
        fg: '#fff8e3',
        accent: '#f5c332',
      });
      const eBoard = new THREE.Mesh(
        lib.box(0.36, 1.85, bridge.width + 0.8),
        [eSignMat, eSignMat, concreteMat, concreteMat, concreteMat, concreteMat],
      );
      eBoard.position.set(ex, ey + 5.8, bridge.z);
      eBoard.userData.noMerge = true;
      group.add(ePostL, ePostR, eBoard);
    }
  }

  // Batch instanced cables (1 draw call!)
  if (cableMatrices.length > 0) {
    const cableGeo = lib.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 1, 5));
    const cableInst = new THREE.InstancedMesh(cableGeo, cableMat, cableMatrices.length);
    cableMatrices.forEach((m, i) => cableInst.setMatrixAt(i, m));
    cableInst.instanceMatrix.needsUpdate = true;
    group.add(cableInst);
  }

  // Batch instanced bridge dashes & edge lines
  const dashInst = new THREE.InstancedMesh(lib.plane(3.2, 0.24), stripeMat, dashCoords.length);
  dashCoords.forEach((d, i) => {
    _dummy.position.set(d.x, d.y, d.z);
    _dummy.rotation.set(-Math.PI / 2, 0, 0);
    _dummy.rotateY(d.rotZ);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    dashInst.setMatrixAt(i, _dummy.matrix);
  });
  dashInst.instanceMatrix.needsUpdate = true;
  group.add(dashInst);

  const edgeInst = new THREE.InstancedMesh(lib.plane(6.2, 0.16), edgeLineMat, edgeCoords.length);
  edgeCoords.forEach((d, i) => {
    _dummy.position.set(d.x, d.y, d.z);
    _dummy.rotation.set(-Math.PI / 2, 0, 0);
    _dummy.rotateY(d.rotZ);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    edgeInst.setMatrixAt(i, _dummy.matrix);
  });
  edgeInst.instanceMatrix.needsUpdate = true;
  group.add(edgeInst);

  // Batch instanced bridge lamps
  const poleInst = new THREE.InstancedMesh(lib.cylinder(0.08, 0.1, 4.6, 5), lampPoleMat, lampCoords.length);
  const bulbInst = new THREE.InstancedMesh(lib.box(0.55, 0.18, 0.28), lampBulbMat, lampCoords.length);
  lampCoords.forEach((l, i) => {
    _dummy.position.set(l.x, l.y + 2.3, l.z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    poleInst.setMatrixAt(i, _dummy.matrix);
    _dummy.position.set(l.x, l.y + 4.6, l.z + (l.z < -20 ? 0.22 : -0.22));
    _dummy.updateMatrix();
    bulbInst.setMatrixAt(i, _dummy.matrix);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  group.add(poleInst, bulbInst);

  mergeStaticMeshesByMaterial(group, lib, occluders);

  return {
    group,
    update: (elapsed: number) => {
      const intensity = Math.sin(elapsed * 2.5) > 0.15 ? 1.9 : 0.15;
      for (const b of beaconMeshes) {
        (b.material as THREE.MeshStandardMaterial).emissiveIntensity = intensity;
      }
    },
  };
}
