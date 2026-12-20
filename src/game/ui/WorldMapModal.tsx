import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { WorldMapSnapshot } from '../core/types';
import {
  CITY_BLOCKS,
  ESCADARIA,
  HARBOR_PIER,
  HORIZONTAL_ROADS,
  VERTICAL_ROADS,
} from '../world/CityLayout';
import { MAJOR_DISTRICT_IDS } from '../world/Districts';
import {
  getOrganicRegionPolygon,
  MEGA_HIGHWAYS,
  MEGA_POIS,
  MEGA_REGIONS,
  MEGA_WORLD_BOUNDS,
  type Point2D,
} from '../world/MegaWorldLayout';
import { RIO_HALF_ISLAND_POIS, worldToOfficialMapUV } from '../world/RioGeography';
import {
  BAY_BRIDGES,
  NITEROI_BLOCKS,
  NITEROI_H_ROADS,
  NITEROI_V_ROADS,
  SECOND_CITY_POIS,
} from '../world/SecondCityLayout';

interface WorldMapModalProps {
  snapshot: WorldMapSnapshot;
  collectiblesFound: number;
  collectiblesTotal: number;
  onClose: () => void;
}

const TACTICAL_BOUNDS = {
  minX: MEGA_WORLD_BOUNDS.minX + 30,
  maxX: MEGA_WORLD_BOUNDS.maxX,
  minZ: MEGA_WORLD_BOUNDS.minZ - 20,
  maxZ: MEGA_WORLD_BOUNDS.maxZ - 40,
};

const MEGA_REGION_LABELS: readonly { id: string; name: string; x: number; z: number }[] = [
  { id: 'cabo-do-oeste', name: 'Cabo do Oeste', x: -1120, z: 20 },
  { id: 'barra-esperanca', name: 'Barra da Esperança', x: -500, z: 140 },
  { id: 'jacare-velho', name: 'Jacaré Velho', x: -550, z: -290 },
  { id: 'alto-da-cruz', name: 'Alto da Cruz', x: -545, z: -600 },
  { id: 'pico-neblina', name: 'Pico Neblina', x: -90, z: -1090 },
  { id: 'serra-do-boleto', name: 'Serra do Boleto', x: -10, z: -385 },
  { id: 'vale-da-roca', name: 'Vale da Roça · Vila do Sapo', x: -70, z: -790 },
  { id: 'usina-norte', name: 'Usina do Norte', x: 375, z: -515 },
  { id: 'porto-velho', name: 'Porto Velho', x: 565, z: -318 },
  { id: 'gamboa', name: 'Gamboa', x: 910, z: -275 },
  { id: 'lapa-santa-teresa', name: 'Lapa & Sta. Teresa', x: 920, z: 6 },
  { id: 'aeroporto-internacional', name: 'Aeroporto Int.', x: 1355, z: -36 },
  { id: 'marina-do-sol', name: 'Marina do Sol', x: 1930, z: 20 },
  { id: 'vila-do-povo', name: 'Vila do Povo', x: 1260, z: 278 },
  { id: 'praia-do-povo', name: 'Praia do Povo', x: 740, z: 272 },
  { id: 'ponta-pescadores', name: 'Ponta dos Pescadores', x: 825, z: 675 },
  { id: 'ilha-do-sol', name: 'Ilha do Sol', x: 1400, z: 598 },
];

export function WorldMapModal({
  snapshot,
  collectiblesFound,
  collectiblesTotal,
  onClose,
}: WorldMapModalProps) {
  const [mode, setMode] = useState<'oficial' | 'tatico'>('oficial');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (mode !== 'tatico') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const pad = 22;
    const spanX = TACTICAL_BOUNDS.maxX - TACTICAL_BOUNDS.minX;
    const spanZ = TACTICAL_BOUNDS.maxZ - TACTICAL_BOUNDS.minZ;
    const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
    const offsetX = w / 2 - ((TACTICAL_BOUNDS.minX + TACTICAL_BOUNDS.maxX) / 2) * scale;
    const offsetY = h / 2 - ((TACTICAL_BOUNDS.minZ + TACTICAL_BOUNDS.maxZ) / 2) * scale;

    const tx = (wx: number) => wx * scale + offsetX;
    const ty = (wz: number) => wz * scale + offsetY;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0d4e63';
    ctx.fillRect(0, 0, w, h);

    // Subtle tactical nautical grid (500 m spacing across 3.8 x 2.7 km world)
    ctx.strokeStyle = 'rgba(186, 230, 243, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = -1500; gx <= 2500; gx += 500) {
      const sx = Math.round(tx(gx)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
      ctx.stroke();
    }
    for (let gz = -1500; gz <= 1500; gz += 500) {
      const sy = Math.round(ty(gz)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
      ctx.stroke();
    }

    const traceSmoothPoly = (poly: readonly Point2D[], expandX = 0, expandZ = 0) => {
      if (poly.length < 3) return;
      let cx = 0;
      let cz = 0;
      for (let i = 0; i < poly.length; i++) {
        cx += poly[i].x;
        cz += poly[i].z;
      }
      cx /= poly.length;
      cz /= poly.length;
      const sx = (p: Point2D) => {
        const dx = p.x - cx;
        const dist = Math.max(1, Math.hypot(dx, p.z - cz));
        return tx(p.x + (dx / dist) * expandX);
      };
      const sy = (p: Point2D) => {
        const dz = p.z - cz;
        const dist = Math.max(1, Math.hypot(p.x - cx, dz));
        return ty(p.z + (dz / dist) * expandZ);
      };
      ctx.beginPath();
      const firstMidX = (sx(poly[poly.length - 1]) + sx(poly[0])) * 0.5;
      const firstMidY = (sy(poly[poly.length - 1]) + sy(poly[0])) * 0.5;
      ctx.moveTo(firstMidX, firstMidY);
      for (let i = 0; i < poly.length; i++) {
        const curr = poly[i];
        const next = poly[(i + 1) % poly.length];
        ctx.quadraticCurveTo(sx(curr), sy(curr), (sx(curr) + sx(next)) * 0.5, (sy(curr) + sy(next)) * 0.5);
      }
      ctx.closePath();
    };

    // Two unified organic GTA-scale island continents (matching official map layout)
    const westContinent: Point2D[] = [
      { x: -1350, z: -260 },
      { x: -940, z: -340 },
      { x: -830, z: -720 },
      { x: -580, z: -1190 },
      { x: -90, z: -1270 },
      { x: 420, z: -1110 },
      { x: 495, z: -640 },
      { x: 485, z: -395 },
      { x: 240, z: -280 },
      { x: 196, z: 32 },
      { x: 48, z: 145 },
      { x: -115, z: 138 },
      { x: -245, z: 170 },
      { x: -690, z: 215 },
      { x: -1020, z: 295 },
      { x: -1330, z: 195 },
    ];
    const eastContinent: Point2D[] = [
      { x: 386, z: -340 },
      { x: 760, z: -375 },
      { x: 1090, z: -345 },
      { x: 1580, z: -340 },
      { x: 2040, z: -355 },
      { x: 2215, z: -40 },
      { x: 2120, z: 345 },
      { x: 1620, z: 340 },
      { x: 1390, z: 400 },
      { x: 1020, z: 390 },
      { x: 640, z: 385 },
      { x: 425, z: 270 },
      { x: 386, z: 10 },
    ];

    const cachedPolys = MEGA_REGIONS.map((r) => ({ region: r, poly: getOrganicRegionPolygon(r, 32) }));

    // Coastal shallow-water glow halo around unified continents & offshore islands
    ctx.fillStyle = 'rgba(34, 152, 174, 0.30)';
    traceSmoothPoly(westContinent, 44, 44);
    ctx.fill();
    traceSmoothPoly(eastContinent, 44, 44);
    ctx.fill();
    for (const { region: r, poly } of cachedPolys) {
      if (r.biome !== 'island') continue;
      traceSmoothPoly(poly, 48, 42);
      ctx.fill();
    }

    // Solid green continental base so adjacent regions merge smoothly without ocean slivers
    ctx.fillStyle = '#2d4b31';
    ctx.strokeStyle = 'rgba(16, 40, 44, 0.5)';
    ctx.lineWidth = 2;
    traceSmoothPoly(westContinent);
    ctx.fill();
    ctx.stroke();
    traceSmoothPoly(eastContinent);
    ctx.fill();
    ctx.stroke();

    // Expanded Mega Regions organic biome overlays (exact match with 3D terrain)
    for (const { region: r, poly } of cachedPolys) {
      if (r.id === 'hotel-fantasma') continue;
      ctx.fillStyle =
        r.biome === 'beach'
          ? '#dec491'
          : r.biome === 'rural'
            ? '#476838'
            : r.biome === 'mountain'
              ? '#2e492f'
              : r.biome === 'abandoned'
                ? '#4c4f4c'
                : r.biome === 'port'
                  ? '#52575e'
                  : r.biome === 'airport'
                    ? '#434952'
                    : r.biome === 'island'
                      ? '#38683e'
                      : r.biome === 'hillside'
                        ? '#3e5235'
                        : '#304933';
      ctx.strokeStyle = r.biome === 'island' ? 'rgba(18, 42, 48, 0.52)' : 'rgba(18, 42, 48, 0.16)';
      ctx.lineWidth = r.biome === 'island' ? 1.8 : 1.0;
      traceSmoothPoly(poly);
      ctx.fill();
      ctx.stroke();

      // Organic secondary coastal & terrain details inside the expanded outer regions
      if (r.id === 'cabo-do-oeste') {
        ctx.fillStyle = '#385c37';
        ctx.beginPath();
        ctx.ellipse(tx(r.centerX + 40), ty(r.centerZ - 90), 210 * scale, 130 * scale, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(tx(r.centerX - 110), ty(r.centerZ + 110), 150 * scale, 100 * scale, 0.3, 0, Math.PI * 2);
        ctx.fill();
        // Surf point & lighthouse pier
        ctx.fillStyle = '#e5cf9a';
        ctx.beginPath();
        ctx.ellipse(tx(r.minX + 68), ty(r.centerZ + 30), 42 * scale, 145 * scale, 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f5f0e2';
        ctx.beginPath();
        ctx.arc(tx(r.minX + 75), ty(r.centerZ + 30), 7 * scale, 0, Math.PI * 2);
        ctx.fill();
      } else if (r.id === 'marina-do-sol') {
        ctx.fillStyle = '#3e6e44';
        ctx.beginPath();
        ctx.ellipse(tx(r.centerX + 35), ty(r.centerZ - 75), 185 * scale, 110 * scale, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1b8199';
        ctx.beginPath();
        ctx.ellipse(tx(r.minX + 82), ty(r.centerZ + 80), 85 * scale, 52 * scale, -0.3, 0, Math.PI * 2);
        ctx.fill();
        // Marina resort piers
        ctx.strokeStyle = '#c8a97e';
        ctx.lineWidth = Math.max(1.5, 4 * scale);
        for (let i = 0; i < 3; i++) {
          const pz = r.centerZ + 30 + i * 48;
          ctx.beginPath();
          ctx.moveTo(tx(r.minX + 18), ty(pz));
          ctx.lineTo(tx(r.minX - 60), ty(pz));
          ctx.stroke();
        }
      } else if (r.id === 'pico-neblina') {
        ctx.fillStyle = '#253b27';
        ctx.beginPath();
        ctx.ellipse(tx(r.centerX - 40), ty(r.centerZ + 20), 190 * scale, 105 * scale, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1d758c';
        ctx.beginPath();
        ctx.ellipse(tx(r.centerX + 135), ty(r.centerZ + 45), 95 * scale, 48 * scale, 0.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (r.id === 'ponta-pescadores') {
        ctx.fillStyle = '#3f6239';
        ctx.beginPath();
        ctx.ellipse(tx(r.centerX + 20), ty(r.centerZ - 30), 140 * scale, 75 * scale, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#a67b52';
        ctx.lineWidth = Math.max(1.5, 3.5 * scale);
        ctx.beginPath();
        ctx.moveTo(tx(r.minX + 35), ty(r.maxZ - 65));
        ctx.lineTo(tx(r.minX - 45), ty(r.maxZ - 45));
        ctx.stroke();
      }
    }

    // Barra Lagoon
    ctx.fillStyle = '#1b8199';
    ctx.beginPath();
    ctx.ellipse(
      tx(MEGA_POIS.barraLagoon.x),
      ty(MEGA_POIS.barraLagoon.z),
      MEGA_POIS.barraLagoon.rx * scale,
      MEGA_POIS.barraLagoon.rz * scale,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Airport runway 09/27
    ctx.fillStyle = '#252930';
    ctx.fillRect(
      tx(MEGA_POIS.aeroportoRunway.x - MEGA_POIS.aeroportoRunway.length / 2),
      ty(MEGA_POIS.aeroportoRunway.z - MEGA_POIS.aeroportoRunway.width / 2),
      MEGA_POIS.aeroportoRunway.length * scale,
      MEGA_POIS.aeroportoRunway.width * scale,
    );
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(tx(MEGA_POIS.aeroportoRunway.x - MEGA_POIS.aeroportoRunway.length / 2 + 12), ty(MEGA_POIS.aeroportoRunway.z));
    ctx.lineTo(tx(MEGA_POIS.aeroportoRunway.x + MEGA_POIS.aeroportoRunway.length / 2 - 12), ty(MEGA_POIS.aeroportoRunway.z));
    ctx.stroke();
    ctx.setLineDash([]);

    // Mega Highways, Viaducts & Rural Dirt Roads
    for (const seg of MEGA_HIGHWAYS) {
      ctx.strokeStyle =
        seg.surface === 'viaduct'
          ? '#f5b841'
          : seg.surface === 'dirt'
            ? '#9d7c52'
            : '#2c3138';
      ctx.lineWidth = Math.max(2, seg.width * scale * 0.85);
      ctx.beginPath();
      ctx.moveTo(tx(seg.x1), ty(seg.z1));
      ctx.lineTo(tx(seg.x2), ty(seg.z2));
      ctx.stroke();
    }

    // Vice Rio landmass green backdrop (smooth organic rounded coastline)
    ctx.fillStyle = '#253d29';
    ctx.beginPath();
    ctx.roundRect(tx(-240), ty(-260), 434 * scale, 278 * scale, [26 * scale, 48 * scale, 18 * scale, 28 * scale]);
    ctx.fill();

    // Organic curved southern peninsula: Ipanemão & Lebrão
    ctx.fillStyle = '#dec491';
    ctx.beginPath();
    ctx.ellipse(tx(10), ty(68), 48 * scale, 32 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(tx(-18), ty(114), 40 * scale, 30 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8d0c0';
    ctx.fillRect(tx(16), ty(10), 16 * scale, 48 * scale);
    ctx.fillRect(tx(-20), ty(68), 22 * scale, 40 * scale);

    // São Carioca / Niterói do Pix landmass green backdrop (smooth organic rounded coastline)
    ctx.fillStyle = '#28452e';
    ctx.beginPath();
    ctx.roundRect(tx(386), ty(-196), 396 * scale, 214 * scale, [36 * scale, 30 * scale, 24 * scale, 32 * scale]);
    ctx.fill();

    // Beaches
    ctx.fillStyle = '#dec491';
    ctx.beginPath();
    ctx.roundRect(tx(-202), ty(10.3), 396 * scale, 17.6 * scale, 8 * scale);
    ctx.roundRect(tx(386), ty(10.3), 388 * scale, 17.6 * scale, 8 * scale);
    ctx.fill();
    ctx.fillStyle = '#e0d6c4';
    ctx.fillRect(tx(-202), ty(2.1), 396 * scale, 8.2 * scale);
    ctx.fillRect(tx(386), ty(2.1), 388 * scale, 8.2 * scale);

    // Urban grid asphalt base (both cities)
    ctx.fillStyle = '#2c3036';
    ctx.fillRect(tx(-192), ty(-134), 384 * scale, 136 * scale);
    ctx.fillRect(tx(392), ty(-154), 360 * scale, 156 * scale);

    for (const b of CITY_BLOCKS) {
      ctx.fillStyle = b.id.includes('-0') ? '#565c61' : '#6e685e';
      ctx.fillRect(tx(b.minX), ty(b.minZ), (b.maxX - b.minX) * scale, (b.maxZ - b.minZ) * scale);
    }

    for (const b of NITEROI_BLOCKS) {
      ctx.fillStyle =
        b.id === 'n-block-1-2' || b.id === 'n-block-2-2'
          ? '#3b6a42'
          : b.id === 'n-block-0-2'
            ? '#7c766c'
            : b.id.endsWith('-4')
              ? '#494d54'
              : '#626c76';
      ctx.fillRect(tx(b.minX), ty(b.minZ), (b.maxX - b.minX) * scale, (b.maxZ - b.minZ) * scale);
    }

    // Maracanã oval stadium & Cristo peak silhouette
    ctx.fillStyle = '#e5e2db';
    ctx.beginPath();
    ctx.ellipse(tx(RIO_HALF_ISLAND_POIS.maracana.x), ty(RIO_HALF_ISLAND_POIS.maracana.z), 48 * scale, 38 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2d8a3c';
    ctx.beginPath();
    ctx.ellipse(tx(RIO_HALF_ISLAND_POIS.maracana.x), ty(RIO_HALF_ISLAND_POIS.maracana.z), 28 * scale, 18 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff5df';
    ctx.beginPath();
    ctx.arc(tx(RIO_HALF_ISLAND_POIS.cristo.x), ty(RIO_HALF_ISLAND_POIS.cristo.z), 12 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Park lagoon & Arena dome
    ctx.fillStyle = '#238ca3';
    ctx.beginPath();
    ctx.arc(tx(SECOND_CITY_POIS.parkLake.x), ty(SECOND_CITY_POIS.parkLake.z), 12 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d3dae0';
    ctx.beginPath();
    ctx.arc(tx(SECOND_CITY_POIS.arenaCenter.x), ty(SECOND_CITY_POIS.arenaCenter.z), 14 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Escadaria & Pier
    ctx.fillStyle = '#b53a2e';
    ctx.fillRect(
      tx(ESCADARIA.minX),
      ty(ESCADARIA.endZ),
      (ESCADARIA.maxX - ESCADARIA.minX) * scale,
      (ESCADARIA.startZ - ESCADARIA.endZ) * scale,
    );
    ctx.fillStyle = '#8b6440';
    ctx.fillRect(
      tx(HARBOR_PIER.minX),
      ty(HARBOR_PIER.minZ),
      (HARBOR_PIER.maxX - HARBOR_PIER.minX) * scale,
      (HARBOR_PIER.maxZ - HARBOR_PIER.minZ) * scale,
    );

    // Bay Bridges
    for (const br of BAY_BRIDGES) {
      ctx.fillStyle = '#383e47';
      ctx.fillRect(
        tx(br.startX),
        ty(br.z - br.width / 2),
        (br.endX - br.startX) * scale,
        Math.max(4, br.width * scale),
      );
      ctx.strokeStyle = '#f5b841';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(tx(br.startX), ty(br.z));
      ctx.lineTo(tx(br.endX), ty(br.z));
      ctx.stroke();
    }

    // Road centerlines
    ctx.strokeStyle = 'rgba(226, 184, 62, 0.52)';
    ctx.lineWidth = 1;
    for (const r of HORIZONTAL_ROADS) {
      ctx.beginPath();
      ctx.moveTo(tx(r.minSpan), ty(r.coord));
      ctx.lineTo(tx(r.maxSpan), ty(r.coord));
      ctx.stroke();
    }
    for (const r of VERTICAL_ROADS) {
      ctx.beginPath();
      ctx.moveTo(tx(r.coord), ty(r.minSpan));
      ctx.lineTo(tx(r.coord), ty(r.maxSpan));
      ctx.stroke();
    }
    for (const r of NITEROI_H_ROADS) {
      ctx.beginPath();
      ctx.moveTo(tx(r.minSpan), ty(r.coord));
      ctx.lineTo(tx(r.maxSpan), ty(r.coord));
      ctx.stroke();
    }
    for (const r of NITEROI_V_ROADS) {
      ctx.beginPath();
      ctx.moveTo(tx(r.coord), ty(r.minSpan));
      ctx.lineTo(tx(r.coord), ty(r.maxSpan));
      ctx.stroke();
    }

    // World markers (drawn beneath region text badges so labels stay crisp)
    for (const m of snapshot.markers) {
      const mx = tx(m.x);
      const my = ty(m.z);
      ctx.beginPath();
      if (m.kind === 'mission') {
        ctx.fillStyle = '#ffd026';
        ctx.arc(mx, my, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#14110f';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else if (m.kind === 'shop') {
        ctx.fillStyle = '#38d9a9';
        ctx.arc(mx, my, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#14110f';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else if (m.kind === 'property') {
        ctx.fillStyle = m.label.includes('(Seu)') ? '#2ecc71' : '#f5b841';
        ctx.fillRect(mx - 3.8, my - 3.8, 7.6, 7.6);
        ctx.strokeStyle = '#14110f';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(mx - 3.8, my - 3.8, 7.6, 7.6);
      } else if (m.kind === 'police') {
        ctx.fillStyle = '#3b82f6';
        ctx.arc(mx, my, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ff3838';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (m.kind === 'collectible') {
        ctx.fillStyle = '#ffd659';
        ctx.strokeStyle = '#14110f';
        ctx.lineWidth = 1.1;
        ctx.moveTo(mx, my - 3.6);
        ctx.lineTo(mx + 3.6, my);
        ctx.lineTo(mx, my + 3.6);
        ctx.lineTo(mx - 3.6, my);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = m.kind === 'garage' ? '#45e0a8' : m.kind === 'repair' ? '#58b4ff' : '#d89b42';
        ctx.fillRect(mx - 3.2, my - 3.2, 6.4, 6.4);
        ctx.strokeStyle = '#14110f';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(mx - 3.2, my - 3.2, 6.4, 6.4);
      }
    }

    const drawBadge = (
      label: string,
      cx: number,
      cy: number,
      opts: { bg: string; color: string; font: string; border?: string; dotColor?: string },
    ) => {
      ctx.font = opts.font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const padX = opts.dotColor ? 7 : 6;
      const dotExtra = opts.dotColor ? 8 : 0;
      const tw = ctx.measureText(label).width;
      const bw = tw + padX * 2 + dotExtra;
      const bh = 16;
      ctx.fillStyle = opts.bg;
      ctx.fillRect(cx - bw / 2, cy - bh / 2, bw, bh);
      if (opts.border) {
        ctx.strokeStyle = opts.border;
        ctx.lineWidth = 1;
        ctx.strokeRect(cx - bw / 2 + 0.5, cy - bh / 2 + 0.5, bw - 1, bh - 1);
      }
      if (opts.dotColor) {
        ctx.fillStyle = opts.dotColor;
        ctx.beginPath();
        ctx.arc(cx - bw / 2 + padX + 2.5, cy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = opts.color;
      ctx.fillText(label, cx + dotExtra / 2, cy + 0.5);
    };

    // Major city headers placed cleanly away from markers and landmarks
    drawBadge('VICE RIO CITY', tx(-15), ty(198), {
      bg: 'rgba(20, 17, 14, 0.88)',
      border: 'rgba(245, 184, 65, 0.65)',
      color: '#f5b841',
      font: 'bold 11px system-ui, sans-serif',
    });
    drawBadge('SÃO CARIOCA', tx(575), ty(-206), {
      bg: 'rgba(20, 17, 14, 0.88)',
      border: 'rgba(245, 184, 65, 0.65)',
      color: '#f5b841',
      font: 'bold 11px system-ui, sans-serif',
    });

    // Iconic landmark callouts (offset so none collide with region labels)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = '#fff5df';
    const landmarks = [
      { label: 'Maracanã', x: RIO_HALF_ISLAND_POIS.maracana.x, z: RIO_HALF_ISLAND_POIS.maracana.z - 68 },
      { label: 'Cristo', x: RIO_HALF_ISLAND_POIS.cristo.x, z: RIO_HALF_ISLAND_POIS.cristo.z - 42 },
      { label: 'Hotel Fantasma', x: MEGA_POIS.hotelFantasma.x, z: MEGA_POIS.hotelFantasma.z - 28 },
      { label: 'Farol', x: MEGA_POIS.ilhaDoSolLighthouse.x, z: MEGA_POIS.ilhaDoSolLighthouse.z + 36 },
      { label: 'Reserva Floresta', x: -232, z: -330 },
      { label: 'Forte do Boleto', x: -725, z: 215 },
      { label: 'Cervejaria 1928', x: 1068, z: -222 },
    ];
    for (const lm of landmarks) {
      const lx = tx(lm.x);
      const ly = ty(lm.z);
      ctx.strokeStyle = 'rgba(14, 12, 10, 0.88)';
      ctx.lineWidth = 3;
      ctx.strokeText(lm.label, lx, ly);
      ctx.fillStyle = '#fff5df';
      ctx.fillText(lm.label, lx, ly);
    }

    // Phase 6 major region labels (readable names; green dot highlights visited regions)
    const visited = new Set(snapshot.visitedDistricts);
    for (const d of MEGA_REGION_LABELS) {
      const isVisited = visited.has(d.id);
      drawBadge(d.name, tx(d.x), ty(d.z), {
        bg: isVisited ? 'rgba(18, 22, 19, 0.86)' : 'rgba(16, 18, 20, 0.62)',
        border: isVisited ? 'rgba(103, 224, 151, 0.55)' : 'rgba(245, 231, 207, 0.16)',
        color: isVisited ? '#fff8e8' : 'rgba(232, 224, 210, 0.84)',
        font: 'bold 10.5px system-ui, sans-serif',
        dotColor: isVisited ? '#67e097' : undefined,
      });
    }

    // Compass rose (N) & 500 m scale bar
    const compassX = w - 34;
    const compassY = 34;
    ctx.fillStyle = 'rgba(16, 18, 20, 0.72)';
    ctx.beginPath();
    ctx.arc(compassX, compassY, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 184, 65, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#f5b841';
    ctx.beginPath();
    ctx.moveTo(compassX, compassY - 12);
    ctx.lineTo(compassX + 4, compassY - 2);
    ctx.lineTo(compassX - 4, compassY - 2);
    ctx.closePath();
    ctx.fill();
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = '#fff5df';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', compassX, compassY + 7);

    const barMeters = 500;
    const barPx = barMeters * scale;
    const scaleLabel = '500 m · Mapa 3,8 × 2,7 km (10,3 km²)';
    ctx.font = 'bold 10px monospace';
    const labelW = ctx.measureText(scaleLabel).width;
    const boxW = Math.max(barPx + 14, labelW + 20);
    const bx = 22;
    const by = h - 22;
    ctx.fillStyle = 'rgba(16, 18, 20, 0.78)';
    ctx.beginPath();
    ctx.roundRect(bx - 8, by - 19, boxW, 28, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 231, 207, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = '#fff5df';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx, by - 3);
    ctx.lineTo(bx, by + 2);
    ctx.lineTo(bx + barPx, by + 2);
    ctx.lineTo(bx + barPx, by - 3);
    ctx.stroke();
    ctx.fillStyle = '#fff5df';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(scaleLabel, bx, by - 9);

    // Player arrow
    const px = tx(snapshot.playerX);
    const py = ty(snapshot.playerZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-snapshot.facingYaw + Math.PI);
    ctx.fillStyle = '#fff9ee';
    ctx.strokeStyle = '#14110f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.8, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.8, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [snapshot, mode]);

  const playerUv = worldToOfficialMapUV(snapshot.playerX, snapshot.playerZ);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/84 p-3 sm:p-4"
      role="dialog"
      aria-label="Mapa de Vice Rio City e São Carioca"
    >
      <div className="flex w-full max-w-5xl flex-col gap-2.5 rounded-lg border border-amber-200/30 bg-[#171513] p-3 sm:p-4 shadow-2xl max-h-[94vh]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-100/15 pb-2">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold tracking-wide text-amber-100 uppercase">
              Vice Rio City &amp; São Carioca
            </h2>
            <p className="text-[11px] sm:text-xs text-amber-100/65">
              {snapshot.visitedDistricts.length}/{MAJOR_DISTRICT_IDS.length} bairros &amp; regiões · Boletos {collectiblesFound}/{collectiblesTotal} · 10,3 km² jogáveis · M ou Esc
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded border border-amber-100/25 overflow-hidden">
              <button
                type="button"
                onClick={() => setMode('oficial')}
                className={`px-2.5 py-1 text-xs font-bold cursor-pointer ${
                  mode === 'oficial' ? 'bg-[#f5b841] text-[#171310]' : 'bg-[#26211d] text-amber-100/80'
                }`}
              >
                Mapa Oficial
              </button>
              <button
                type="button"
                onClick={() => setMode('tatico')}
                className={`px-2.5 py-1 text-xs font-bold cursor-pointer ${
                  mode === 'tatico' ? 'bg-[#f5b841] text-[#171310]' : 'bg-[#26211d] text-amber-100/80'
                }`}
              >
                Mapa Tático
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 rounded border border-amber-100/25 bg-amber-100/10 px-3 py-1 text-xs font-bold text-amber-50 hover:bg-amber-100/20 cursor-pointer"
            >
              <X className="h-4 w-4" />
              Fechar
            </button>
          </div>
        </div>

        {mode === 'oficial' ? (
          <div className="flex flex-col gap-1.5 sm:relative sm:block">
            <div className="relative w-full overflow-hidden rounded border border-amber-100/25 bg-[#0c3142]">
              <img
                src="/assets/aistudio/image_93416030.png"
                alt="Mapa Oficial de Vice Rio City e São Carioca"
                className="block w-full h-auto max-h-[68vh] object-contain mx-auto"
              />
              {/* Highlight live playable region markers over official map image */}
              {snapshot.markers
                .filter((m) => m.kind === 'mission' || m.kind === 'property' || m.kind === 'shop' || m.kind === 'collectible')
                .map((m) => {
                  const uv = worldToOfficialMapUV(m.x, m.z);
                  if (m.kind === 'collectible') {
                    return (
                      <span
                        key={m.id}
                        title={m.label}
                        className="absolute -translate-x-1/2 -translate-y-1/2 h-2 w-2 rotate-45 border border-[#14110f] bg-[#ffd659] shadow"
                        style={{ left: `${uv.u * 100}%`, top: `${uv.v * 100}%` }}
                      />
                    );
                  }
                  const bg =
                    m.kind === 'mission'
                      ? 'bg-[#ffd026]'
                      : m.kind === 'shop'
                        ? 'bg-[#38d9a9]'
                        : m.label.includes('(Seu)')
                          ? 'bg-[#2ecc71]'
                          : 'bg-[#f5b841]';
                  return (
                    <span
                      key={m.id}
                      title={m.label}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 h-3 w-3 rounded-full border border-[#14110f] shadow ${bg}`}
                      style={{ left: `${uv.u * 100}%`, top: `${uv.v * 100}%` }}
                    />
                  );
                })}
              {/* Live Player Pin */}
              <div
                title="Você está aqui"
                className="absolute -translate-x-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#14110f] bg-white shadow-lg"
                style={{ left: `${playerUv.u * 100}%`, top: `${playerUv.v * 100}%` }}
              >
                <span className="h-2 w-2 rounded-full bg-[#e64b3c]" />
              </div>
            </div>
            <div className="rounded-[2px] bg-[#14110f]/90 border border-amber-100/25 px-2.5 py-1 text-[10px] sm:text-[11px] text-amber-50 sm:absolute sm:bottom-2 sm:left-2 sm:max-w-[calc(100%-1rem)]">
              <strong className="text-[#67e097]">Mapa completo jogável (10,3 km²):</strong> Vice Rio, São Carioca, Cabo do Oeste, Barra, Pico Neblina, Aeroporto, Marina do Sol, Ponta dos Pescadores e Ilha do Sol
            </div>
          </div>
        ) : (
          <div className="flex w-full items-center justify-center rounded border border-amber-100/20 bg-[#0d4e63] overflow-hidden">
            <canvas
              ref={canvasRef}
              width={1080}
              height={700}
              className="block max-h-[68vh] max-w-full w-auto h-auto"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] sm:text-[11px] font-medium text-amber-100/80">
          <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full bg-[#ffd026]" /> História / Atividade</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full bg-[#38d9a9]" /> Lojas (3)</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 bg-[#f5b841]" /> Imóveis (4)</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 bg-[#45e0a8]" /> Garagens (2)</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 bg-[#58b4ff]" /> Oficinas (2)</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 bg-[#d89b42]" /> Interiores (3)</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full bg-[#3b82f6] ring-1 ring-[#ff3838]" /> PMVR</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-2 w-2 rotate-45 bg-[#ffd659] border border-[#14110f]" /> Boleto dourado</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full bg-white ring-1 ring-[#e64b3c]" /> Você</span>
        </div>
      </div>
    </div>
  );
}
