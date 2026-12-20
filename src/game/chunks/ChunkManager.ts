export interface ChunkCoord {
  cx: number;
  cz: number;
  key: string;
}

export interface ChunkDelta {
  loaded: ChunkCoord[];
  unloaded: string[];
  activeCount: number;
}

export interface ChunkVisibilityTarget {
  visible: boolean;
}

export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

export function worldToChunk(x: number, z: number, chunkSize: number): ChunkCoord {
  const cx = Math.floor(x / chunkSize);
  const cz = Math.floor(z / chunkSize);
  return { cx, cz, key: chunkKey(cx, cz) };
}

/**
 * Spatial chunk manager driving real visibility toggling of registered city
 * district/detail groups as the camera/player crosses chunk boundaries.
 * Supports dynamic radius adjustment for the graphics quality setting.
 */
export class ChunkManager {
  public readonly chunkSize: number;
  public activeRadius: number;
  private readonly active = new Map<string, ChunkCoord>();
  private readonly targets = new Map<string, ChunkVisibilityTarget[]>();
  private lastCenterKey: string | null = null;
  private lastX = 0;
  private lastZ = 0;
  private visibleTargetCount = 0;

  constructor(chunkSize = 48, activeRadius = 1) {
    this.chunkSize = chunkSize;
    this.activeRadius = activeRadius;
  }

  public getActiveCount(): number {
    return this.active.size;
  }

  public getVisibleGroupCount(): number {
    return this.visibleTargetCount;
  }

  public getTotalRegisteredCount(): number {
    let total = 0;
    for (const list of this.targets.values()) {
      total += list.length;
    }
    return total;
  }

  public getActiveKeys(): string[] {
    return Array.from(this.active.keys());
  }

  public hasChunk(cx: number, cz: number): boolean {
    return this.active.has(chunkKey(cx, cz));
  }

  /** Registers a Three.js Group/Object3D (or mock target) at a world footprint. */
  public registerTarget(worldX: number, worldZ: number, target: ChunkVisibilityTarget): void {
    const { key } = worldToChunk(worldX, worldZ, this.chunkSize);
    let list = this.targets.get(key);
    if (!list) {
      list = [];
      this.targets.set(key, list);
    }
    list.push(target);
    const isActive = this.active.has(key);
    target.visible = isActive;
    if (isActive) this.visibleTargetCount++;
  }

  public setActiveRadius(radius: number): void {
    const next = Math.max(1, Math.min(5, Math.round(radius)));
    if (next === this.activeRadius) return;
    this.activeRadius = next;
    this.lastCenterKey = null;
    this.update(this.lastX, this.lastZ);
  }

  public update(worldX: number, worldZ: number): ChunkDelta | null {
    this.lastX = worldX;
    this.lastZ = worldZ;
    const center = worldToChunk(worldX, worldZ, this.chunkSize);
    if (center.key === this.lastCenterKey) {
      return null;
    }
    this.lastCenterKey = center.key;

    const needed = new Map<string, ChunkCoord>();
    for (let dz = -this.activeRadius; dz <= this.activeRadius; dz++) {
      for (let dx = -this.activeRadius; dx <= this.activeRadius; dx++) {
        const cx = center.cx + dx;
        const cz = center.cz + dz;
        const key = chunkKey(cx, cz);
        needed.set(key, { cx, cz, key });
      }
    }

    const loaded: ChunkCoord[] = [];
    const unloaded: string[] = [];

    for (const [key, coord] of needed) {
      if (!this.active.has(key)) {
        this.active.set(key, coord);
        loaded.push(coord);
        const list = this.targets.get(key);
        if (list) {
          for (let i = 0; i < list.length; i++) {
            list[i].visible = true;
          }
        }
      }
    }

    for (const key of Array.from(this.active.keys())) {
      if (!needed.has(key)) {
        this.active.delete(key);
        unloaded.push(key);
        const list = this.targets.get(key);
        if (list) {
          for (let i = 0; i < list.length; i++) {
            list[i].visible = false;
          }
        }
      }
    }

    let count = 0;
    for (const key of this.active.keys()) {
      const list = this.targets.get(key);
      if (list) count += list.length;
    }
    this.visibleTargetCount = count;

    return { loaded, unloaded, activeCount: this.active.size };
  }

  public reset(): void {
    this.active.clear();
    this.lastCenterKey = null;
    this.visibleTargetCount = 0;
  }
}
