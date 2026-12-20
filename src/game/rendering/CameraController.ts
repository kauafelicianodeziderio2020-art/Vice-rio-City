import * as THREE from 'three';
import type { IntroSample } from '../core/introSequence';
import type { CameraMode } from '../core/types';
import { groundHeightAt } from '../world/Terrain';
import {
  CAMERA_ZOOM_PRESETS,
  cameraYawBehind,
  computeCameraProfile,
  cycleZoomPreset,
  normalizeAngle,
  stepAutoAlignYaw,
} from './CameraMath';

const _anchor = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();

export interface FollowCameraParams {
  dt: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  facingYaw: number;
  moveX: number;
  moveZ: number;
  mode: CameraMode;
  occluders: readonly THREE.Object3D[];
  raycastWall2D?: (x1: number, z1: number, x2: number, z2: number) => number | null;
}

/**
 * GTA-style third-person 3D chase camera with:
 * - Low, grounded street-level perspective framing the protagonist in the lower-center third
 * - Gentle automatic yaw follow when steering/driving (without dizzying reverse spins)
 * - Smooth manual mouse-drag orbit & pitch override with automatic return cooldown
 * - Dual profiles for `onFoot` and `driving` (FOV kick + speed pull-back)
 * - Three-ray occlusion pull-in + ground-elevation clearance (never clips through walls)
 * - Seamless live-world `intro` and `title` camera choreography
 */
export class CameraController {
  public readonly camera: THREE.PerspectiveCamera;
  public yaw = 0; // 0 = camera south (+Z) looking north (-Z)

  private pitchOffsetDeg = 0;
  private zoomNormalized = CAMERA_ZOOM_PRESETS[0]; // Default 0.06 (~4.6m, 9° — GTA V close follow)
  private targetZoom = CAMERA_ZOOM_PRESETS[0];
  private manualCooldown = 0;
  private recenterYaw: number | null = null;
  private currentFov = 56;
  private currentDist = 4.6;
  private readonly currentTarget = new THREE.Vector3(14.5, 5.4, -18.5);
  private readonly currentPos = new THREE.Vector3(-16.5, 5.6, 17.5);
  private transitionTimer = 0;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(56, Math.max(0.2, aspect), 0.35, 760);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
  }

  public getZoom(): number {
    return this.targetZoom;
  }

  public adjustZoom(delta: number): number {
    this.targetZoom = THREE.MathUtils.clamp(this.targetZoom + delta, 0, 1);
    return this.targetZoom;
  }

  public cyclePreset(): number {
    this.targetZoom = cycleZoomPreset(this.targetZoom);
    return this.targetZoom;
  }

  public applyOrbitDrag(dx: number, dy: number, sensitivity = 1.0): void {
    if (dx === 0 && dy === 0) return;
    // Clamp extreme mouse spike deltas (e.g. first frame on pointer lock entry)
    const cdx = THREE.MathUtils.clamp(dx, -160, 160);
    const cdy = THREE.MathUtils.clamp(dy, -120, 120);
    this.yaw = normalizeAngle(this.yaw - cdx * 0.0044 * sensitivity);
    this.pitchOffsetDeg = THREE.MathUtils.clamp(this.pitchOffsetDeg + cdy * 0.13 * sensitivity, -10.5, 28);
    this.manualCooldown = 1.8;
    this.recenterYaw = null;
  }

  public recenterBehind(facingYaw: number): void {
    this.recenterYaw = cameraYawBehind(facingYaw);
    this.manualCooldown = 0;
  }

  public snapYawBehind(facingYaw: number): void {
    this.yaw = cameraYawBehind(facingYaw);
    this.pitchOffsetDeg = 0;
    this.manualCooldown = 0;
    this.recenterYaw = null;
  }

  public getLookDirectionXZ(): { x: number; z: number } {
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
  }

  public gentlyFacePoint(fromX: number, fromZ: number, toX: number, toZ: number, dt: number): void {
    const desiredYaw = cameraYawBehind(Math.atan2(toX - fromX, toZ - fromZ));
    const diff = normalizeAngle(desiredYaw - this.yaw);
    this.yaw = normalizeAngle(this.yaw + diff * (1 - Math.exp(-9.5 * dt)));
    this.manualCooldown = 0.5;
  }

  public resize(aspect: number): void {
    this.camera.aspect = Math.max(0.2, aspect);
    this.camera.updateProjectionMatrix();
  }

  public beginPlayTransition(facingYaw: number): void {
    this.snapYawBehind(facingYaw);
    this.transitionTimer = 0.72;
  }

  public setFar(far: number): void {
    if (Math.abs(this.camera.far - far) < 1) return;
    this.camera.far = far;
    this.camera.updateProjectionMatrix();
  }

  public snapToActor(
    x: number,
    y: number,
    z: number,
    facingYaw: number,
    mode: CameraMode = 'onFoot',
    occluders: readonly THREE.Object3D[] = [],
    raycastWall2D?: (x1: number, z1: number, x2: number, z2: number) => number | null,
  ): void {
    this.snapYawBehind(facingYaw);
    this.zoomNormalized = this.targetZoom;
    const profile = computeCameraProfile(mode, this.zoomNormalized, 0);
    this.currentDist = profile.distance;
    this.computePlayPose(x, y, z, 0, 0, profile, occluders, true, 0.016, raycastWall2D);
    this.currentTarget.copy(_desiredTarget);
    this.currentPos.copy(_desiredPos);
    this.setFovImmediate(profile.fov);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
    this.transitionTimer = 0;
  }

  /** Applies the current real-time 3D intro shot pose directly to the camera. */
  public applyIntroSample(sample: IntroSample): void {
    this.currentPos.set(sample.pos.x, sample.pos.y, sample.pos.z);
    this.currentTarget.set(sample.target.x, sample.target.y, sample.target.z);
    this.setFovImmediate(sample.fov);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
  }

  /**
   * Unobstructed 3/4 golden-hour panoramic title camera kept strictly clear of
   * boardwalk lamp poles and beach kiosk roofs. Frames Boteco do Zé Boleto,
   * Centro skyline, Morro do Pão de Queijo, moving traffic, and Caio on the
   * right two-thirds while leaving the left third calm for the title lockup.
   */
  public updateTitleTour(elapsed: number, dt: number, snap = false): void {
    const pan = Math.sin(elapsed * 0.16);
    _desiredPos.set(-14.5 + pan * 4.5, 6.2 + Math.cos(elapsed * 0.22) * 0.35, 17.0 + pan * 1.1);
    _desiredTarget.set(15.5 + pan * 4.0, 5.2, -18.5);

    this.setFovDamped(48, dt);

    if (snap) {
      this.currentPos.copy(_desiredPos);
      this.currentTarget.copy(_desiredTarget);
    } else {
      const k = 1 - Math.exp(-3.2 * dt);
      this.currentPos.lerp(_desiredPos, k);
      this.currentTarget.lerp(_desiredTarget, k);
    }
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
  }

  public updateFollow(params: FollowCameraParams): void {
    const { dt, x, y, z, vx, vz, facingYaw, moveX, moveZ, mode, occluders } = params;
    const speed = Math.hypot(vx, vz);

    this.zoomNormalized = THREE.MathUtils.damp(this.zoomNormalized, this.targetZoom, 10, dt);
    const profile = computeCameraProfile(mode, this.zoomNormalized, speed);

    if (this.manualCooldown > 0) {
      this.manualCooldown = Math.max(0, this.manualCooldown - dt);
    }

    if (this.recenterYaw !== null) {
      const diff = normalizeAngle(this.recenterYaw - this.yaw);
      this.yaw = normalizeAngle(this.yaw + diff * (1 - Math.exp(-10 * dt)));
      this.pitchOffsetDeg = THREE.MathUtils.damp(this.pitchOffsetDeg, 0, 8, dt);
      if (Math.abs(diff) < 0.015 && Math.abs(this.pitchOffsetDeg) < 0.2) {
        this.recenterYaw = null;
      }
    } else {
      this.yaw = stepAutoAlignYaw({
        currentYaw: this.yaw,
        actorFacingYaw: facingYaw,
        mode,
        moveX,
        moveZ,
        speed,
        manualCooldown: this.manualCooldown,
        rate: profile.autoAlignRate,
        dt,
      });
      if (this.manualCooldown === 0 && speed > 1.2) {
        this.pitchOffsetDeg = THREE.MathUtils.damp(this.pitchOffsetDeg, 0, 1.8, dt);
      }
    }

    this.computePlayPose(x, y, z, vx, vz, profile, occluders, false, dt, params.raycastWall2D);

    if (this.transitionTimer > 0) {
      this.transitionTimer = Math.max(0, this.transitionTimer - dt);
    }

    const posLambda = this.transitionTimer > 0 ? 5.8 : 11.5;
    const tgtLambda = this.transitionTimer > 0 ? 6.8 : 13.5;

    this.currentPos.lerp(_desiredPos, 1 - Math.exp(-posLambda * dt));
    this.currentTarget.lerp(_desiredTarget, 1 - Math.exp(-tgtLambda * dt));

    // Final safety floor check so damped arcs never dip under curbs or stairs.
    const floorY = groundHeightAt(this.currentPos.x, this.currentPos.z) + 0.55;
    if (this.currentPos.y < floorY) {
      this.currentPos.y = floorY;
    }

    this.setFovDamped(profile.fov, dt);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
  }

  private computePlayPose(
    x: number,
    y: number,
    z: number,
    vx: number,
    vz: number,
    profile: ReturnType<typeof computeCameraProfile>,
    occluders: readonly THREE.Object3D[],
    snap: boolean,
    dt = 0.016,
    raycastWall2D?: (x1: number, z1: number, x2: number, z2: number) => number | null,
  ): void {
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    _right.set(cosY, 0, -sinY);

    // Anchor at shoulder height (matches GTA V close-behind right-shoulder perspective)
    _anchor.set(
      x + _right.x * profile.shoulderOffset,
      y + profile.targetHeight,
      z + _right.z * profile.shoulderOffset,
    );

    // Look ahead slightly above shoulder height so street, traffic & sky read cleanly
    const forwardBias = 4.2;
    const lookAheadX = THREE.MathUtils.clamp(vx * profile.lookAheadScale, -2.6, 2.6);
    const lookAheadZ = THREE.MathUtils.clamp(vz * profile.lookAheadScale, -2.6, 2.6);
    _desiredTarget.set(
      _anchor.x - sinY * forwardBias + lookAheadX,
      _anchor.y + 0.14,
      _anchor.z - cosY * forwardBias + lookAheadZ,
    );

    const pitchDeg = THREE.MathUtils.clamp(profile.pitchDeg + this.pitchOffsetDeg, 2, 46);
    const pitchRad = THREE.MathUtils.degToRad(pitchDeg);
    const desiredDist = profile.distance;

    _rayDir.set(
      Math.cos(pitchRad) * sinY,
      Math.sin(pitchRad),
      Math.cos(pitchRad) * cosY,
    ).normalize();

    let safeDist = desiredDist;
    const minDist = 1.25;

    // Fast 2D AABB raycast occlusion fallback (catches interior walls and tight alley corners)
    if (raycastWall2D) {
      const endX = _anchor.x + _rayDir.x * (safeDist + 0.3);
      const endZ = _anchor.z + _rayDir.z * (safeDist + 0.3);
      const hitT = raycastWall2D(_anchor.x, _anchor.z, endX, endZ);
      if (hitT !== null) {
        const candidate = Math.max(minDist, hitT * (safeDist + 0.3) - 0.5);
        if (candidate < safeDist) safeDist = candidate;
      }
    }

    if (occluders.length > 0) {
      // Three-whisker raycast (center + slight left/right offsets) prevents wall-corner peeking.
      const offsets = [0, -0.34, 0.34];
      for (let i = 0; i < offsets.length; i++) {
        _rayOrigin.copy(_anchor).addScaledVector(_right, offsets[i]);
        _raycaster.set(_rayOrigin, _rayDir);
        _raycaster.near = 0.4;
        _raycaster.far = safeDist + 0.2;
        const hits = _raycaster.intersectObjects(occluders as THREE.Object3D[], false);
        if (hits.length > 0) {
          const candidate = Math.max(minDist, hits[0].distance - 0.48);
          if (candidate < safeDist) safeDist = candidate;
        }
      }
    }

    // Fast pull-in when hitting a wall, smooth graceful ease-out when clearing it.
    if (snap) {
      this.currentDist = safeDist;
    } else {
      const distRate = safeDist < this.currentDist ? 18 : 6.0;
      this.currentDist = THREE.MathUtils.damp(this.currentDist, safeDist, distRate, dt);
    }

    _desiredPos.copy(_anchor).addScaledVector(_rayDir, this.currentDist);

    const floorY = groundHeightAt(_desiredPos.x, _desiredPos.z) + 0.58;
    if (_desiredPos.y < floorY) {
      _desiredPos.y = floorY;
    }
  }

  private setFovImmediate(fov: number): void {
    if (Math.abs(this.currentFov - fov) < 0.05) return;
    this.currentFov = fov;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  private setFovDamped(fov: number, dt: number): void {
    const next = THREE.MathUtils.damp(this.currentFov, fov, 6.5, dt);
    if (Math.abs(next - this.camera.fov) > 0.08) {
      this.currentFov = next;
      this.camera.fov = next;
      this.camera.updateProjectionMatrix();
    } else {
      this.currentFov = next;
    }
  }
}
