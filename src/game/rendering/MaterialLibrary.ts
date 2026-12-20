import * as THREE from 'three';
import { TextureFactory } from './TextureFactory';

/**
 * Shared material, geometry, and contact-shadow registry to minimize shader
 * variants, GPU buffer duplication, and draw-call state changes, plus
 * single-point disposal.
 */
interface NightEmissiveEntry {
  mat: THREE.MeshStandardMaterial;
  dayIntensity: number;
  nightIntensity: number;
}

interface NightOpacityEntry {
  mat: THREE.MeshBasicMaterial;
  dayOpacity: number;
  nightOpacity: number;
}

export class MaterialLibrary {
  private readonly materials: THREE.Material[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly extraTextures: THREE.Texture[] = [];
  private readonly matCache = new Map<string, THREE.MeshStandardMaterial>();
  private readonly geoCache = new Map<string, THREE.BufferGeometry>();
  private readonly nightEmissives: NightEmissiveEntry[] = [];
  private readonly nightOpacities: NightOpacityEntry[] = [];
  private currentNightFactor = 0;
  public readonly textures: TextureFactory;
  public readonly contactShadowMaterial: THREE.MeshBasicMaterial;
  public readonly contactShadowGeometry: THREE.CircleGeometry;

  constructor(maxAnisotropy: number) {
    this.textures = new TextureFactory(maxAnisotropy);

    this.contactShadowGeometry = this.trackGeo(new THREE.CircleGeometry(0.5, 16));
    this.contactShadowGeometry.rotateX(-Math.PI / 2);
    this.contactShadowMaterial = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.textures.createContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.78,
      }),
    );
  }

  public trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  public trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  public trackTexture<T extends THREE.Texture>(tex: T): T {
    this.extraTextures.push(tex);
    return tex;
  }

  public box(w: number, h: number, d: number): THREE.BoxGeometry {
    const key = `b_${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}`;
    const existing = this.geoCache.get(key);
    if (existing) return existing as THREE.BoxGeometry;
    const geo = this.trackGeo(new THREE.BoxGeometry(w, h, d));
    this.geoCache.set(key, geo);
    return geo;
  }

  public cylinder(
    rt: number,
    rb: number,
    h: number,
    segs = 10,
    openEnded = false,
  ): THREE.CylinderGeometry {
    const key = `c_${rt.toFixed(3)}_${rb.toFixed(3)}_${h.toFixed(3)}_${segs}_${openEnded ? 1 : 0}`;
    const existing = this.geoCache.get(key);
    if (existing) return existing as THREE.CylinderGeometry;
    const geo = this.trackGeo(new THREE.CylinderGeometry(rt, rb, h, segs, 1, openEnded));
    this.geoCache.set(key, geo);
    return geo;
  }

  public capsule(r: number, len: number, capSegs = 4, radSegs = 8): THREE.CapsuleGeometry {
    const key = `k_${r.toFixed(3)}_${len.toFixed(3)}_${capSegs}_${radSegs}`;
    const existing = this.geoCache.get(key);
    if (existing) return existing as THREE.CapsuleGeometry;
    const geo = this.trackGeo(new THREE.CapsuleGeometry(r, len, capSegs, radSegs));
    this.geoCache.set(key, geo);
    return geo;
  }

  public sphere(r: number, ws = 10, hs = 8): THREE.SphereGeometry {
    const key = `s_${r.toFixed(3)}_${ws}_${hs}`;
    const existing = this.geoCache.get(key);
    if (existing) return existing as THREE.SphereGeometry;
    const geo = this.trackGeo(new THREE.SphereGeometry(r, ws, hs));
    this.geoCache.set(key, geo);
    return geo;
  }

  public plane(w: number, h: number): THREE.PlaneGeometry {
    const key = `p_${w.toFixed(3)}_${h.toFixed(3)}`;
    const existing = this.geoCache.get(key);
    if (existing) return existing as THREE.PlaneGeometry;
    const geo = this.trackGeo(new THREE.PlaneGeometry(w, h));
    this.geoCache.set(key, geo);
    return geo;
  }

  public standard(
    color: THREE.ColorRepresentation,
    roughness = 0.78,
    metalness = 0.04,
    extraKey = '',
  ): THREE.MeshStandardMaterial {
    const hex = typeof color === 'number' ? color.toString(16) : String(color);
    const key = `${hex}_${roughness.toFixed(2)}_${metalness.toFixed(2)}_${extraKey}`;
    const existing = this.matCache.get(key);
    if (existing) return existing;

    const mat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
      }),
    );
    this.matCache.set(key, mat);
    return mat;
  }

  public createContactShadow(radius: number, opacity = 0.72): THREE.Mesh {
    const mat =
      Math.abs(opacity - 0.78) < 0.05
        ? this.contactShadowMaterial
        : this.trackMat(
            new THREE.MeshBasicMaterial({
              map: this.contactShadowMaterial.map,
              transparent: true,
              depthWrite: false,
              opacity,
            }),
          );
    const mesh = new THREE.Mesh(this.contactShadowGeometry, mat);
    mesh.scale.setScalar(radius * 2);
    mesh.renderOrder = 2;
    return mesh;
  }

  public registerNightEmissive<T extends THREE.MeshStandardMaterial>(
    mat: T,
    dayIntensity: number,
    nightIntensity: number,
  ): T {
    this.nightEmissives.push({ mat, dayIntensity, nightIntensity });
    mat.emissiveIntensity = dayIntensity + (nightIntensity - dayIntensity) * this.currentNightFactor;
    return mat;
  }

  public registerNightOpacity<T extends THREE.MeshBasicMaterial>(
    mat: T,
    dayOpacity: number,
    nightOpacity: number,
  ): T {
    this.nightOpacities.push({ mat, dayOpacity, nightOpacity });
    const op = dayOpacity + (nightOpacity - dayOpacity) * this.currentNightFactor;
    mat.opacity = op;
    mat.visible = op > 0.004;
    return mat;
  }

  public setNightFactor(factor: number): void {
    const t = factor < 0 ? 0 : factor > 1 ? 1 : factor;
    if (Math.abs(t - this.currentNightFactor) < 0.002) return;
    this.currentNightFactor = t;
    for (let i = 0; i < this.nightEmissives.length; i++) {
      const e = this.nightEmissives[i];
      e.mat.emissiveIntensity = e.dayIntensity + (e.nightIntensity - e.dayIntensity) * t;
    }
    for (let i = 0; i < this.nightOpacities.length; i++) {
      const e = this.nightOpacities[i];
      const op = e.dayOpacity + (e.nightOpacity - e.dayOpacity) * t;
      e.mat.opacity = op;
      e.mat.visible = op > 0.004;
    }
  }

  public getNightFactor(): number {
    return this.currentNightFactor;
  }

  public dispose(): void {
    for (let i = 0; i < this.geometries.length; i++) {
      this.geometries[i].dispose();
    }
    for (let i = 0; i < this.materials.length; i++) {
      this.materials[i].dispose();
    }
    for (let i = 0; i < this.extraTextures.length; i++) {
      this.extraTextures[i].dispose();
    }
    this.geometries.length = 0;
    this.materials.length = 0;
    this.extraTextures.length = 0;
    this.nightEmissives.length = 0;
    this.nightOpacities.length = 0;
    this.matCache.clear();
    this.geoCache.clear();
    this.textures.dispose();
  }
}
