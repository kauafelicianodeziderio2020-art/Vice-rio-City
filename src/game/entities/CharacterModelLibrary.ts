import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  type CanonicalAnimState,
  type CharacterPack,
  type FacialMood,
  type ModelAssignment,
  type PolymollyVariant,
  computeAnimTimeScale,
  resolveClipForState,
} from './CharacterModelCatalog';

interface LoadedTemplate {
  readonly modelId: string;
  readonly pack: CharacterPack;
  readonly scene: THREE.Object3D;
  readonly clips: readonly THREE.AnimationClip[];
  readonly clipNames: ReadonlySet<string>;
  readonly rawHeight: number;
  readonly rawMinY: number;
  readonly baseMaterial: THREE.MeshStandardMaterial | null;
  readonly variantMaterials: Map<PolymollyVariant, THREE.MeshStandardMaterial>;
  readonly ownedTextures: THREE.Texture[];
  readonly ownedMaterials: THREE.Material[];
}

interface PendingRequest {
  readonly assignment: ModelAssignment;
  readonly onReady: (controller: GlbCharacterController) => void;
  readonly priority: boolean;
  cancelled: boolean;
}

export interface CharacterModelStats {
  readonly loadedUnique: number;
  readonly activeInstances: number;
  readonly queued: number;
  readonly failed: number;
}

const MAX_CONCURRENT_LOADS = 4;
const _tmpBox = new THREE.Box3();
const _tmpSize = new THREE.Vector3();

function resolveAssetUrl(relativePath: string): string {
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  return `${cleanBase}assets/models/characters/${relativePath}`;
}

function buildPolymollyRecolorTexture(
  sourceMap: THREE.Texture,
  variant: Exclude<PolymollyVariant, 'detective'>,
): THREE.CanvasTexture | null {
  const img = sourceMap.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
  if (!img || typeof document === 'undefined') return null;
  const w = 'width' in img ? img.width : 0;
  const h = 'height' in img ? img.height : 0;
  if (!w || !h) return null;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);

  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 10) continue;
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = max > 0.001 ? (max - min) / max : 0;

    // Preserve all warm human skin tones (matched to actual polymolly palette: #c98a5c, #a27655, #7a452f)
    const isSkin =
      r > 0.45 &&
      r > g &&
      g > b &&
      g - b > 0.045 &&
      r - b > 0.1 &&
      r - b < 0.56 &&
      lum > 0.25 &&
      lum < 0.88 &&
      sat < 0.65;
    if (isSkin) continue;

    let nr = r;
    let ng = g;
    let nb = b;

    if (variant === 'protagonist') {
      // Caio "Chinelão": Vice Rio iconic ocean-teal jacket, sleek charcoal cap,
      // crisp off-white shirt/cuffs, gold accent tie/buckle, dark sneakers.
      if (lum > 0.72 && sat < 0.24) {
        // Off-white shirt / collar / cuffs
        nr = 0.96;
        ng = 0.94;
        nb = 0.89;
      } else if (r > 0.34 && g < 0.22 && b < 0.22) {
        // Detective crimson tie (#7a2a2a, #732727, #642222) -> Vice Rio amber-gold accent
        nr = 0.94;
        ng = 0.7;
        nb = 0.18;
      } else if (r > 0.1 && g < 0.22 && b < 0.16 && r > g * 1.35) {
        // Keep natural dark espresso hair (#4a2e1c, #2b1b10, #241812)
        continue;
      } else if (lum < 0.23 && sat < 0.2) {
        // Charcoal sneakers / soles (#3a3834, #312f2c)
        nr = 0.11;
        ng = 0.12;
        nb = 0.15;
      } else if (r - b > 0.085 && lum < 0.38) {
        // Jacket / coat swatches (#6a5240, #5f4a3a, #46362a, #3b3028) -> Vice Rio ocean-teal blazer
        const shade = 0.62 + lum * 1.15;
        nr = 0.08 * shade;
        ng = 0.56 * shade;
        nb = 0.68 * shade;
      } else {
        // Grey-taupe cap/hat swatches (#6a625a, #5d564f) -> sleek dark charcoal street cap
        const shade = 0.48 + lum * 0.45;
        nr = 0.17 * shade;
        ng = 0.19 * shade;
        nb = 0.23 * shade;
      }
    } else if (variant === 'pmvr') {
      // PMVR Rio tactical navy uniform + pale steel shirt + brass badge accents
      if (lum > 0.72 && sat < 0.22) {
        nr = 0.78;
        ng = 0.84;
        nb = 0.9;
      } else if (r > 0.65 && g > 0.45 && b < 0.35 && sat > 0.38) {
        // Golden buckle / badge
        nr = 0.92;
        ng = 0.75;
        nb = 0.24;
      } else if (r > 0.1 && g < 0.22 && b < 0.16 && r > g * 1.35) {
        continue;
      } else if (lum < 0.23 && sat < 0.2) {
        // Boots / belt
        nr = 0.1;
        ng = 0.12;
        nb = 0.16;
      } else {
        // Trenchcoat / hat / trousers -> deep PMVR navy slate
        const shade = 0.45 + lum * 0.65;
        nr = 0.12 * shade;
        ng = 0.21 * shade;
        nb = 0.38 * shade;
      }
    } else {
      // CEO Roberto Valenca: charcoal tailored coat + crisp white shirt + burgundy tie
      if (lum > 0.72 && sat < 0.24) {
        nr = 0.93;
        ng = 0.93;
        nb = 0.95;
      } else if (r > 0.34 && g < 0.22 && b < 0.22) {
        nr = 0.58;
        ng = 0.12;
        nb = 0.18;
      } else if (r > 0.1 && g < 0.22 && b < 0.16 && r > g * 1.35) {
        continue;
      } else {
        const shade = 0.25 + lum * 0.55;
        nr = 0.16 * shade;
        ng = 0.17 * shade;
        nb = 0.2 * shade;
      }
    }

    data[i] = Math.min(255, Math.max(0, Math.round(nr * 255)));
    data[i + 1] = Math.min(255, Math.max(0, Math.round(ng * 255)));
    data[i + 2] = Math.min(255, Math.max(0, Math.round(nb * 255)));
  }

  ctx.putImageData(imageData, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = sourceMap.flipY;
  tex.minFilter = sourceMap.minFilter;
  tex.magFilter = sourceMap.magFilter;
  tex.wrapS = sourceMap.wrapS;
  tex.wrapT = sourceMap.wrapT;
  tex.needsUpdate = true;
  return tex;
}

export class GlbCharacterController {
  readonly root: THREE.Group;
  readonly modelId: string;
  readonly pack: CharacterPack;

  private readonly pivot: THREE.Group;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly clipNames: ReadonlySet<string>;
  private readonly morphMeshes: THREE.SkinnedMesh[] = [];
  private readonly skinnedMeshes: THREE.SkinnedMesh[] = [];
  private readonly onDisposeCallback: () => void;
  private readonly rightArmBone: THREE.Object3D | null;
  private readonly rightForeArmBone: THREE.Object3D | null;
  private readonly rightHandBone: THREE.Object3D | null;
  private readonly headBone: THREE.Object3D | null;
  private readonly aimArmQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 1.48, -0.08));
  private readonly aimForeArmQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.08, 0));

  private currentAction: THREE.AnimationAction | null = null;
  private currentClipName = '';
  private currentState: CanonicalAnimState = 'idle';
  private currentMood: FacialMood = 'neutral';
  private tiltKoActive = false;
  private koTiltProgress = 0;
  private aimActive = false;
  private aimBlend = 0;
  private oneShotLoopTimer = 0;
  private disposed = false;
  private shadowEnabled = true;

  constructor(
    template: LoadedTemplate,
    assignment: ModelAssignment,
    materialOverride: THREE.MeshStandardMaterial | null,
    onDisposeCallback: () => void,
  ) {
    this.modelId = template.modelId;
    this.pack = template.pack;
    this.clipNames = template.clipNames;
    this.onDisposeCallback = onDisposeCallback;

    this.root = new THREE.Group();
    this.root.name = `glb-char-${template.modelId}`;
    this.pivot = new THREE.Group();
    this.root.add(this.pivot);

    const cloned = SkeletonUtils.clone(template.scene);
    const scale =
      template.rawHeight > 0.1
        ? (assignment.targetHeight * assignment.scaleJitter) / template.rawHeight
        : assignment.scaleJitter;
    cloned.scale.setScalar(scale);
    cloned.position.y = -template.rawMinY * scale;

    cloned.traverse((obj) => {
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
        const sm = obj as THREE.SkinnedMesh;
        sm.frustumCulled = false;
        sm.castShadow = true;
        sm.receiveShadow = false;
        if (materialOverride) {
          sm.material = materialOverride;
        }
        this.skinnedMeshes.push(sm);
        if (sm.morphTargetDictionary && sm.morphTargetInfluences) {
          this.morphMeshes.push(sm);
        }
      } else if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.castShadow = true;
        m.receiveShadow = false;
        if (materialOverride) {
          m.material = materialOverride;
        }
      }
    });

    this.pivot.add(cloned);
    this.rightArmBone =
      cloned.getObjectByName('mixamorig:RightArm') ??
      cloned.getObjectByName('upperArm_R') ??
      null;
    this.rightForeArmBone =
      cloned.getObjectByName('mixamorig:RightForeArm') ??
      cloned.getObjectByName('lowerArm_R') ??
      null;
    this.rightHandBone =
      cloned.getObjectByName('mixamorig:RightHand') ??
      cloned.getObjectByName('hand_R') ??
      null;
    this.headBone =
      cloned.getObjectByName('mixamorig:Head') ??
      cloned.getObjectByName('head') ??
      null;

    // Subtle bespoke styling for the customized protagonist character model
    if (assignment.variant === 'protagonist' && this.headBone) {
      const shadesGeo = new THREE.BoxGeometry(0.18, 0.045, 0.03);
      const shadesMat = new THREE.MeshStandardMaterial({
        color: '#11151d',
        roughness: 0.16,
        metalness: 0.82,
      });
      const shades = new THREE.Mesh(shadesGeo, shadesMat);
      shades.position.set(0, 0.075, 0.105);
      shades.name = 'protagonist-shades';
      this.headBone.add(shades);

      const frameGeo = new THREE.BoxGeometry(0.19, 0.012, 0.034);
      const goldMat = new THREE.MeshStandardMaterial({
        color: '#f2c14e',
        roughness: 0.25,
        metalness: 0.9,
      });
      const brow = new THREE.Mesh(frameGeo, goldMat);
      brow.position.set(0, 0.098, 0.105);
      this.headBone.add(brow);
    }

    this.mixer = new THREE.AnimationMixer(cloned);
    for (const clip of template.clips) {
      this.actions.set(clip.name, this.mixer.clipAction(clip));
    }

    this.setState('idle', 0, 'neutral', true);
    // Randomize starting phase slightly for crowds (keep protagonist deterministic!)
    const phaseOffset = assignment.variant === 'protagonist' ? 0 : Math.random() * 1.8;
    this.mixer.update(phaseOffset);
  }

  getRightHandBone(): THREE.Object3D | null {
    return this.rightHandBone;
  }

  getHeadBone(): THREE.Object3D | null {
    return this.headBone;
  }

  setAimPose(active: boolean): void {
    this.aimActive = active;
  }

  setCastShadow(enabled: boolean): void {
    if (this.shadowEnabled === enabled || this.disposed) return;
    this.shadowEnabled = enabled;
    for (const sm of this.skinnedMeshes) {
      sm.castShadow = enabled;
    }
  }

  setState(
    state: CanonicalAnimState,
    speedMps = 0,
    mood?: FacialMood,
    instant = false,
  ): void {
    if (this.disposed) return;
    this.currentState = state;
    if (mood !== undefined) {
      this.currentMood = mood;
    } else {
      this.currentMood = inferMoodFromState(state);
    }

    const resolved = resolveClipForState(this.pack, state, this.clipNames);
    this.tiltKoActive = resolved.tiltKoFallback;
    const nextAction = this.actions.get(resolved.clip) ?? this.actions.values().next().value ?? null;
    if (!nextAction) return;

    const timeScale = computeAnimTimeScale(this.pack, state, speedMps);
    nextAction.setEffectiveTimeScale(timeScale);

    if (resolved.clip !== this.currentClipName || !this.currentAction) {
      // Stop any stale fading actions so rapid transitions never get stuck at partial weight!
      for (const action of this.actions.values()) {
        if (action !== this.currentAction && action !== nextAction && action.isRunning()) {
          action.stop();
        }
      }

      nextAction.enabled = true;
      nextAction.setEffectiveWeight(1);
      if (resolved.loopOnce) {
        nextAction.setLoop(THREE.LoopOnce, 1);
        nextAction.clampWhenFinished = true;
        nextAction.reset();
        this.oneShotLoopTimer = 0;
      } else {
        nextAction.setLoop(THREE.LoopRepeat, Infinity);
        nextAction.clampWhenFinished = false;
        if (!nextAction.isRunning()) {
          nextAction.reset();
        }
      }

      if (this.currentAction && !instant && this.currentAction !== nextAction) {
        const fadeDur = state === 'ko' ? 0.14 : 0.18;
        nextAction.play();
        this.currentAction.crossFadeTo(nextAction, fadeDur, false);
      } else {
        this.currentAction?.stop();
        nextAction.setEffectiveWeight(1);
        nextAction.play();
      }
      this.currentAction = nextAction;
      this.currentClipName = resolved.clip;
    } else if (!nextAction.isRunning()) {
      // Recover gracefully if an action stopped unexpectedly
      nextAction.enabled = true;
      nextAction.setEffectiveWeight(1);
      nextAction.reset().play();
    }
  }

  update(dt: number, elapsed: number): void {
    if (this.disposed || dt <= 0) return;
    const clampedDt = dt > 0.25 ? 0.25 : dt;
    this.mixer.update(clampedDt);

    // Repeat one-shot punch_jab cleanly while holding combat state on Poly Molly
    if (this.pack === 'polymolly' && this.currentState === 'combat' && this.currentAction) {
      this.oneShotLoopTimer += clampedDt;
      if (this.oneShotLoopTimer > 0.85) {
        this.oneShotLoopTimer = 0;
        this.currentAction.reset();
        this.currentAction.play();
      }
    }

    // Smoothly blend right arm forward to shoulder height while aiming a firearm
    const targetAim = this.aimActive ? 1 : 0;
    if (this.aimBlend !== targetAim) {
      const rate = targetAim > this.aimBlend ? 12.0 : 9.0;
      const step = clampedDt * rate;
      this.aimBlend =
        targetAim > this.aimBlend
          ? Math.min(1, this.aimBlend + step)
          : Math.max(0, this.aimBlend - step);
    }
    if (this.aimBlend > 0.01 && this.rightArmBone) {
      this.rightArmBone.quaternion.slerp(this.aimArmQuat, this.aimBlend);
      if (this.rightForeArmBone) {
        this.rightForeArmBone.quaternion.slerp(this.aimForeArmQuat, this.aimBlend);
      }
    }

    // Smooth KO fall fallback for kkyqr rigs (which do not ship a dedicated death clip)
    const targetKo = this.tiltKoActive ? 1 : 0;
    if (this.koTiltProgress !== targetKo) {
      const rate = targetKo > this.koTiltProgress ? 6.5 : 4.5;
      const step = clampedDt * rate;
      this.koTiltProgress =
        targetKo > this.koTiltProgress
          ? Math.min(1, this.koTiltProgress + step)
          : Math.max(0, this.koTiltProgress - step);
      const ease = 1 - (1 - this.koTiltProgress) * (1 - this.koTiltProgress);
      this.pivot.rotation.x = -Math.PI * 0.48 * ease;
      this.pivot.position.y = 0.16 * ease;
    }

    // Animate kkyqr 4 facial morph targets (boca, sorriso, sobrancelha, franze)
    if (this.morphMeshes.length > 0) {
      let boca = 0;
      let sorriso = 0;
      let sobrancelha = 0;
      let franze = 0;

      switch (this.currentMood) {
        case 'talk': {
          boca = Math.max(0, Math.sin(elapsed * 11.5) * 0.55 + Math.sin(elapsed * 6.3) * 0.25);
          sobrancelha = Math.max(0, Math.sin(elapsed * 3.1) * 0.35);
          sorriso = 0.22;
          break;
        }
        case 'happy':
          sorriso = 0.85;
          sobrancelha = 0.2;
          break;
        case 'angry':
          franze = 0.9;
          boca = this.currentState === 'combat' ? 0.35 : 0.12;
          break;
        case 'surprised':
          sobrancelha = 0.85;
          boca = 0.55;
          break;
        case 'alert':
          franze = 0.4;
          sobrancelha = 0.45;
          break;
        case 'neutral':
        default:
          // Subtle warm micro-smile in idle
          sorriso = 0.14;
          break;
      }

      for (const sm of this.morphMeshes) {
        const dict = sm.morphTargetDictionary!;
        const infl = sm.morphTargetInfluences!;
        if (dict.boca !== undefined) infl[dict.boca] = boca;
        if (dict.sorriso !== undefined) infl[dict.sorriso] = sorriso;
        if (dict.sobrancelha !== undefined) infl[dict.sobrancelha] = sobrancelha;
        if (dict.franze !== undefined) infl[dict.franze] = franze;
      }
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
    this.actions.clear();
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    this.onDisposeCallback();
  }
}

function inferMoodFromState(state: CanonicalAnimState): FacialMood {
  switch (state) {
    case 'talk':
      return 'talk';
    case 'wave':
      return 'happy';
    case 'threaten':
    case 'combat':
      return 'angry';
    case 'react':
    case 'run':
      return 'surprised';
    case 'ko':
      return 'surprised';
    default:
      return 'neutral';
  }
}

export class CharacterModelLibrary {
  private readonly loader = new GLTFLoader();
  private readonly templates = new Map<string, LoadedTemplate>();
  private readonly inFlight = new Map<string, Promise<LoadedTemplate | null>>();
  private readonly failed = new Set<string>();
  private readonly queue: PendingRequest[] = [];
  private activeLoads = 0;
  private activeInstances = 0;
  private disposed = false;

  requestInstance(
    assignment: ModelAssignment,
    onReady: (controller: GlbCharacterController) => void,
    priority = false,
  ): () => void {
    if (this.disposed || this.failed.has(assignment.modelId)) {
      return () => {};
    }

    const cached = this.templates.get(assignment.modelId);
    if (cached) {
      const controller = this.instantiate(cached, assignment);
      onReady(controller);
      return () => controller.dispose();
    }

    const req: PendingRequest = { assignment, onReady, priority, cancelled: false };
    if (priority) {
      // Insert ahead of non-priority requests while keeping relative order
      const firstNormal = this.queue.findIndex((item) => !item.priority);
      if (firstNormal === -1) this.queue.push(req);
      else this.queue.splice(firstNormal, 0, req);
    } else {
      this.queue.push(req);
    }

    this.pumpQueue();
    return () => {
      req.cancelled = true;
    };
  }

  getStats(): CharacterModelStats {
    let queued = 0;
    for (const q of this.queue) {
      if (!q.cancelled) queued += 1;
    }
    return {
      loadedUnique: this.templates.size,
      activeInstances: this.activeInstances,
      queued: queued + this.activeLoads,
      failed: this.failed.size,
    };
  }

  private pumpQueue(): void {
    if (this.disposed) return;

    // Immediately satisfy any queued requests whose template finished loading
    for (let i = this.queue.length - 1; i >= 0; i -= 1) {
      const req = this.queue[i];
      if (req.cancelled) {
        this.queue.splice(i, 1);
        continue;
      }
      const cached = this.templates.get(req.assignment.modelId);
      if (cached) {
        this.queue.splice(i, 1);
        const controller = this.instantiate(cached, req.assignment);
        req.onReady(controller);
      } else if (this.failed.has(req.assignment.modelId)) {
        this.queue.splice(i, 1);
      }
    }

    while (this.activeLoads < MAX_CONCURRENT_LOADS && this.queue.length > 0) {
      const nextIdx = this.queue.findIndex(
        (req) => !req.cancelled && !this.inFlight.has(req.assignment.modelId),
      );
      if (nextIdx === -1) break;
      const req = this.queue[nextIdx];
      this.startLoad(req.assignment);
    }
  }

  private startLoad(assignment: ModelAssignment): void {
    const { modelId, pack, relativePath } = assignment;
    if (this.inFlight.has(modelId) || this.templates.has(modelId) || this.failed.has(modelId)) {
      return;
    }

    this.activeLoads += 1;
    const url = resolveAssetUrl(relativePath);
    const promise = this.loader
      .loadAsync(url)
      .then((gltf) => this.finalizeTemplate(modelId, pack, gltf))
      .catch(() => {
        this.failed.add(modelId);
        return null;
      })
      .finally(() => {
        this.inFlight.delete(modelId);
        this.activeLoads = Math.max(0, this.activeLoads - 1);
        this.pumpQueue();
      });

    this.inFlight.set(modelId, promise);
  }

  private finalizeTemplate(modelId: string, pack: CharacterPack, gltf: GLTF): LoadedTemplate | null {
    if (this.disposed) {
      this.disposeObject(gltf.scene);
      return null;
    }

    const scene = gltf.scene;
    let baseMaterial: THREE.MeshStandardMaterial | null = null;
    const ownedMaterials: THREE.Material[] = [];
    const ownedTextures: THREE.Texture[] = [];
    const seenMats = new Set<THREE.Material>();

    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat || seenMats.has(mat)) continue;
        seenMats.add(mat);
        ownedMaterials.push(mat);
        if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const std = mat as THREE.MeshStandardMaterial;
          std.roughness = Math.max(std.roughness, 0.85);
          std.metalness = 0;
          std.envMapIntensity = 0.22;
          if (std.map) {
            std.map.colorSpace = THREE.SRGBColorSpace;
            if (pack === 'kkyqr') {
              std.map.magFilter = THREE.NearestFilter;
              std.map.minFilter = THREE.NearestMipmapLinearFilter;
            }
            std.map.needsUpdate = true;
            ownedTextures.push(std.map);
          }
          if (!baseMaterial) baseMaterial = std;
        }
      }
    });

    scene.updateMatrixWorld(true);
    _tmpBox.setFromObject(scene);
    _tmpBox.getSize(_tmpSize);
    const rawHeight = _tmpSize.y > 0.05 ? _tmpSize.y : 1.75;
    const rawMinY = Number.isFinite(_tmpBox.min.y) ? _tmpBox.min.y : 0;

    const clips = gltf.animations ?? [];
    const clipNames = new Set(clips.map((c) => c.name));

    const template: LoadedTemplate = {
      modelId,
      pack,
      scene,
      clips,
      clipNames,
      rawHeight,
      rawMinY,
      baseMaterial,
      variantMaterials: new Map(),
      ownedTextures,
      ownedMaterials,
    };
    this.templates.set(modelId, template);
    return template;
  }

  private resolveVariantMaterial(
    template: LoadedTemplate,
    variant?: PolymollyVariant,
  ): THREE.MeshStandardMaterial | null {
    if (template.pack !== 'polymolly' || !variant || variant === 'detective') {
      return null;
    }
    const existing = template.variantMaterials.get(variant);
    if (existing) return existing;
    if (!template.baseMaterial || !template.baseMaterial.map) return null;

    const recolored = buildPolymollyRecolorTexture(template.baseMaterial.map, variant);
    if (!recolored) return null;
    const mat = template.baseMaterial.clone();
    mat.map = recolored;
    mat.roughness = 0.86;
    mat.metalness = 0;
    mat.envMapIntensity = 0.22;
    mat.needsUpdate = true;

    template.variantMaterials.set(variant, mat);
    template.ownedTextures.push(recolored);
    template.ownedMaterials.push(mat);
    return mat;
  }

  private instantiate(template: LoadedTemplate, assignment: ModelAssignment): GlbCharacterController {
    this.activeInstances += 1;
    const matOverride = this.resolveVariantMaterial(template, assignment.variant);
    return new GlbCharacterController(template, assignment, matOverride, () => {
      this.activeInstances = Math.max(0, this.activeInstances - 1);
    });
  }

  private disposeObject(root: THREE.Object3D): void {
    const geos = new Set<THREE.BufferGeometry>();
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && m.geometry) geos.add(m.geometry);
    });
    for (const g of geos) g.dispose();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const req of this.queue) req.cancelled = true;
    this.queue.length = 0;
    this.inFlight.clear();

    for (const tpl of this.templates.values()) {
      this.disposeObject(tpl.scene);
      for (const tex of tpl.ownedTextures) tex.dispose();
      for (const mat of tpl.ownedMaterials) mat.dispose();
    }
    this.templates.clear();
    this.failed.clear();
    this.activeInstances = 0;
    this.activeLoads = 0;
  }
}
