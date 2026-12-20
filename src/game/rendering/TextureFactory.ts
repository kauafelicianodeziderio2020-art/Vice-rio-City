import * as THREE from 'three';
import { mulberry32 } from '../core/random';

export interface SignTextureOptions {
  title: string;
  subtitle?: string;
  bg: string;
  fg: string;
  accent: string;
  border?: string;
  width?: number;
  height?: number;
}

/**
 * Generates lightweight, deterministic, cached, offline procedural CanvasTextures
 * (power-of-2 dimensions, proper sRGB vs linear color space, anisotropic filtering).
 */
export class TextureFactory {
  private readonly textures: THREE.Texture[] = [];
  private readonly cache = new Map<string, THREE.CanvasTexture>();
  private readonly maxAnisotropy: number;

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = maxAnisotropy;
  }

  private cached(key: string, build: () => THREE.CanvasTexture): THREE.CanvasTexture {
    const hit = this.cache.get(key);
    if (hit) return hit;
    const tex = build();
    this.cache.set(key, tex);
    return tex;
  }

  private register(
    canvas: HTMLCanvasElement,
    isColor: boolean,
    repeat: boolean,
    repX = 1,
    repY = 1,
  ): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    if (repeat) tex.repeat.set(repX, repY);
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    this.textures.push(tex);
    return tex;
  }

  private makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    return [canvas, ctx];
  }

  /**
   * Iconic Copacabana undulating black-and-white Portuguese stone mosaic
   * ("Mar Largo") — seamlessly tileable in both U and V.
   */
  public createCalcadaoMap(repX: number, repY: number): THREE.CanvasTexture {
    return this.cached(`calcadao_${repX}_${repY}`, () => {
      const size = 512;
      const [canvas, ctx] = this.makeCanvas(size, size);
      const rand = mulberry32(1970);

      ctx.fillStyle = '#ebe4d6';
      ctx.fillRect(0, 0, size, size);

      const bandCount = 4;
      const bandH = size / bandCount;
      const amp = bandH * 0.34;
      const stripeThickness = bandH * 0.44;

      ctx.fillStyle = '#252629';
      for (let b = -1; b <= bandCount; b++) {
        const baseY = b * bandH + bandH * 0.25;
        ctx.beginPath();
        for (let x = 0; x <= size; x += 4) {
          const y = baseY + Math.sin((x / size) * Math.PI * 4) * amp;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let x = size; x >= 0; x -= 4) {
          const y = baseY + stripeThickness + Math.sin((x / size) * Math.PI * 4) * amp;
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      }

      for (let i = 0; i < 2400; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const s = 2 + rand() * 3.5;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,250,240,0.12)' : 'rgba(20,18,16,0.12)';
        ctx.fillRect(x, y, s, s);
      }

      return this.register(canvas, true, true, repX, repY);
    });
  }

  public createCalcadaoBump(repX: number, repY: number): THREE.CanvasTexture {
    return this.cached(`calcadao_bump_${repX}_${repY}`, () => {
      const size = 256;
      const [canvas, ctx] = this.makeCanvas(size, size);
      const rand = mulberry32(4242);
      ctx.fillStyle = '#7c7c7c';
      ctx.fillRect(0, 0, size, size);
      const step = 8;
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          const v = Math.floor(118 + rand() * 48);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
        }
      }
      return this.register(canvas, false, true, repX, repY);
    });
  }

  public createAsphaltMap(repX: number, repY: number): THREE.CanvasTexture {
    return this.cached(`asphalt_${repX}_${repY}`, () => {
      const size = 512;
      const [canvas, ctx] = this.makeCanvas(size, size);
      const rand = mulberry32(8080);

      ctx.fillStyle = '#383a3e';
      ctx.fillRect(0, 0, size, size);

      for (let i = 0; i < 5500; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const w = 1 + rand() * 2.5;
        const v = Math.floor(42 + rand() * 34);
        ctx.fillStyle = `rgba(${v},${v + 1},${v + 3},0.35)`;
        ctx.fillRect(x, y, w, w);
      }

      ctx.fillStyle = 'rgba(24,25,28,0.14)';
      ctx.fillRect(0, size * 0.18, size, size * 0.1);
      ctx.fillRect(0, size * 0.72, size, size * 0.1);

      return this.register(canvas, true, true, repX, repY);
    });
  }

  public createAsphaltBump(repX: number, repY: number): THREE.CanvasTexture {
    return this.cached(`asphalt_bump_${repX}_${repY}`, () => {
      const size = 256;
      const [canvas, ctx] = this.makeCanvas(size, size);
      const rand = mulberry32(9090);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 4000; i++) {
        const v = Math.floor(90 + rand() * 76);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rand() * size, rand() * size, 2, 2);
      }
      return this.register(canvas, false, true, repX, repY);
    });
  }

  public createSandMap(repX: number, repY: number): THREE.CanvasTexture {
    return this.cached(`sand_${repX}_${repY}`, () => {
      const size = 512;
      const [canvas, ctx] = this.makeCanvas(size, size);
      const rand = mulberry32(5511);

      ctx.fillStyle = '#d9bc89';
      ctx.fillRect(0, 0, size, size);

      for (let y = 0; y < size; y += 16) {
        ctx.strokeStyle = 'rgba(176,142,88,0.28)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let x = 0; x <= size; x += 16) {
          const wy = y + Math.sin((x / size) * Math.PI * 2 + y * 0.04) * 3;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }

      for (let i = 0; i < 3200; i++) {
        ctx.fillStyle = rand() > 0.45 ? 'rgba(255,248,228,0.22)' : 'rgba(182,146,96,0.18)';
        ctx.fillRect(rand() * size, rand() * size, 2.2, 2.2);
      }

      return this.register(canvas, true, true, repX, repY);
    });
  }

  public createSidewalkMap(repX: number, repY: number): THREE.CanvasTexture {
    return this.cached(`sidewalk_${repX}_${repY}`, () => {
      const size = 256;
      const [canvas, ctx] = this.makeCanvas(size, size);
      const rand = mulberry32(2121);

      ctx.fillStyle = '#c8bfb0';
      ctx.fillRect(0, 0, size, size);

      const tile = 64;
      for (let y = 0; y < size; y += tile) {
        for (let x = 0; x < size; x += tile) {
          const shade = Math.floor(-6 + rand() * 12);
          ctx.fillStyle = `rgb(${200 + shade},${191 + shade},${176 + shade})`;
          ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
        }
      }

      ctx.strokeStyle = 'rgba(110,102,90,0.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= size; i += tile) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(size, i);
        ctx.stroke();
      }

      return this.register(canvas, true, true, repX, repY);
    });
  }

  /** Warm Rio paralelepípedo cobblestone for Beco do Samba and historic alleys. */
  public createCobbleMap(repX: number, repY: number): THREE.CanvasTexture {
    return this.cached(`cobble_${repX}_${repY}`, () => {
      const size = 256;
      const [canvas, ctx] = this.makeCanvas(size, size);
      const rand = mulberry32(6301);

      ctx.fillStyle = '#5c554c';
      ctx.fillRect(0, 0, size, size);

      const rowH = 32;
      const colW = 48;
      for (let row = 0; row < size / rowH; row++) {
        const offset = (row % 2) * (colW / 2);
        for (let x = -colW; x < size + colW; x += colW) {
          const warm = rand() * 20;
          const base = 112 + rand() * 44;
          ctx.fillStyle = `rgb(${Math.floor(base + warm * 0.6)},${Math.floor(base + warm * 0.25)},${Math.floor(base - 6)})`;
          ctx.fillRect(x + offset + 3, row * rowH + 3, colW - 6, rowH - 6);
          ctx.fillStyle = 'rgba(255,248,236,0.14)';
          ctx.fillRect(x + offset + 4, row * rowH + 4, colW - 10, 5);
        }
      }

      return this.register(canvas, true, true, repX, repY);
    });
  }

  /** Weathered industrial dockyard concrete slab for Zona Portuária. */
  public createConcretePortMap(repX: number, repY: number): THREE.CanvasTexture {
    return this.cached(`port_concrete_${repX}_${repY}`, () => {
      const size = 256;
      const [canvas, ctx] = this.makeCanvas(size, size);
      const rand = mulberry32(7104);

      ctx.fillStyle = '#8b8a84';
      ctx.fillRect(0, 0, size, size);

      for (let i = 0; i < 2200; i++) {
        const v = Math.floor(110 + rand() * 46);
        ctx.fillStyle = `rgba(${v},${v},${v - 3},0.35)`;
        ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 2 + rand() * 3);
      }

      // Expansion joint lines
      ctx.strokeStyle = 'rgba(42,40,36,0.55)';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, size - 4, size - 4);
      ctx.beginPath();
      ctx.moveTo(size / 2, 0);
      ctx.lineTo(size / 2, size);
      ctx.moveTo(0, size / 2);
      ctx.lineTo(size, size / 2);
      ctx.stroke();

      // Subtle weathered grease/water stain
      ctx.fillStyle = 'rgba(46,44,38,0.16)';
      ctx.beginPath();
      ctx.ellipse(82, 168, 34, 18, 0.35, 0, Math.PI * 2);
      ctx.fill();

      return this.register(canvas, true, true, repX, repY);
    });
  }

  /** Geometric Portuguese stone plaza mosaic for Largo da Garapa. */
  public createPlazaMosaicMap(repX: number, repY: number): THREE.CanvasTexture {
    return this.cached(`plaza_mosaic_${repX}_${repY}`, () => {
      const size = 256;
      const [canvas, ctx] = this.makeCanvas(size, size);
      const rand = mulberry32(9912);

      ctx.fillStyle = '#e7decb';
      ctx.fillRect(0, 0, size, size);

      ctx.strokeStyle = '#333438';
      ctx.lineWidth = 10;
      ctx.strokeRect(14, 14, size - 28, size - 28);

      // Diamond star center inspired by Rio's Cinelândia / Largo da Carioca
      ctx.fillStyle = '#2f3136';
      ctx.beginPath();
      ctx.moveTo(size / 2, 32);
      ctx.lineTo(size - 32, size / 2);
      ctx.lineTo(size / 2, size - 32);
      ctx.lineTo(32, size / 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#c97b53';
      ctx.beginPath();
      ctx.moveTo(size / 2, 68);
      ctx.lineTo(size - 68, size / 2);
      ctx.lineTo(size / 2, size - 68);
      ctx.lineTo(68, size / 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#efe7d6';
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, 24, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,250,240,0.12)' : 'rgba(20,18,16,0.12)';
        ctx.fillRect(rand() * size, rand() * size, 2.5, 2.5);
      }

      return this.register(canvas, true, true, repX, repY);
    });
  }

  public createTropicalShirtMap(baseHex = '#128f98', leafHex = '#0c6870'): THREE.CanvasTexture {
    return this.cached(`tropical_${baseHex}_${leafHex}`, () => {
      const size = 256;
      const [canvas, ctx] = this.makeCanvas(size, size);
      const rand = mulberry32(777);

      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, size, size);

      for (let i = 0; i < 16; i++) {
        const cx = rand() * size;
        const cy = rand() * size;
        const angle = rand() * Math.PI * 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.fillStyle = leafHex;
        ctx.beginPath();
        ctx.ellipse(0, 0, 26, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const colors = ['#f26449', '#f6c453', '#fff4e0'];
      for (let i = 0; i < 18; i++) {
        const cx = rand() * size;
        const cy = rand() * size;
        ctx.fillStyle = colors[i % colors.length];
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9, 7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#2d1e17';
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      return this.register(canvas, true, true, 1, 1);
    });
  }

  /** Striped carioca football jersey texture for NPC wardrobe variety. */
  public createJerseyShirtMap(colorA: string, colorB: string, vertical = false): THREE.CanvasTexture {
    return this.cached(`jersey_${colorA}_${colorB}_${vertical ? 1 : 0}`, () => {
      const size = 128;
      const [canvas, ctx] = this.makeCanvas(size, size);
      const bands = 6;
      const step = size / bands;
      for (let i = 0; i < bands; i++) {
        ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
        if (vertical) ctx.fillRect(i * step, 0, step, size);
        else ctx.fillRect(0, i * step, size, step);
      }
      // Subtle crest dot
      ctx.fillStyle = '#f5c542';
      ctx.fillRect(size * 0.62, size * 0.24, 14, 16);
      return this.register(canvas, true, true, 1, 1);
    });
  }

  public createFacadeWindowMap(
    wallHex: string,
    frameHex: string,
    glassHex: string,
    cols = 2,
    rows = 2,
  ): THREE.CanvasTexture {
    return this.cached(`facade_${wallHex}_${frameHex}_${glassHex}_${cols}_${rows}`, () => {
      const size = 256;
      const [canvas, ctx] = this.makeCanvas(size, size);
      const rand = mulberry32(cols * 31 + rows * 97 + wallHex.charCodeAt(1));

      ctx.fillStyle = wallHex;
      ctx.fillRect(0, 0, size, size);

      // Subtle vertical stucco plaster shading
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(24,18,12,0.05)';
        ctx.fillRect(rand() * size, rand() * size, 3 + rand() * 8, 2 + rand() * 4);
      }

      const cellW = size / cols;
      const cellH = size / rows;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cellW;
          const y = r * cellH;
          const wx = x + cellW * 0.18;
          const wy = y + cellH * 0.18;
          const ww = cellW * 0.64;
          const wh = cellH * 0.56;

          ctx.fillStyle = 'rgba(0,0,0,0.16)';
          ctx.fillRect(wx - 2, wy + wh + 3, ww + 6, 5);

          ctx.fillStyle = frameHex;
          ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);

          ctx.fillStyle = glassHex;
          ctx.fillRect(wx, wy, ww, wh);

          // Occasional half-drawn interior blind
          if (rand() > 0.6) {
            ctx.fillStyle = 'rgba(232,220,196,0.28)';
            ctx.fillRect(wx, wy, ww, wh * (0.28 + rand() * 0.32));
          }

          ctx.fillStyle = 'rgba(255,232,196,0.22)';
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + ww * 0.55, wy);
          ctx.lineTo(wx + ww * 0.15, wy + wh);
          ctx.lineTo(wx, wy + wh);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = frameHex;
          ctx.fillRect(wx + ww * 0.48, wy, 4, wh);
          ctx.fillRect(wx, wy + wh * 0.56, ww, 4);
        }
      }

      return this.register(canvas, true, true, 1, 1);
    });
  }

  /** Reflective modern curtain-wall glass facade for Centro towers. */
  public createModernGlassMap(
    tintHex: string,
    mullionHex: string,
    cols = 4,
    rows = 3,
  ): THREE.CanvasTexture {
    return this.cached(`glass_${tintHex}_${mullionHex}_${cols}_${rows}`, () => {
      const size = 256;
      const [canvas, ctx] = this.makeCanvas(size, size);
      const rand = mulberry32(4409 + tintHex.charCodeAt(2));

      ctx.fillStyle = mullionHex;
      ctx.fillRect(0, 0, size, size);

      const cw = size / cols;
      const ch = size / rows;
      for (let r = 0; r < rows; r++) {
        // Horizontal spandrel floor band
        ctx.fillStyle = 'rgba(18,24,32,0.45)';
        ctx.fillRect(0, r * ch + ch * 0.78, size, ch * 0.22);

        for (let c = 0; c < cols; c++) {
          const px = c * cw + 3;
          const py = r * ch + 3;
          const pw = cw - 6;
          const ph = ch * 0.74 - 4;
          const grad = ctx.createLinearGradient(px, py, px, py + ph);
          grad.addColorStop(0, tintHex);
          grad.addColorStop(1, '#22384c');
          ctx.fillStyle = grad;
          ctx.fillRect(px, py, pw, ph);

          if (rand() > 0.72) {
            ctx.fillStyle = 'rgba(255,222,162,0.22)';
            ctx.fillRect(px + 2, py + ph * 0.35, pw - 4, ph * 0.6);
          }

          ctx.fillStyle = 'rgba(255,244,224,0.18)';
          ctx.fillRect(px + 2, py + 2, pw * 0.42, ph * 0.28);
        }
      }

      return this.register(canvas, true, true, 1, 1);
    });
  }

  /** Santa Teresa / Centro colonial sobrado facade with tall shuttered windows. */
  public createColonialFacadeMap(
    wallHex: string,
    trimHex: string,
    shutterHex: string,
  ): THREE.CanvasTexture {
    return this.cached(`colonial_${wallHex}_${trimHex}_${shutterHex}`, () => {
      const size = 256;
      const [canvas, ctx] = this.makeCanvas(size, size);
      const rand = mulberry32(1890 + wallHex.charCodeAt(1));

      ctx.fillStyle = wallHex;
      ctx.fillRect(0, 0, size, size);

      for (let i = 0; i < 800; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,250,240,0.06)' : 'rgba(40,26,16,0.06)';
        ctx.fillRect(rand() * size, rand() * size, 4, 3);
      }

      // Horizontal cornice band
      ctx.fillStyle = trimHex;
      ctx.fillRect(0, size - 16, size, 16);

      for (let c = 0; c < 2; c++) {
        const cx = c * 128 + 64;
        const wx = cx - 22;
        const wy = 44;
        const ww = 44;
        const wh = 136;

        // Trim surround + arch
        ctx.fillStyle = trimHex;
        ctx.fillRect(wx - 7, wy, ww + 14, wh + 8);
        ctx.beginPath();
        ctx.arc(cx, wy, ww / 2 + 7, Math.PI, 0);
        ctx.fill();

        // Dark recessed glass
        ctx.fillStyle = '#25323d';
        ctx.fillRect(wx, wy, ww, wh);
        ctx.beginPath();
        ctx.arc(cx, wy, ww / 2, Math.PI, 0);
        ctx.fill();

        // Flanking wooden louvered shutters
        ctx.fillStyle = shutterHex;
        ctx.fillRect(wx - 20, wy + 2, 16, wh);
        ctx.fillRect(wx + ww + 4, wy + 2, 16, wh);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        for (let sy = wy + 10; sy < wy + wh - 6; sy += 12) {
          ctx.fillRect(wx - 18, sy, 12, 3);
          ctx.fillRect(wx + ww + 6, sy, 12, 3);
        }

        // Cream sash bars
        ctx.fillStyle = trimHex;
        ctx.fillRect(cx - 2, wy, 4, wh);
        ctx.fillRect(wx, wy + wh * 0.42, ww, 4);
      }

      return this.register(canvas, true, true, 1, 1);
    });
  }

  /** Corrugated shipping container side panel with stenciled port markings. */
  public createContainerMap(colorHex: string, label = 'VRC-CARGO'): THREE.CanvasTexture {
    return this.cached(`container_${colorHex}_${label}`, () => {
      const [canvas, ctx] = this.makeCanvas(256, 128);
      ctx.fillStyle = colorHex;
      ctx.fillRect(0, 0, 256, 128);

      for (let x = 8; x < 248; x += 12) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, 12, 4, 104);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(x + 4, 12, 3, 104);
      }

      // Top/bottom steel rails
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(0, 0, 256, 10);
      ctx.fillRect(0, 118, 256, 10);

      ctx.fillStyle = 'rgba(255,248,232,0.88)';
      ctx.font = '800 22px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, 18, 42);

      return this.register(canvas, true, false);
    });
  }

  /** Warm-lit glazed Rio storefront with aluminum mullions, doorway, and sky sheen. */
  public createStorefrontMap(): THREE.CanvasTexture {
    return this.cached('storefront_shared', () => {
      const [canvas, ctx] = this.makeCanvas(256, 128);
      // Warm interior glow behind glass
      const bg = ctx.createLinearGradient(0, 0, 0, 128);
      bg.addColorStop(0, '#4f4030');
      bg.addColorStop(0.55, '#6e563c');
      bg.addColorStop(1, '#362a20');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 256, 128);

      // Subtle warm ceiling light pools & lower display counter silhouettes
      ctx.fillStyle = 'rgba(255, 224, 158, 0.24)';
      ctx.fillRect(18, 12, 54, 16);
      ctx.fillRect(102, 12, 52, 16);
      ctx.fillRect(184, 12, 54, 16);

      ctx.fillStyle = 'rgba(34, 24, 16, 0.55)';
      ctx.fillRect(8, 84, 72, 40);
      ctx.fillRect(176, 84, 72, 40);

      // Diagonal cool sky glass reflection
      ctx.fillStyle = 'rgba(170, 218, 245, 0.16)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(130, 0);
      ctx.lineTo(64, 128);
      ctx.lineTo(0, 128);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(158, 0);
      ctx.lineTo(192, 0);
      ctx.lineTo(126, 128);
      ctx.lineTo(92, 128);
      ctx.closePath();
      ctx.fill();

      // Crisp dark-bronze / aluminum storefront frame, mullions & center door
      ctx.strokeStyle = '#2d3238';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, 250, 122);
      ctx.fillStyle = '#2d3238';
      ctx.fillRect(84, 0, 6, 128);
      ctx.fillRect(166, 0, 6, 128);
      ctx.fillRect(126, 28, 4, 100);
      ctx.fillRect(0, 26, 256, 5);
      // Warm metallic door handles
      ctx.fillStyle = '#d9b566';
      ctx.fillRect(118, 68, 4, 20);
      ctx.fillRect(134, 68, 4, 20);

      return this.register(canvas, true, true, 1, 1);
    });
  }

  /** Neighborhood Brazilian outdoor futsal court markings. */
  public createCourtMap(): THREE.CanvasTexture {
    return this.cached('futsal_court', () => {
      const [canvas, ctx] = this.makeCanvas(512, 256);
      // Terracotta perimeter run-off
      ctx.fillStyle = '#a8533b';
      ctx.fillRect(0, 0, 512, 256);
      // Deep Carioca slate-blue inner court
      ctx.fillStyle = '#255d86';
      ctx.fillRect(24, 20, 464, 216);

      ctx.strokeStyle = '#f4efe2';
      ctx.lineWidth = 4;
      ctx.strokeRect(28, 24, 456, 208);

      // Center line & circle
      ctx.beginPath();
      ctx.moveTo(256, 24);
      ctx.lineTo(256, 232);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(256, 128, 38, 0, Math.PI * 2);
      ctx.stroke();

      // Penalty arcs
      ctx.beginPath();
      ctx.arc(28, 128, 56, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(484, 128, 56, Math.PI / 2, (Math.PI * 3) / 2);
      ctx.stroke();

      return this.register(canvas, true, false);
    });
  }

  /** Brazilian Mercosul license plate texture. */
  public createMercosulPlateMap(code = 'VRC2A26'): THREE.CanvasTexture {
    return this.cached(`plate_${code}`, () => {
      const [canvas, ctx] = this.makeCanvas(128, 48);
      ctx.fillStyle = '#f2f3f5';
      ctx.fillRect(0, 0, 128, 48);
      ctx.fillStyle = '#0e3c8c';
      ctx.fillRect(0, 0, 128, 13);
      ctx.strokeStyle = '#1b2028';
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, 125, 45);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 8px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BRASIL', 64, 10);
      ctx.fillStyle = '#15181c';
      ctx.font = '800 22px "JetBrains Mono", monospace';
      ctx.fillText(code, 64, 38, 118);
      return this.register(canvas, true, false);
    });
  }

  /** Colorful Selarón-inspired mosaic strip for Escadaria do Wi-Fi risers. */
  public createEscadariaTileMap(): THREE.CanvasTexture {
    return this.cached('escadaria_tiles', () => {
      const [canvas, ctx] = this.makeCanvas(256, 64);
      const rand = mulberry32(2026);
      const colors = ['#d63a2f', '#f2b72b', '#1b8a5a', '#1d6fa5', '#f5efe2', '#e86f2c'];
      const tile = 16;
      for (let y = 0; y < 64; y += tile) {
        for (let x = 0; x < 256; x += tile) {
          ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
          ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(x + 2, y + 2, tile - 4, 3);
        }
      }
      return this.register(canvas, true, true, 1, 1);
    });
  }

  /** Grayscale-tinted masonry & window grid for instanced hillside favela homes. */
  public createHillHouseMap(): THREE.CanvasTexture {
    return this.cached('hill_house', () => {
      const size = 128;
      const [canvas, ctx] = this.makeCanvas(size, size);
      const rand = mulberry32(3141);

      ctx.fillStyle = '#e2dcd3';
      ctx.fillRect(0, 0, size, size);

      for (let y = 0; y < size; y += 8) {
        ctx.fillStyle = y % 16 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)';
        ctx.fillRect(0, y, size, 4);
      }

      ctx.fillStyle = 'rgba(24,18,14,0.22)';
      ctx.fillRect(0, 0, size, 8);
      ctx.fillRect(0, size - 14, size, 14);

      const winPositions = [
        [18, 22],
        [56, 22],
        [94, 22],
        [22, 68],
        [78, 68],
      ];
      for (const [wx, wy] of winPositions) {
        ctx.fillStyle = 'rgba(255,250,240,0.55)';
        ctx.fillRect(wx - 2, wy - 3, 22, 26);
        ctx.fillStyle = rand() > 0.25 ? '#262b30' : '#433c34';
        ctx.fillRect(wx, wy, 18, 21);
      }

      return this.register(canvas, true, true, 1, 1);
    });
  }

  public createStripeAwningMap(colorA: string, colorB: string): THREE.CanvasTexture {
    return this.cached(`awning_${colorA}_${colorB}`, () => {
      const size = 256;
      const [canvas, ctx] = this.makeCanvas(size, size);
      const stripes = 8;
      const w = size / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
        ctx.fillRect(i * w, 0, w, size);
      }
      return this.register(canvas, true, true, 1, 1);
    });
  }

  public createSignTexture(opts: SignTextureOptions): THREE.CanvasTexture {
    const key = `sign_${opts.title}_${opts.subtitle ?? ''}_${opts.bg}_${opts.fg}_${opts.accent}_${opts.width ?? 512}_${opts.height ?? 160}`;
    return this.cached(key, () => {
      const w = opts.width ?? 512;
      const h = opts.height ?? 160;
      const [canvas, ctx] = this.makeCanvas(w, h);

      ctx.fillStyle = opts.bg;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = opts.border ?? opts.accent;
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);

      ctx.fillStyle = opts.accent;
      ctx.fillRect(18, 18, w - 36, 10);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = opts.fg;
      ctx.font = '800 50px "Barlow Condensed", "Arial Narrow", sans-serif';
      ctx.fillText(opts.title, w / 2, opts.subtitle ? h * 0.48 : h * 0.56, w - 48);

      if (opts.subtitle) {
        ctx.fillStyle = opts.accent;
        ctx.font = '700 24px "DM Sans", sans-serif';
        ctx.fillText(opts.subtitle, w / 2, h * 0.77, w - 52);
      }

      return this.register(canvas, true, false);
    });
  }

  public createPriceTotemTexture(): THREE.CanvasTexture {
    return this.cached('price_totem', () => {
      const [canvas, ctx] = this.makeCanvas(256, 384);
      ctx.fillStyle = '#0f6a3c';
      ctx.fillRect(0, 0, 256, 384);

      ctx.fillStyle = '#f5c332';
      ctx.fillRect(10, 10, 236, 78);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#0c3b22';
      ctx.font = '800 32px "Barlow Condensed", sans-serif';
      ctx.fillText('OURO LÍQUIDO', 128, 44);
      ctx.font = '700 17px "DM Sans", sans-serif';
      ctx.fillText('AUTO POSTO 24H', 128, 70);

      const rows = [
        ['GASOLINA', '9,99'],
        ['ADITIVADA', '10,89'],
        ['ETANOL', '6,89'],
        ['CAFEZINHO', '14,00'],
      ];

      rows.forEach(([label, price], idx) => {
        const y = 104 + idx * 62;
        ctx.fillStyle = '#15191c';
        ctx.fillRect(16, y, 224, 50);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#dce4de';
        ctx.font = '700 18px "DM Sans", sans-serif';
        ctx.fillText(label, 26, y + 31);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#ffcb47';
        ctx.font = '700 28px "JetBrains Mono", monospace';
        ctx.fillText(price, 230, y + 34);
      });

      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff5d1';
      ctx.font = '700 16px "DM Sans", sans-serif';
      ctx.fillText('ATÉ 3X NO PIX', 128, 368);

      return this.register(canvas, true, false);
    });
  }

  public createContactShadowTexture(): THREE.CanvasTexture {
    return this.cached('contact_shadow', () => {
      const size = 128;
      const [canvas, ctx] = this.makeCanvas(size, size);
      const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
      grad.addColorStop(0, 'rgba(14, 12, 10, 0.58)');
      grad.addColorStop(0.55, 'rgba(14, 12, 10, 0.28)');
      grad.addColorStop(1, 'rgba(14, 12, 10, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      return this.register(canvas, true, false);
    });
  }

  public dispose(): void {
    for (let i = 0; i < this.textures.length; i++) {
      this.textures[i].dispose();
    }
    this.textures.length = 0;
    this.cache.clear();
  }
}
