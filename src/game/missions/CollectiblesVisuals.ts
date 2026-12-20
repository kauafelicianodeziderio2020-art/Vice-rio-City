import * as THREE from 'three';
import type { MaterialLibrary } from '../rendering/MaterialLibrary';
import { groundHeightAt } from '../world/Terrain';
import { CollectiblesSystem, GOLDEN_BOLETOS } from './CollectiblesSystem';

interface CollectibleNode {
  readonly id: string;
  readonly group: THREE.Group;
  readonly gem: THREE.Mesh;
  readonly ring: THREE.Mesh;
  readonly baseY: number;
  readonly phase: number;
}

/**
 * Lightweight 3D visualization for the 20 hidden Boletos Dourados.
 * Uses shared geometry/materials registered with MaterialLibrary and hides
 * collected items immediately without reallocating buffers.
 */
export class CollectiblesVisuals {
  readonly root = new THREE.Group();
  private readonly nodes: CollectibleNode[] = [];
  private readonly system: CollectiblesSystem;

  constructor(system: CollectiblesSystem, lib: MaterialLibrary) {
    this.system = system;
    this.root.name = 'golden-boletos-root';

    const gemGeo = lib.trackGeo(new THREE.OctahedronGeometry(0.42, 0));
    const cardGeo = lib.box(0.56, 0.36, 0.08);
    const ringGeo = lib.trackGeo(new THREE.RingGeometry(0.55, 0.76, 18));
    ringGeo.rotateX(-Math.PI / 2);

    const goldMat = lib.registerNightEmissive(
      lib.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#ffd659',
          emissive: '#f5a623',
          emissiveIntensity: 0.75,
          roughness: 0.24,
          metalness: 0.78,
        }),
      ),
      0.7,
      1.95,
    );

    const barcodeMat = lib.standard('#1d1b18', 0.8, 0.1, 'boleto_stripe');

    const ringMat = lib.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#ffd659',
        transparent: true,
        opacity: 0.58,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );

    for (let i = 0; i < GOLDEN_BOLETOS.length; i += 1) {
      const spot = GOLDEN_BOLETOS[i];
      const baseY = Math.max(0.15, groundHeightAt(spot.x, spot.z)) + (spot.yOffset ?? 0);

      const group = new THREE.Group();
      group.position.set(spot.x, baseY, spot.z);

      const gem = new THREE.Mesh(gemGeo, goldMat);
      gem.scale.set(1.15, 0.82, 0.45);
      gem.position.y = 1.25;
      gem.castShadow = false;

      const card = new THREE.Mesh(cardGeo, goldMat);
      const stripe = new THREE.Mesh(lib.box(0.4, 0.09, 0.1), barcodeMat);
      stripe.position.y = -0.08;
      card.add(stripe);
      gem.add(card);

      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.06;

      group.add(gem, ring);
      group.visible = !system.has(spot.id);
      this.root.add(group);
      this.nodes.push({ id: spot.id, group, gem, ring, baseY, phase: i * 0.73 });
    }
  }

  update(elapsed: number, playerX: number, playerZ: number): void {
    const cullSq = 180 * 180;
    for (let i = 0; i < this.nodes.length; i += 1) {
      const n = this.nodes[i];
      if (this.system.has(n.id)) {
        if (n.group.visible) n.group.visible = false;
        continue;
      }
      const dx = n.group.position.x - playerX;
      const dz = n.group.position.z - playerZ;
      const near = dx * dx + dz * dz <= cullSq;
      n.group.visible = near;
      if (!near) continue;

      const t = elapsed + n.phase;
      n.gem.rotation.y = t * 1.9;
      n.gem.position.y = 1.25 + Math.sin(t * 2.8) * 0.22;
      const s = 0.92 + Math.sin(t * 3.4) * 0.12;
      n.ring.scale.setScalar(s);
    }
  }

  syncVisibility(): void {
    for (let i = 0; i < this.nodes.length; i += 1) {
      this.nodes[i].group.visible = !this.system.has(this.nodes[i].id);
    }
  }
}
