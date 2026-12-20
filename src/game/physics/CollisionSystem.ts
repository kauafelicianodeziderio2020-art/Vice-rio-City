import type { AabbCollider, WorldBounds } from '../core/types';

export interface CollisionResolution {
  x: number;
  z: number;
  collided: boolean;
  hitX: boolean;
  hitZ: boolean;
}

const CELL_SIZE = 16;

function cellKey(cx: number, cz: number): number {
  // Packs signed cell coords (-32768..32767) into a single integer key (zero string GC).
  return ((cx + 32768) << 16) | ((cz + 32768) & 0xffff);
}

/**
 * Resolves a 2D circle against a single axis-aligned bounding box in place
 * using nearest-point push-out (with minimum-axis fallback if center is inside).
 */
export function resolveCircleAabb(
  cx: number,
  cz: number,
  radius: number,
  box: AabbCollider,
  out: CollisionResolution,
): boolean {
  const closestX = Math.max(box.minX, Math.min(cx, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(cz, box.maxZ));

  const dx = cx - closestX;
  const dz = cz - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return false;
  }

  if (distSq > 1e-10) {
    const dist = Math.sqrt(distSq);
    const overlap = radius - dist;
    const nx = dx / dist;
    const nz = dz / dist;
    out.x += nx * overlap;
    out.z += nz * overlap;
    out.collided = true;
    if (Math.abs(nx) > 0.5) out.hitX = true;
    if (Math.abs(nz) > 0.5) out.hitZ = true;
    return true;
  }

  // Circle center is inside the box: push along shallowest exit face.
  const left = cx - box.minX;
  const right = box.maxX - cx;
  const top = cz - box.minZ;
  const bottom = box.maxZ - cz;
  const minPen = Math.min(left, right, top, bottom);

  if (minPen === left) {
    out.x = box.minX - radius;
    out.hitX = true;
  } else if (minPen === right) {
    out.x = box.maxX + radius;
    out.hitX = true;
  } else if (minPen === top) {
    out.z = box.minZ - radius;
    out.hitZ = true;
  } else {
    out.z = box.maxZ + radius;
    out.hitZ = true;
  }
  out.collided = true;
  return true;
}

/**
 * Pure spatial-hashed collision registry (zero DOM/Three.js coupling).
 * Uses a 16 m integer-keyed uniform grid so dozens of NPCs, vehicles, and the
 * player resolve against hundreds of city AABBs in O(1) without per-frame GC.
 */
export class CollisionSystem {
  private readonly colliders: AabbCollider[] = [];
  private readonly grid = new Map<number, number[]>();
  private readonly seenStamp: number[] = [];
  private queryStamp = 0;
  private bounds: WorldBounds;

  constructor(bounds: WorldBounds) {
    this.bounds = { ...bounds };
  }

  public setBounds(bounds: WorldBounds): void {
    this.bounds = { ...bounds };
  }

  public getBounds(): Readonly<WorldBounds> {
    return this.bounds;
  }

  public addCollider(collider: AabbCollider): void {
    const idx = this.colliders.length;
    this.colliders.push(collider);
    this.seenStamp.push(0);
    const minCx = Math.floor(collider.minX / CELL_SIZE);
    const maxCx = Math.floor(collider.maxX / CELL_SIZE);
    const minCz = Math.floor(collider.minZ / CELL_SIZE);
    const maxCz = Math.floor(collider.maxZ / CELL_SIZE);
    for (let cz = minCz; cz <= maxCz; cz++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const k = cellKey(cx, cz);
        let bucket = this.grid.get(k);
        if (!bucket) {
          bucket = [];
          this.grid.set(k, bucket);
        }
        bucket.push(idx);
      }
    }
  }

  public addColliders(list: readonly AabbCollider[]): void {
    for (let i = 0; i < list.length; i++) {
      this.addCollider(list[i]);
    }
  }

  public getColliders(): readonly AabbCollider[] {
    return this.colliders;
  }

  public clear(): void {
    this.colliders.length = 0;
    this.seenStamp.length = 0;
    this.grid.clear();
    this.queryStamp = 0;
  }

  public resolveCircle(
    x: number,
    z: number,
    radius: number,
    out: CollisionResolution = { x, z, collided: false, hitX: false, hitZ: false },
    iterations = 3,
  ): CollisionResolution {
    out.x = x;
    out.z = z;
    out.collided = false;
    out.hitX = false;
    out.hitZ = false;

    for (let iter = 0; iter < iterations; iter++) {
      let moved = false;
      this.queryStamp++;
      const stamp = this.queryStamp;
      const minCx = Math.floor((out.x - radius) / CELL_SIZE);
      const maxCx = Math.floor((out.x + radius) / CELL_SIZE);
      const minCz = Math.floor((out.z - radius) / CELL_SIZE);
      const maxCz = Math.floor((out.z + radius) / CELL_SIZE);

      for (let cz = minCz; cz <= maxCz; cz++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const bucket = this.grid.get(cellKey(cx, cz));
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i++) {
            const idx = bucket[i];
            if (this.seenStamp[idx] === stamp) continue;
            this.seenStamp[idx] = stamp;
            if (resolveCircleAabb(out.x, out.z, radius, this.colliders[idx], out)) {
              moved = true;
            }
          }
        }
      }
      if (!moved) break;
    }

    const minX = this.bounds.minX + radius;
    const maxX = this.bounds.maxX - radius;
    const minZ = this.bounds.minZ + radius;
    const maxZ = this.bounds.maxZ - radius;

    if (out.x < minX) {
      out.x = minX;
      out.collided = true;
      out.hitX = true;
    } else if (out.x > maxX) {
      out.x = maxX;
      out.collided = true;
      out.hitX = true;
    }

    if (out.z < minZ) {
      out.z = minZ;
      out.collided = true;
      out.hitZ = true;
    } else if (out.z > maxZ) {
      out.z = maxZ;
      out.collided = true;
      out.hitZ = true;
    }

    return out;
  }

  public isPointClear(x: number, z: number, radius: number): boolean {
    if (
      x < this.bounds.minX + radius ||
      x > this.bounds.maxX - radius ||
      z < this.bounds.minZ + radius ||
      z > this.bounds.maxZ - radius
    ) {
      return false;
    }
    this.queryStamp++;
    const stamp = this.queryStamp;
    const minCx = Math.floor((x - radius) / CELL_SIZE);
    const maxCx = Math.floor((x + radius) / CELL_SIZE);
    const minCz = Math.floor((z - radius) / CELL_SIZE);
    const maxCz = Math.floor((z + radius) / CELL_SIZE);
    const rSq = radius * radius;

    for (let cz = minCz; cz <= maxCz; cz++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.grid.get(cellKey(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const idx = bucket[i];
          if (this.seenStamp[idx] === stamp) continue;
          this.seenStamp[idx] = stamp;
          const b = this.colliders[idx];
          const clx = Math.max(b.minX, Math.min(x, b.maxX));
          const clz = Math.max(b.minZ, Math.min(z, b.maxZ));
          const dx = x - clx;
          const dz = z - clz;
          if (dx * dx + dz * dz < rSq) return false;
        }
      }
    }
    return true;
  }

  /**
   * Fast 2D slab raycast against solid AABBs (buildings, containers, canopies)
   * so GTA aim lock-on and projectiles never pass through walls.
   * Returns hit fraction `t` in [0, 1] or `1` if clear.
   */
  public raycastSegment2D(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    ignoreKinds: boolean = false,
  ): { hit: boolean; t: number; x: number; z: number; colliderId: string | null } {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const minCx = Math.floor(Math.min(x1, x2) / CELL_SIZE);
    const maxCx = Math.floor(Math.max(x1, x2) / CELL_SIZE);
    const minCz = Math.floor(Math.min(z1, z2) / CELL_SIZE);
    const maxCz = Math.floor(Math.max(z1, z2) / CELL_SIZE);

    this.queryStamp++;
    const stamp = this.queryStamp;

    let bestT = 1;
    let hit = false;
    let colliderId: string | null = null;

    for (let cz = minCz; cz <= maxCz; cz++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.grid.get(cellKey(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const idx = bucket[i];
          if (this.seenStamp[idx] === stamp) continue;
          this.seenStamp[idx] = stamp;
          const b = this.colliders[idx];
          if (!ignoreKinds && (b.kind === 'prop' || b.kind === 'barrier' || b.kind === 'vehicle')) {
            continue;
          }
          const t = intersectSegmentAabb(x1, z1, dx, dz, b);
          if (t !== null && t < bestT) {
            bestT = t;
            hit = true;
            colliderId = b.id;
          }
        }
      }
    }

    return {
      hit,
      t: bestT,
      x: x1 + dx * bestT,
      z: z1 + dz * bestT,
      colliderId,
    };
  }
}

function intersectSegmentAabb(
  x1: number,
  z1: number,
  dx: number,
  dz: number,
  b: AabbCollider,
): number | null {
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (x1 < b.minX || x1 > b.maxX) return null;
  } else {
    const invD = 1 / dx;
    let t1 = (b.minX - x1) * invD;
    let t2 = (b.maxX - x1) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }

  if (Math.abs(dz) < 1e-8) {
    if (z1 < b.minZ || z1 > b.maxZ) return null;
  } else {
    const invD = 1 / dz;
    let t1 = (b.minZ - z1) * invD;
    let t2 = (b.maxZ - z1) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }

  return tMin >= 0 && tMin <= 1 ? tMin : null;
}

