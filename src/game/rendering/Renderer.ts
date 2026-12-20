import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function detectSoftwareGl(): { isSoftwareGl: boolean; rendererLabel: string } {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) {
      return { isSoftwareGl: true, rendererLabel: 'Software GL (fallback)' };
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoft = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return {
      isSoftwareGl: isSoft,
      rendererLabel: isSoft ? 'WebGL 2 · Software' : 'WebGL 2 · GPU',
    };
  } catch {
    return { isSoftwareGl: true, rendererLabel: 'WebGL 2 · Software' };
  }
}

export interface RendererBundle {
  renderer: THREE.WebGLRenderer;
  envTexture: THREE.Texture;
  isSoftwareGl: boolean;
  rendererLabel: string;
  maxAnisotropy: number;
  resize: (width: number, height: number) => void;
  setQuality: (quality: 'low' | 'medium' | 'high') => void;
  afterDraw: (cb: () => void) => number;
  dispose: () => void;
}

/**
 * Initializes the Three.js WebGL 2 renderer with ACES Filmic tone mapping,
 * sRGB output, RoomEnvironment IBL, and software-WebGL cost guards.
 * `isSoftwareGl` adjusts only rendering cost (AA, DPR, shadows, frame pacing),
 * never scene objects, lighting intensities, layout, or gameplay logic.
 */
export function createRenderer(
  container: HTMLElement,
  scene: THREE.Scene,
  onContextLost: (lost: boolean) => void,
): RendererBundle {
  const { isSoftwareGl, rendererLabel } = detectSoftwareGl();

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const width = Math.max(1, container.clientWidth || window.innerWidth);
  const height = Math.max(1, container.clientHeight || window.innerHeight);
  renderer.setSize(width, height, false);
  renderer.domElement.className = 'block w-full h-full';
  renderer.domElement.setAttribute('data-testid', 'vice-rio-canvas');
  renderer.domElement.tabIndex = 0;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const envRT = pmrem.fromScene(envScene, 0.04);
  const envTexture = envRT.texture;
  scene.environment = envTexture;
  scene.environmentIntensity = 0.28;
  pmrem.dispose();
  envScene.dispose();

  const handleLost = (e: Event) => {
    e.preventDefault();
    onContextLost(true);
  };
  const handleRestored = () => {
    onContextLost(false);
  };
  renderer.domElement.addEventListener('webglcontextlost', handleLost);
  renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

  const maxAnisotropy = Math.min(8, Math.max(1, renderer.capabilities.getMaxAnisotropy()));

  const activeTimers = new Set<number>();

  const afterDraw = (cb: () => void): number => {
    const gl = renderer.getContext() as WebGL2RenderingContext | null;
    if (!gl || typeof gl.fenceSync !== 'function') {
      const id = window.setTimeout(() => {
        activeTimers.delete(id);
        cb();
      }, 80);
      activeTimers.add(id);
      return id;
    }

    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        const nextId = window.setTimeout(() => {
          activeTimers.delete(nextId);
          poll();
        }, 5);
        activeTimers.add(nextId);
      } else {
        if (sync) gl.deleteSync(sync);
        const yieldId = window.setTimeout(() => {
          activeTimers.delete(yieldId);
          cb();
        }, 80);
        activeTimers.add(yieldId);
      }
    };
    const firstId = window.setTimeout(() => {
      activeTimers.delete(firstId);
      poll();
    }, 5);
    activeTimers.add(firstId);
    return firstId;
  };

  return {
    renderer,
    envTexture,
    isSoftwareGl,
    rendererLabel,
    maxAnisotropy,
    resize: (w: number, h: number) => {
      renderer.setSize(Math.max(1, w), Math.max(1, h), false);
    },
    setQuality: (quality: 'low' | 'medium' | 'high') => {
      if (isSoftwareGl) {
        renderer.setPixelRatio(1);
        renderer.shadowMap.enabled = false;
        return;
      }
      const dpr = window.devicePixelRatio || 1;
      const targetRatio =
        quality === 'low' ? 1 : quality === 'medium' ? Math.min(dpr, 1.5) : Math.min(dpr, 2);
      renderer.setPixelRatio(targetRatio);
      const wantShadows = quality !== 'low';
      if (renderer.shadowMap.enabled !== wantShadows) {
        renderer.shadowMap.enabled = wantShadows;
        renderer.shadowMap.needsUpdate = true;
      }
      const cw = Math.max(1, container.clientWidth || window.innerWidth);
      const ch = Math.max(1, container.clientHeight || window.innerHeight);
      renderer.setSize(cw, ch, false);
    },
    afterDraw,
    dispose: () => {
      for (const id of activeTimers) {
        window.clearTimeout(id);
      }
      activeTimers.clear();
      renderer.domElement.removeEventListener('webglcontextlost', handleLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
