import * as THREE from 'three';
import type { GraphicsQuality, TimeOfDayPreset } from '../core/types';

export const HORIZON_COLOR = 0xefd3b5;

export interface TimePalette {
  zenith: number;
  mid: number;
  horizon: number;
  sunGlow: number;
  sunColor: number;
  sunIntensity: number;
  sunOffset: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  nightFactor: number;
}

export const TIME_CYCLE_ORDER: readonly TimeOfDayPreset[] = [
  'dawn',
  'noon',
  'afternoon',
  'sunset',
  'night',
];

const TIME_PALETTES: Record<TimeOfDayPreset, TimePalette> = {
  dawn: {
    zenith: 0x264e85,
    mid: 0x8ea9d4,
    horizon: 0xf6c9a4,
    sunGlow: 0xffd5aa,
    sunColor: 0xffcfa1,
    sunIntensity: 2.15,
    sunOffset: [96, 36, 44],
    hemiSky: 0x99b8e6,
    hemiGround: 0x73594a,
    hemiIntensity: 0.7,
    rimColor: 0x7aaee0,
    rimIntensity: 0.56,
    nightFactor: 0.18,
  },
  noon: {
    zenith: 0x1462b8,
    mid: 0x5aaee8,
    horizon: 0xdcecf8,
    sunGlow: 0xfff6dc,
    sunColor: 0xfff4d6,
    sunIntensity: 2.95,
    sunOffset: [42, 94, 36],
    hemiSky: 0x8fd0ff,
    hemiGround: 0x8f7d65,
    hemiIntensity: 0.86,
    rimColor: 0x99d1ff,
    rimIntensity: 0.58,
    nightFactor: 0.0,
  },
  afternoon: {
    zenith: 0x1b69b2,
    mid: 0x5faed9,
    horizon: HORIZON_COLOR,
    sunGlow: 0xffe0aa,
    sunColor: 0xffd699,
    sunIntensity: 2.75,
    sunOffset: [72, 54, 48],
    hemiSky: 0x7cc5f2,
    hemiGround: 0x8f6749,
    hemiIntensity: 0.74,
    rimColor: 0x7ec2ff,
    rimIntensity: 0.64,
    nightFactor: 0.04,
  },
  sunset: {
    zenith: 0x222f68,
    mid: 0x9e5372,
    horizon: 0xf29f6d,
    sunGlow: 0xffb870,
    sunColor: 0xffa866,
    sunIntensity: 2.15,
    sunOffset: [-88, 28, 52],
    hemiSky: 0xd48da0,
    hemiGround: 0x593d38,
    hemiIntensity: 0.62,
    rimColor: 0x6f9be0,
    rimIntensity: 0.58,
    nightFactor: 0.52,
  },
  night: {
    zenith: 0x050b1c,
    mid: 0x0c1a38,
    horizon: 0x162b50,
    sunGlow: 0x9ec4ff,
    sunColor: 0x82aef0,
    sunIntensity: 0.34,
    sunOffset: [-24, 34, -96],
    hemiSky: 0x2c4b82,
    hemiGround: 0x111522,
    hemiIntensity: 0.26,
    rimColor: 0x4f82cf,
    rimIntensity: 0.24,
    nightFactor: 1.0,
  },
};

export interface LightingStepResult {
  preset: TimeOfDayPreset;
  nightFactor: number;
  sunDir: THREE.Vector3;
}

export interface LightingRig {
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  skyDome: THREE.Mesh;
  updateFocus: (x: number, z: number, elapsed?: number) => void;
  step: (dt: number, x: number, z: number, elapsed: number) => LightingStepResult;
  setQuality: (quality: GraphicsQuality, isSoftwareGl: boolean) => void;
  setTimeOfDay: (preset: TimeOfDayPreset, instant?: boolean) => void;
  getTimeOfDay: () => TimeOfDayPreset;
  getNightFactor: () => number;
  getSunDirection: () => THREE.Vector3;
  setAutoCycle: (enabled: boolean) => void;
  isAutoCycle: () => boolean;
  dispose: () => void;
}

const _cZenith = new THREE.Color();
const _cMid = new THREE.Color();
const _cHorizon = new THREE.Color();
const _cGlow = new THREE.Color();
const _cSun = new THREE.Color();
const _cHemiSky = new THREE.Color();
const _cHemiGround = new THREE.Color();
const _cRim = new THREE.Color();
const _targetSunOffset = new THREE.Vector3();

/** Seconds spent per period when automatic day/night cycle is enabled (6 min full day). */
const AUTO_CYCLE_PERIOD_SEC = 72;

/**
 * Sets up a dynamic Rio 3-point lighting rig with 5 smooth day/night periods,
 * optional automatic cycle, twinkling starfield + moon disc at night,
 * texel-snapped directional shadows, horizon-matched fog, and procedural sky dome.
 */
export function createLighting(scene: THREE.Scene): LightingRig {
  scene.background = new THREE.Color(HORIZON_COLOR);
  scene.fog = new THREE.Fog(HORIZON_COLOR, 260, 680);

  const hemiLight = new THREE.HemisphereLight(0x7cc5f2, 0x8f6749, 0.74);
  hemiLight.position.set(0, 70, 0);
  scene.add(hemiLight);

  const sunOffset = new THREE.Vector3(72, 54, 48);
  const sunLight = new THREE.DirectionalLight(0xffd699, 2.75);
  sunLight.position.copy(sunOffset);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);

  const frustum = 58;
  sunLight.shadow.camera.left = -frustum;
  sunLight.shadow.camera.right = frustum;
  sunLight.shadow.camera.top = frustum;
  sunLight.shadow.camera.bottom = -frustum;
  sunLight.shadow.camera.near = 12;
  sunLight.shadow.camera.far = 220;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const rimLight = new THREE.DirectionalLight(0x7ec2ff, 0.64);
  rimLight.position.set(-64, 30, -68);
  rimLight.castShadow = false;
  scene.add(rimLight);

  const skyGeo = new THREE.SphereGeometry(24, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x1b69b2) },
      uMid: { value: new THREE.Color(0x5faed9) },
      uHorizon: { value: new THREE.Color(HORIZON_COLOR) },
      uSunGlow: { value: new THREE.Color(0xffe0aa) },
      uSunDir: { value: sunOffset.clone().normalize() },
      uNightFactor: { value: 0.04 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        vec3 rotView = mat3(viewMatrix) * position;
        gl_Position = projectionMatrix * vec4(rotView, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunGlow;
      uniform vec3 uSunDir;
      uniform float uNightFactor;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.26, h));
        col = mix(col, uZenith, smoothstep(0.22, 0.82, h));

        // Twinkling tropical starfield at dusk/night
        if (uNightFactor > 0.22 && h > 0.05) {
          float starVis = smoothstep(0.22, 0.8, uNightFactor) * smoothstep(0.05, 0.24, h);
          vec2 starUv = floor(d.xz / (h + 0.16) * 112.0);
          float rnd = hash(starUv);
          if (rnd > 0.986) {
            float twinkle = 0.62 + 0.38 * sin(uTime * (2.5 + fract(rnd * 91.7) * 4.5) + rnd * 120.0);
            float bright = smoothstep(0.986, 0.9985, rnd) * twinkle * starVis;
            col += mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.95, 0.82), fract(rnd * 37.3)) * bright * 1.45;
          }
        }

        if (h > 0.05) {
          vec2 uv = d.xz / (h + 0.18) * 1.15 + vec2(uTime * 0.006, uTime * 0.002);
          float n = noise(uv) * 0.65 + noise(uv * 2.2 + 4.1) * 0.35;
          float cloud = smoothstep(0.55, 0.8, n) * smoothstep(0.05, 0.22, h) * smoothstep(0.88, 0.45, h);
          vec3 cloudCol = mix(uHorizon, uSunGlow, 0.45);
          col = mix(col, cloudCol, cloud * mix(0.42, 0.16, uNightFactor));
        }

        // Sun (day) smoothly morphing into crisp silver moon disc (night)
        float sunAmt = max(dot(d, uSunDir), 0.0);
        col += uSunGlow * pow(sunAmt, mix(14.0, 22.0, uNightFactor)) * mix(0.32, 0.3, uNightFactor);
        vec3 discCol = mix(vec3(1.0, 0.96, 0.86), vec3(0.92, 0.96, 1.0), uNightFactor);
        float disc = smoothstep(mix(0.996, 0.9972, uNightFactor), mix(0.999, 0.9988, uNightFactor), sunAmt);
        col += discCol * disc * mix(0.85, 1.15, uNightFactor);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -1000;
  scene.add(skyDome);

  let texelWorld = (frustum * 2) / 1024;
  let currentPreset: TimeOfDayPreset = 'afternoon';
  let currentNightFactor = TIME_PALETTES.afternoon.nightFactor;
  let autoCycle = false;
  let autoCycleTimer = 0;

  const applyInstant = (preset: TimeOfDayPreset) => {
    const p = TIME_PALETTES[preset];
    skyMat.uniforms.uZenith.value.setHex(p.zenith);
    skyMat.uniforms.uMid.value.setHex(p.mid);
    skyMat.uniforms.uHorizon.value.setHex(p.horizon);
    skyMat.uniforms.uSunGlow.value.setHex(p.sunGlow);
    sunOffset.set(p.sunOffset[0], p.sunOffset[1], p.sunOffset[2]);
    skyMat.uniforms.uSunDir.value.copy(sunOffset).normalize();

    sunLight.color.setHex(p.sunColor);
    sunLight.intensity = p.sunIntensity;
    hemiLight.color.setHex(p.hemiSky);
    hemiLight.groundColor.setHex(p.hemiGround);
    hemiLight.intensity = p.hemiIntensity;
    rimLight.color.setHex(p.rimColor);
    rimLight.intensity = p.rimIntensity;

    currentNightFactor = p.nightFactor;
    skyMat.uniforms.uNightFactor.value = currentNightFactor;
    scene.environmentIntensity = THREE.MathUtils.lerp(0.28, 0.03, currentNightFactor);

    (scene.background as THREE.Color).setHex(p.horizon);
    (scene.fog as THREE.Fog).color.setHex(p.horizon);
  };

  const setTimeOfDay = (preset: TimeOfDayPreset, instant = true) => {
    const validPreset = TIME_PALETTES[preset] ? preset : 'afternoon';
    currentPreset = validPreset;
    autoCycleTimer = 0;
    if (instant) {
      applyInstant(validPreset);
    }
  };

  const updateFocus = (x: number, z: number, elapsed = 0) => {
    const snappedX = Math.round(x / texelWorld) * texelWorld;
    const snappedZ = Math.round(z / texelWorld) * texelWorld;
    sunLight.target.position.set(snappedX, 0, snappedZ);
    sunLight.position.set(snappedX + sunOffset.x, sunOffset.y, snappedZ + sunOffset.z);
    skyDome.position.set(x, 0, z);
    skyMat.uniforms.uTime.value = elapsed;
  };

  const step = (dt: number, x: number, z: number, elapsed: number): LightingStepResult => {
    if (autoCycle && dt > 0) {
      autoCycleTimer += dt;
      if (autoCycleTimer >= AUTO_CYCLE_PERIOD_SEC) {
        autoCycleTimer -= AUTO_CYCLE_PERIOD_SEC;
        const idx = TIME_CYCLE_ORDER.indexOf(currentPreset);
        currentPreset = TIME_CYCLE_ORDER[(idx + 1) % TIME_CYCLE_ORDER.length];
      }
    }

    const p = TIME_PALETTES[currentPreset];
    const alpha = dt > 0 ? 1 - Math.exp(-dt * 2.4) : 1;
    if (alpha < 0.999) {
      skyMat.uniforms.uZenith.value.lerp(_cZenith.setHex(p.zenith), alpha);
      skyMat.uniforms.uMid.value.lerp(_cMid.setHex(p.mid), alpha);
      skyMat.uniforms.uHorizon.value.lerp(_cHorizon.setHex(p.horizon), alpha);
      skyMat.uniforms.uSunGlow.value.lerp(_cGlow.setHex(p.sunGlow), alpha);
      sunOffset.lerp(_targetSunOffset.set(p.sunOffset[0], p.sunOffset[1], p.sunOffset[2]), alpha);
      skyMat.uniforms.uSunDir.value.copy(sunOffset).normalize();

      sunLight.color.lerp(_cSun.setHex(p.sunColor), alpha);
      sunLight.intensity += (p.sunIntensity - sunLight.intensity) * alpha;
      hemiLight.color.lerp(_cHemiSky.setHex(p.hemiSky), alpha);
      hemiLight.groundColor.lerp(_cHemiGround.setHex(p.hemiGround), alpha);
      hemiLight.intensity += (p.hemiIntensity - hemiLight.intensity) * alpha;
      rimLight.color.lerp(_cRim.setHex(p.rimColor), alpha);
      rimLight.intensity += (p.rimIntensity - rimLight.intensity) * alpha;

      currentNightFactor += (p.nightFactor - currentNightFactor) * alpha;
      skyMat.uniforms.uNightFactor.value = currentNightFactor;
      scene.environmentIntensity = THREE.MathUtils.lerp(0.28, 0.03, currentNightFactor);

      (scene.background as THREE.Color).copy(skyMat.uniforms.uHorizon.value);
      (scene.fog as THREE.Fog).color.copy(skyMat.uniforms.uHorizon.value);
    }

    updateFocus(x, z, elapsed);
    return {
      preset: currentPreset,
      nightFactor: currentNightFactor,
      sunDir: skyMat.uniforms.uSunDir.value,
    };
  };

  return {
    sunLight,
    hemiLight,
    rimLight,
    skyDome,
    updateFocus,
    step,
    setQuality: (quality: GraphicsQuality, isSoftwareGl: boolean) => {
      const fog = scene.fog as THREE.Fog;
      if (quality === 'low') {
        fog.near = 170;
        fog.far = 420;
      } else if (quality === 'medium') {
        fog.near = 260;
        fog.far = 680;
      } else {
        fog.near = 380;
        fog.far = 980;
      }
      if (!isSoftwareGl) {
        const size = quality === 'low' ? 512 : quality === 'high' ? 2048 : 1024;
        if (sunLight.shadow.mapSize.x !== size) {
          sunLight.shadow.mapSize.set(size, size);
          sunLight.shadow.map?.dispose();
          sunLight.shadow.map = null;
          texelWorld = (frustum * 2) / size;
        }
      }
    },
    setTimeOfDay,
    getTimeOfDay: () => currentPreset,
    getNightFactor: () => currentNightFactor,
    getSunDirection: () => skyMat.uniforms.uSunDir.value,
    setAutoCycle: (enabled: boolean) => {
      autoCycle = enabled;
      autoCycleTimer = 0;
    },
    isAutoCycle: () => autoCycle,
    dispose: () => {
      skyGeo.dispose();
      skyMat.dispose();
      scene.remove(skyDome, sunLight, sunLight.target, hemiLight, rimLight);
    },
  };
}
