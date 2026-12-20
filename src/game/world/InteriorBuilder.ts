import * as THREE from 'three';
import type { AabbCollider, InteriorId } from '../core/types';
import { MaterialLibrary } from '../rendering/MaterialLibrary';

export interface BuiltInterior {
  id: InteriorId;
  title: string;
  group: THREE.Group;
  colliders: AabbCollider[];
  spawn: { x: number; z: number; yaw: number };
  exitDoor: { x: number; z: number; radius: number };
  briefcasePos?: { x: number; z: number; radius: number };
  briefcaseMesh?: THREE.Object3D;
}

/**
 * Builds two self-contained, furnished, walkable interiors positioned in
 * isolated scene groups (toggled visible while exterior world is hidden):
 * 1. `galpao-do-ze`: Harbor warehouse depot for the main mission (w/ briefcase pickup)
 * 2. `bar-ze-boleto`: Iconic Carioca neighborhood bar right off Av. Atlântida
 */
export function buildInteriors(lib: MaterialLibrary): Record<InteriorId, BuiltInterior> {
  return {
    'galpao-do-ze': buildDepotInterior(lib),
    'bar-ze-boleto': buildBarInterior(lib),
    'coworking-pix': buildCoworkingInterior(lib),
  };
}

function addWall(
  group: THREE.Group,
  colliders: AabbCollider[],
  lib: MaterialLibrary,
  id: string,
  cx: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  color: string,
): void {
  const mat = lib.standard(color, 0.88, 0.04);
  const mesh = new THREE.Mesh(lib.box(w, h, d), mat);
  mesh.position.set(cx, h / 2, cz);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  group.add(mesh);
  colliders.push({
    id,
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minZ: cz - d / 2,
    maxZ: cz + d / 2,
    kind: 'building',
    color,
  });
}

function addCrate(
  group: THREE.Group,
  colliders: AabbCollider[],
  lib: MaterialLibrary,
  id: string,
  cx: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  color = '#9a6e3e',
): void {
  const mesh = new THREE.Mesh(lib.box(w, h, d), lib.standard(color, 0.9, 0.02));
  mesh.position.set(cx, h / 2, cz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  colliders.push({
    id,
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minZ: cz - d / 2,
    maxZ: cz + d / 2,
    kind: 'prop',
    color,
  });
}

function addDoorMat(group: THREE.Group, lib: MaterialLibrary, x: number, z: number, color = '#45e0a8'): void {
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  lib.trackMat(mat);
  const pad = new THREE.Mesh(lib.plane(2.4, 1.3), mat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(x, 0.04, z);
  group.add(pad);

  const glow = new THREE.Mesh(
    lib.box(2.2, 2.5, 0.14),
    lib.standard('#1e2b36', 0.5, 0.2),
  );
  glow.position.set(x, 1.25, z + 0.55);
  group.add(glow);
}

function buildDepotInterior(lib: MaterialLibrary): BuiltInterior {
  const group = new THREE.Group();
  group.name = 'interior-galpao-do-ze';
  group.visible = false;
  const colliders: AabbCollider[] = [];

  // Floor (concrete warehouse 18 × 22m)
  const floor = new THREE.Mesh(lib.plane(18.4, 22.4), lib.standard('#64696e', 0.92, 0.04));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle painted hazard lane down center
  const stripe = new THREE.Mesh(lib.plane(0.24, 18), lib.standard('#d9a82b', 0.8, 0.05));
  stripe.rotation.x = -Math.PI / 2;
  stripe.position.set(0, 0.015, -1);
  group.add(stripe);

  // Perimeter walls (open-top for smooth 3rd-person interior camera!)
  addWall(group, colliders, lib, 'dep-w-n', 0, -11, 18.4, 4.8, 0.6, '#7a6856');
  addWall(group, colliders, lib, 'dep-w-s', 0, 11, 18.4, 4.8, 0.6, '#7a6856');
  addWall(group, colliders, lib, 'dep-w-w', -9, 0, 0.6, 4.8, 22.4, '#6b5b4c');
  addWall(group, colliders, lib, 'dep-w-e', 9, 0, 0.6, 4.8, 22.4, '#6b5b4c');

  // Overhead corrugated steel roof beams (cast nice shadows)
  const beamMat = lib.standard('#353a40', 0.6, 0.5);
  for (const bz of [-7, -2, 3, 8]) {
    const beam = new THREE.Mesh(lib.box(17.8, 0.25, 0.3), beamMat);
    beam.position.set(0, 4.4, bz);
    group.add(beam);
  }

  // Cover crates & cargo stacks (give genuine tactical combat cover!)
  addCrate(group, colliders, lib, 'dep-crate-1', -4.6, 2.5, 2.4, 1.5, 1.8, '#9c6e3b');
  addCrate(group, colliders, lib, 'dep-crate-2', -4.8, 0.5, 1.6, 2.2, 1.4, '#2f5d78');
  addCrate(group, colliders, lib, 'dep-crate-3', 4.6, 1.5, 2.6, 1.4, 2.0, '#a64d36');
  addCrate(group, colliders, lib, 'dep-crate-4', -3.8, -4.8, 3.0, 1.5, 1.6, '#8f6739');
  addCrate(group, colliders, lib, 'dep-crate-5', 4.2, -5.2, 2.2, 2.1, 1.8, '#385e47');

  // Boss desk at back wall holding the Maleta do Caderninho
  const desk = new THREE.Mesh(lib.box(3.4, 0.9, 1.4), lib.standard('#4e3622', 0.72, 0.08));
  desk.position.set(0, 0.45, -8.5);
  desk.castShadow = true;
  desk.receiveShadow = true;
  group.add(desk);
  colliders.push({
    id: 'dep-desk',
    minX: -1.7,
    maxX: 1.7,
    minZ: -9.2,
    maxZ: -7.8,
    kind: 'prop',
    color: '#4e3622',
  });

  // Glowing golden briefcase pickup mesh
  const briefcaseGroup = new THREE.Group();
  briefcaseGroup.position.set(0, 1.25, -8.5);
  const caseBody = new THREE.Mesh(
    lib.box(0.68, 0.42, 0.22),
    lib.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#d99e26',
        emissive: '#f5b82e',
        emissiveIntensity: 0.75,
        roughness: 0.28,
        metalness: 0.55,
      }),
    ),
  );
  caseBody.castShadow = true;
  const handle = new THREE.Mesh(lib.box(0.24, 0.1, 0.06), lib.standard('#202327', 0.5, 0.4));
  handle.position.y = 0.24;
  const beacon = new THREE.Mesh(
    lib.cylinder(0.65, 0.65, 0.04, 16),
    lib.trackMat(new THREE.MeshBasicMaterial({ color: '#ffd147', transparent: true, opacity: 0.55 })),
  );
  beacon.position.y = -1.2;
  briefcaseGroup.add(caseBody, handle, beacon);
  group.add(briefcaseGroup);

  // Warm industrial overhead light
  const ptLight1 = new THREE.PointLight('#ffd699', 26, 26, 1.6);
  ptLight1.position.set(0, 3.8, -5.5);
  const ptLight2 = new THREE.PointLight('#d8e8f5', 18, 22, 1.7);
  ptLight2.position.set(0, 3.8, 4.5);
  group.add(ptLight1, ptLight2);

  // Exit door mat at south wall
  addDoorMat(group, lib, 0, 9.6, '#4de1a0');

  return {
    id: 'galpao-do-ze',
    title: 'Depósito do Zé · Porto Sul',
    group,
    colliders,
    spawn: { x: 0, z: 8.2, yaw: Math.PI },
    exitDoor: { x: 0, z: 9.6, radius: 2.3 },
    briefcasePos: { x: 0, z: -7.0, radius: 2.6 },
    briefcaseMesh: briefcaseGroup,
  };
}

function buildBarInterior(lib: MaterialLibrary): BuiltInterior {
  const group = new THREE.Group();
  group.name = 'interior-bar-ze-boleto';
  group.visible = false;
  const colliders: AabbCollider[] = [];

  // Classic Carioca checkered ceramic floor
  const floor = new THREE.Mesh(lib.plane(14.4, 14.4), lib.standard('#c8b79e', 0.65, 0.08));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const rug = new THREE.Mesh(lib.plane(5.5, 3.5), lib.standard('#9e3a28', 0.92, 0.02));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-2.2, 0.015, 0.5);
  group.add(rug);

  // Walls
  addWall(group, colliders, lib, 'bar-w-n', 0, -7, 14.4, 4.2, 0.5, '#e8d7b5');
  addWall(group, colliders, lib, 'bar-w-s', 0, 7, 14.4, 4.2, 0.5, '#e8d7b5');
  addWall(group, colliders, lib, 'bar-w-w', -7, 0, 0.5, 4.2, 14.4, '#246d7a');
  addWall(group, colliders, lib, 'bar-w-e', 7, 0, 0.5, 4.2, 14.4, '#246d7a');

  // Long marble & wood counter along the north side
  addCrate(group, colliders, lib, 'bar-counter', 0.5, -3.8, 8.6, 1.15, 1.25, '#6e472a');
  const marbleTop = new THREE.Mesh(lib.box(8.8, 0.09, 1.4), lib.standard('#ece7dc', 0.3, 0.12));
  marbleTop.position.set(0.5, 1.18, -3.8);
  group.add(marbleTop);

  // Colorful menu signboard behind the bar
  const sign = new THREE.Mesh(lib.box(5.6, 1.3, 0.12), lib.standard('#1e3d35', 0.65, 0.1));
  sign.position.set(0.5, 2.75, -6.6);
  group.add(sign);

  // Bottles shelf
  const shelf = new THREE.Mesh(lib.box(6.8, 0.14, 0.5), lib.standard('#4e3622', 0.75, 0.05));
  shelf.position.set(0.5, 1.65, -6.4);
  group.add(shelf);
  for (let i = 0; i < 9; i++) {
    const col = i % 3 === 0 ? '#2b8a3e' : i % 3 === 1 ? '#d98c24' : '#c93c28';
    const b = new THREE.Mesh(lib.cylinder(0.08, 0.09, 0.42, 6), lib.standard(col, 0.25, 0.25));
    b.position.set(-2.1 + i * 0.62, 1.93, -6.4);
    group.add(b);
  }

  // Yellow plastic Carioca patio tables inside
  const tableMat = lib.standard('#e8b828', 0.48, 0.08);
  for (const [tx, tz] of [[-3.4, 1.2], [3.2, 0.8], [3.0, -0.9]] as const) {
    const t = new THREE.Mesh(lib.box(1.1, 0.78, 1.1), tableMat);
    t.position.set(tx, 0.39, tz);
    t.castShadow = true;
    group.add(t);
    colliders.push({
      id: `bar-tbl-${tx}-${tz}`,
      minX: tx - 0.6,
      maxX: tx + 0.6,
      minZ: tz - 0.6,
      maxZ: tz + 0.6,
      kind: 'prop',
      color: '#e8b828',
    });
  }

  // Warm cozy lamp
  const light = new THREE.PointLight('#ffd48c', 28, 22, 1.5);
  light.position.set(0, 3.6, -1.5);
  group.add(light);

  // Exit door mat at south wall
  addDoorMat(group, lib, 0, 5.7, '#4de1a0');

  return {
    id: 'bar-ze-boleto',
    title: 'Boteco do Zé Boleto · Salão',
    group,
    colliders,
    spawn: { x: 0, z: 4.5, yaw: Math.PI },
    exitDoor: { x: 0, z: 5.7, radius: 2.2 },
  };
}

function buildCoworkingInterior(lib: MaterialLibrary): BuiltInterior {
  const group = new THREE.Group();
  group.name = 'interior-coworking-pix';
  group.visible = false;
  const colliders: AabbCollider[] = [];

  // Bright minimalist startup terrazzo floor (16 × 16m)
  const floor = new THREE.Mesh(lib.plane(16.4, 16.4), lib.standard('#e6eaed', 0.6, 0.06));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const rug = new THREE.Mesh(lib.plane(6.0, 4.2), lib.standard('#1e7a8c', 0.9, 0.02));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(3.2, 0.015, 0.6);
  group.add(rug);

  // Walls (open-top so third-person camera stays completely unobstructed)
  addWall(group, colliders, lib, 'cw-w-n', 0, -8, 16.4, 4.3, 0.5, '#f0f4f7');
  addWall(group, colliders, lib, 'cw-w-s', 0, 8, 16.4, 4.3, 0.5, '#f0f4f7');
  addWall(group, colliders, lib, 'cw-w-w', -8, 0, 0.5, 4.3, 16.4, '#246675');
  addWall(group, colliders, lib, 'cw-w-e', 8, 0, 0.5, 4.3, 16.4, '#d9e3e8');

  // Startup espresso counter along north-west wall
  addCrate(group, colliders, lib, 'cw-espresso', -3.0, -5.2, 5.2, 1.1, 1.2, '#2d3b44');
  const top = new THREE.Mesh(lib.box(5.4, 0.08, 1.3), lib.standard('#f7f9fa', 0.28, 0.1));
  top.position.set(-3.0, 1.14, -5.2);
  group.add(top);

  // Neon teal whiteboard / pitch screen
  const screen = new THREE.Mesh(lib.box(4.8, 1.6, 0.12), lib.standard('#13333d', 0.4, 0.2));
  screen.position.set(3.2, 2.5, -7.6);
  group.add(screen);

  // Shared work desks with laptops
  addCrate(group, colliders, lib, 'cw-desk-1', -3.6, -0.4, 3.6, 0.8, 1.4, '#d8c5a8');
  addCrate(group, colliders, lib, 'cw-desk-2', -3.6, 2.8, 3.6, 0.8, 1.4, '#d8c5a8');
  const laptopMat = lib.standard('#38444d', 0.35, 0.5);
  for (const lz of [-0.4, 2.8]) {
    for (const lx of [-4.4, -2.8]) {
      const lap = new THREE.Mesh(lib.box(0.55, 0.06, 0.4), laptopMat);
      lap.position.set(lx, 0.84, lz);
      group.add(lap);
    }
  }

  // Teal beanbag lounge chairs on rug
  for (const [bx, bz, col] of [[2.2, 0.0, '#2bb8a8'], [4.2, 1.4, '#f0a630']] as const) {
    const bag = new THREE.Mesh(lib.sphere(0.65, 10), lib.standard(col, 0.88, 0.02));
    bag.scale.set(1.1, 0.65, 1.1);
    bag.position.set(bx, 0.42, bz);
    bag.castShadow = true;
    group.add(bag);
    colliders.push({
      id: `cw-bag-${bx}-${bz}`,
      minX: bx - 0.68,
      maxX: bx + 0.68,
      minZ: bz - 0.68,
      maxZ: bz + 0.68,
      kind: 'prop',
      color: col,
    });
  }

  const light = new THREE.PointLight('#eefaff', 30, 26, 1.4);
  light.position.set(0, 3.9, -1.0);
  group.add(light);

  addDoorMat(group, lib, 0, 6.6, '#39e3c6');

  return {
    id: 'coworking-pix',
    title: 'Coworking do Pix · Niterói',
    group,
    colliders,
    spawn: { x: 0, z: 5.2, yaw: Math.PI },
    exitDoor: { x: 0, z: 6.6, radius: 2.3 },
  };
}
