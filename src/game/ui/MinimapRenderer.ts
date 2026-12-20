import type { AabbCollider, InspectableLandmark } from '../core/types';
import type { Point2D } from '../npcs/NpcLogic';
import type { VehicleMarker } from '../traffic/TrafficManager';
import {
  CITY_BLOCKS,
  ESCADARIA,
  HARBOR_PIER,
  HORIZONTAL_ROADS,
  VERTICAL_ROADS,
  WORLD_POIS,
} from '../world/CityLayout';
import {
  getOrganicRegionPolygon,
  MEGA_HIGHWAYS,
  MEGA_POIS,
  MEGA_REGIONS,
  MEGA_WORLD_BOUNDS,
} from '../world/MegaWorldLayout';
import { RIO_HALF_ISLAND_POIS } from '../world/RioGeography';
import {
  BAY_BRIDGES,
  NITEROI_BLOCKS,
  NITEROI_H_ROADS,
  NITEROI_V_ROADS,
  SECOND_CITY_POIS,
} from '../world/SecondCityLayout';

export interface MinimapState {
  playerX: number;
  playerZ: number;
  facingYaw: number;
  cameraYaw: number;
  colliders: readonly AabbCollider[];
  landmarks: readonly InspectableLandmark[];
  vehicles: readonly VehicleMarker[];
  npcs: readonly Point2D[];
  missionMarker?: { x: number; z: number } | null;
  wantedActive?: boolean;
  elapsed?: number;
}

/**
 * Compact classic-GTA local radar strictly showing a ~92m radius window around
 * the player (never the entire expanded dual-city map — full map lives in WorldMapModal).
 */
export function drawMinimap(canvas: HTMLCanvasElement, state: MinimapState): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const {
    playerX,
    playerZ,
    facingYaw,
    cameraYaw,
    colliders,
    landmarks,
    vehicles,
    npcs,
    missionMarker,
    wantedActive = false,
    elapsed = 0,
  } = state;

  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const scale = w / 92; // Local ~92m crop

  const toX = (wx: number) => cx + (wx - playerX) * scale;
  const toY = (wz: number) => cy + (wz - playerZ) * scale;

  ctx.save();

  // Deep ocean background so outer coastlines read cleanly anywhere on the 10.26 km² map
  ctx.fillStyle = '#0e5b73';
  ctx.fillRect(0, 0, w, h);

  // Expanded Mega World landmasses (organic curved coastlines matching 3D terrain & World Map)
  for (let i = 0; i < MEGA_REGIONS.length; i++) {
    const r = MEGA_REGIONS[i];
    if (r.id === 'hotel-fantasma') continue;
    ctx.fillStyle =
      r.biome === 'beach'
        ? '#cfb584'
        : r.biome === 'airport'
          ? '#464d56'
          : r.biome === 'port'
            ? '#525961'
            : r.biome === 'rural'
              ? '#456b38'
              : '#335836';
    const poly = getOrganicRegionPolygon(r, 24);
    ctx.beginPath();
    const last = poly[poly.length - 1];
    ctx.moveTo((toX(last.x) + toX(poly[0].x)) * 0.5, (toY(last.z) + toY(poly[0].z)) * 0.5);
    for (let j = 0; j < poly.length; j++) {
      const curr = poly[j];
      const next = poly[(j + 1) % poly.length];
      ctx.quadraticCurveTo(
        toX(curr.x),
        toY(curr.z),
        (toX(curr.x) + toX(next.x)) * 0.5,
        (toY(curr.z) + toY(next.z)) * 0.5,
      );
    }
    ctx.closePath();
    ctx.fill();
  }

  // Barra Lagoon
  ctx.fillStyle = '#187c94';
  ctx.beginPath();
  ctx.ellipse(
    toX(MEGA_POIS.barraLagoon.x),
    toY(MEGA_POIS.barraLagoon.z),
    MEGA_POIS.barraLagoon.rx * scale,
    MEGA_POIS.barraLagoon.rz * scale,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  // Airport Runway 09/27
  ctx.fillStyle = '#252930';
  ctx.fillRect(
    toX(MEGA_POIS.aeroportoRunway.x - MEGA_POIS.aeroportoRunway.length / 2),
    toY(MEGA_POIS.aeroportoRunway.z - MEGA_POIS.aeroportoRunway.width / 2),
    MEGA_POIS.aeroportoRunway.length * scale,
    MEGA_POIS.aeroportoRunway.width * scale,
  );

  // Mega Highways, Viaducts & Dirt Roads
  for (let i = 0; i < MEGA_HIGHWAYS.length; i++) {
    const seg = MEGA_HIGHWAYS[i];
    ctx.strokeStyle =
      seg.surface === 'viaduct'
        ? '#e5b33d'
        : seg.surface === 'dirt'
          ? '#96774d'
          : '#2d3239';
    ctx.lineWidth = Math.max(2, seg.width * scale * 0.9);
    ctx.beginPath();
    ctx.moveTo(toX(seg.x1), toY(seg.z1));
    ctx.lineTo(toX(seg.x2), toY(seg.z2));
    ctx.stroke();
  }

  // Core Vice Rio hillside green & Maracanã/Cristo backdrop
  ctx.fillStyle = '#2e5030';
  ctx.fillRect(toX(-245), toY(-265), 441 * scale, 280 * scale);
  ctx.fillStyle = '#e5e2db';
  ctx.beginPath();
  ctx.ellipse(toX(RIO_HALF_ISLAND_POIS.maracana.x), toY(RIO_HALF_ISLAND_POIS.maracana.z), 52 * scale, 40 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e8a3d';
  ctx.beginPath();
  ctx.ellipse(toX(RIO_HALF_ISLAND_POIS.maracana.x), toY(RIO_HALF_ISLAND_POIS.maracana.z), 30 * scale, 20 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff5df';
  ctx.beginPath();
  ctx.arc(toX(RIO_HALF_ISLAND_POIS.cristo.x), toY(RIO_HALF_ISLAND_POIS.cristo.z), 10 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Baía de Guanabarata open water channel (between Vice Rio x=194 and Niterói x=386)
  ctx.fillStyle = '#146d87';
  ctx.fillRect(toX(194), toY(-210), 192 * scale, 260 * scale);

  // Vice Rio City asphalt grid background
  ctx.fillStyle = '#292c31';
  ctx.fillRect(toX(-194), toY(-134), 388 * scale, 136 * scale);

  // Niterói do Pix asphalt grid background
  ctx.fillStyle = '#2a2f35';
  ctx.fillRect(toX(390), toY(-154), 362 * scale, 158 * scale);

  // City blocks (Vice Rio City)
  for (let i = 0; i < CITY_BLOCKS.length; i++) {
    const b = CITY_BLOCKS[i];
    ctx.fillStyle = b.id.endsWith('-0')
      ? '#66635e'
      : b.id === 'block-1-2'
        ? '#7d6e5e'
        : '#746d62';
    ctx.fillRect(toX(b.minX), toY(b.minZ), (b.maxX - b.minX) * scale, (b.maxZ - b.minZ) * scale);
  }

  // City blocks (Niterói do Pix)
  for (let i = 0; i < NITEROI_BLOCKS.length; i++) {
    const b = NITEROI_BLOCKS[i];
    ctx.fillStyle = b.id === 'n-block-1-2' || b.id === 'n-block-2-2'
      ? '#3e6d44'
      : b.id === 'n-block-0-2'
        ? '#7a756c'
        : b.id.endsWith('-4')
          ? '#4b4e54'
          : '#6a727a';
    ctx.fillRect(toX(b.minX), toY(b.minZ), (b.maxX - b.minX) * scale, (b.maxZ - b.minZ) * scale);
  }

  // Niterói park lagoon & Arena circle
  ctx.fillStyle = '#24899e';
  ctx.beginPath();
  ctx.arc(toX(SECOND_CITY_POIS.parkLake.x), toY(SECOND_CITY_POIS.parkLake.z), 12 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfd5db';
  ctx.beginPath();
  ctx.arc(toX(SECOND_CITY_POIS.arenaCenter.x), toY(SECOND_CITY_POIS.arenaCenter.z), 14 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Plaza, futsal, parking lot & Posto accents
  ctx.fillStyle = '#9c9282';
  ctx.fillRect(toX(16), toY(-77), 28 * scale, 23 * scale);
  ctx.fillStyle = '#265c82';
  ctx.fillRect(toX(69.5), toY(-72.5), 26 * scale, 14 * scale);
  ctx.fillStyle = '#536158';
  ctx.fillRect(toX(-24.8), toY(-33.0), 17.5 * scale, 17.5 * scale);
  ctx.fillStyle = '#0f6a3c';
  ctx.fillRect(toX(-22.8), toY(-27.1), 13.6 * scale, 8.2 * scale);

  // Escadaria & Mirante
  ctx.fillStyle = '#b53a2e';
  ctx.fillRect(
    toX(ESCADARIA.minX),
    toY(ESCADARIA.endZ),
    (ESCADARIA.maxX - ESCADARIA.minX) * scale,
    (ESCADARIA.startZ - ESCADARIA.endZ) * scale,
  );
  ctx.fillStyle = '#9e9585';
  ctx.fillRect(
    toX(ESCADARIA.miranteMinX),
    toY(ESCADARIA.miranteEndZ),
    (ESCADARIA.miranteMaxX - ESCADARIA.miranteMinX) * scale,
    (ESCADARIA.endZ - ESCADARIA.miranteEndZ) * scale,
  );

  // Bay bridges decks
  for (let i = 0; i < BAY_BRIDGES.length; i++) {
    const br = BAY_BRIDGES[i];
    ctx.fillStyle = '#363b42';
    ctx.fillRect(
      toX(br.startX),
      toY(br.z - br.width / 2),
      (br.endX - br.startX) * scale,
      br.width * scale,
    );
    ctx.strokeStyle = 'rgba(235, 194, 72, 0.85)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(toX(br.startX), toY(br.z));
    ctx.lineTo(toX(br.endX), toY(br.z));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Road dashed centerlines (both cities)
  ctx.strokeStyle = 'rgba(222, 178, 56, 0.7)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  for (let i = 0; i < HORIZONTAL_ROADS.length; i++) {
    const r = HORIZONTAL_ROADS[i];
    ctx.beginPath();
    ctx.moveTo(toX(r.minSpan), toY(r.coord));
    ctx.lineTo(toX(r.maxSpan), toY(r.coord));
    ctx.stroke();
  }
  for (let i = 0; i < VERTICAL_ROADS.length; i++) {
    const r = VERTICAL_ROADS[i];
    ctx.beginPath();
    ctx.moveTo(toX(r.coord), toY(r.minSpan));
    ctx.lineTo(toX(r.coord), toY(r.maxSpan));
    ctx.stroke();
  }
  for (let i = 0; i < NITEROI_H_ROADS.length; i++) {
    const r = NITEROI_H_ROADS[i];
    ctx.beginPath();
    ctx.moveTo(toX(r.minSpan), toY(r.coord));
    ctx.lineTo(toX(r.maxSpan), toY(r.coord));
    ctx.stroke();
  }
  for (let i = 0; i < NITEROI_V_ROADS.length; i++) {
    const r = NITEROI_V_ROADS[i];
    ctx.beginPath();
    ctx.moveTo(toX(r.coord), toY(r.minSpan));
    ctx.lineTo(toX(r.coord), toY(r.maxSpan));
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Calçadão, ciclovia, beach & ocean (Vice Rio trimmed cleanly at x=194)
  ctx.fillStyle = '#e1d8c8';
  ctx.fillRect(toX(-198), toY(2.1), 392 * scale, 8.2 * scale);
  ctx.fillStyle = '#9e4332';
  ctx.fillRect(toX(-198), toY(2.2), 392 * scale, 1.65 * scale);
  ctx.fillStyle = '#dfc593';
  ctx.fillRect(toX(-198), toY(10.3), 392 * scale, 17.8 * scale);

  // Niterói do Pix southern boardwalk & beach
  ctx.fillStyle = '#e1d8c8';
  ctx.fillRect(toX(386), toY(2.1), 380 * scale, 8.2 * scale);
  ctx.fillStyle = '#dfc593';
  ctx.fillRect(toX(386), toY(10.3), 380 * scale, 17.8 * scale);

  // Atlantic Ocean
  ctx.fillStyle = '#1b829b';
  ctx.fillRect(toX(-240), toY(27.8), 1080 * scale, 140 * scale);
  ctx.fillStyle = 'rgba(236, 249, 255, 0.52)';
  ctx.fillRect(toX(-240), toY(27.2), 1080 * scale, 1.2 * scale);

  // Pier
  ctx.fillStyle = '#8b6440';
  ctx.fillRect(
    toX(HARBOR_PIER.minX),
    toY(HARBOR_PIER.minZ),
    (HARBOR_PIER.maxX - HARBOR_PIER.minX) * scale,
    (HARBOR_PIER.maxZ - HARBOR_PIER.minZ) * scale,
  );

  // Playable world border
  ctx.strokeStyle = 'rgba(255, 245, 224, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(
    toX(MEGA_WORLD_BOUNDS.minX),
    toY(MEGA_WORLD_BOUNDS.minZ),
    (MEGA_WORLD_BOUNDS.maxX - MEGA_WORLD_BOUNDS.minX) * scale,
    (MEGA_WORLD_BOUNDS.maxZ - MEGA_WORLD_BOUNDS.minZ) * scale,
  );

  // Building footprints
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.kind !== 'building' && c.kind !== 'kiosk' && c.kind !== 'container') continue;
    const rx = toX(c.minX);
    const ry = toY(c.minZ);
    const rw = (c.maxX - c.minX) * scale;
    const rh = (c.maxZ - c.minZ) * scale;
    if (rx + rw < -4 || rx > w + 4 || ry + rh < -4 || ry > h + 4) continue;
    ctx.fillStyle = c.color ?? '#b8a898';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = 'rgba(18, 15, 13, 0.55)';
    ctx.lineWidth = 0.85;
    ctx.strokeRect(rx, ry, rw, rh);
  }

  // POI badges (both cities)
  const pois: { x: number; z: number; color: string }[] = [
    { x: WORLD_POIS.garage.x, z: WORLD_POIS.garage.z, color: '#45e0a8' },
    { x: WORLD_POIS.repair.x, z: WORLD_POIS.repair.z, color: '#58b4ff' },
    { x: WORLD_POIS.barDoor.x, z: WORLD_POIS.barDoor.z, color: '#d89b42' },
    { x: WORLD_POIS.depotDoor.x, z: WORLD_POIS.depotDoor.z, color: '#d89b42' },
    { x: SECOND_CITY_POIS.garageEast.x, z: SECOND_CITY_POIS.garageEast.z, color: '#45e0a8' },
    { x: SECOND_CITY_POIS.repairEast.x, z: SECOND_CITY_POIS.repairEast.z, color: '#58b4ff' },
    { x: SECOND_CITY_POIS.cafeDoor.x, z: SECOND_CITY_POIS.cafeDoor.z, color: '#d89b42' },
    { x: SECOND_CITY_POIS.raceStart.x, z: SECOND_CITY_POIS.raceStart.z, color: '#ff8b3d' },
    { x: SECOND_CITY_POIS.courierStart.x, z: SECOND_CITY_POIS.courierStart.z, color: '#4ee6f5' },
  ];
  for (const p of pois) {
    const px = toX(p.x);
    const py = toY(p.z);
    if (px < 4 || px > w - 4 || py < 4 || py > h - 4) continue;
    ctx.fillStyle = p.color;
    ctx.strokeStyle = '#141210';
    ctx.lineWidth = 1.2;
    ctx.fillRect(px - 3, py - 3, 6, 6);
    ctx.strokeRect(px - 3, py - 3, 6, 6);
  }

  // NPCs
  ctx.fillStyle = 'rgba(255, 226, 178, 0.78)';
  for (let i = 0; i < npcs.length; i++) {
    const nx = toX(npcs[i].x);
    const ny = toY(npcs[i].z);
    if (nx < -2 || nx > w + 2 || ny < -2 || ny > h + 2) continue;
    ctx.fillRect(nx - 1.1, ny - 1.1, 2.2, 2.2);
  }

  // Vehicles (flashing red/blue blips for police during chase)
  const policeFlash = Math.floor(elapsed * 7) % 2 === 0;
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    const vx = toX(v.x);
    const vy = toY(v.z);
    if (vx < -6 || vx > w + 6 || vy < -6 || vy > h + 6) continue;
    if (v.isPolice && wantedActive) {
      ctx.fillStyle = policeFlash ? '#ff3a3a' : '#3a8bff';
      ctx.beginPath();
      ctx.arc(vx, vy, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#14110f';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      ctx.save();
      ctx.translate(vx, vy);
      ctx.rotate(-v.yaw + Math.PI);
      ctx.fillStyle = v.isStolen ? '#ff8b3d' : v.isParked ? 'rgba(185, 182, 175, 0.8)' : v.color;
      ctx.strokeStyle = 'rgba(16, 14, 12, 0.75)';
      ctx.lineWidth = 0.8;
      ctx.fillRect(-1.8, -3.0, 3.6, 6.0);
      ctx.strokeRect(-1.8, -3.0, 3.6, 6.0);
      ctx.restore();
    }
  }

  // Landmarks
  for (let i = 0; i < landmarks.length; i++) {
    const lm = landmarks[i];
    const lx = toX(lm.x);
    const ly = toY(lm.z);
    if (lx < -5 || lx > w + 5 || ly < -5 || ly > h + 5) continue;
    ctx.fillStyle = '#f5c332';
    ctx.strokeStyle = '#191512';
    ctx.lineWidth = 1;
    ctx.fillRect(lx - 2, ly - 2, 4, 4);
  }

  // Mission objective pulsing beacon (clamped to radar edge if outside range!)
  if (missionMarker) {
    const rawX = toX(missionMarker.x);
    const rawY = toY(missionMarker.z);
    const pad = 9;
    const mx = Math.max(pad, Math.min(w - pad, rawX));
    const my = Math.max(pad, Math.min(h - pad, rawY));
    const pulse = 5.2 + Math.sin(elapsed * 6) * 1.6;
    ctx.fillStyle = '#ffd026';
    ctx.strokeStyle = '#14110f';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(mx, my, pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Camera FOV wedge
  const lookAngle = Math.atan2(-Math.cos(cameraYaw), -Math.sin(cameraYaw));
  ctx.fillStyle = 'rgba(255, 245, 218, 0.16)';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, 26, lookAngle - 0.42, lookAngle + 0.42);
  ctx.closePath();
  ctx.fill();

  // Player directional arrow
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-facingYaw + Math.PI);
  ctx.fillStyle = '#fff9ee';
  ctx.strokeStyle = '#14110f';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(0, -6.2);
  ctx.lineTo(4.5, 4.8);
  ctx.lineTo(0, 2.5);
  ctx.lineTo(-4.5, 4.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Border (pulses blue/red during active police chase!)
  if (wantedActive) {
    ctx.strokeStyle = policeFlash ? 'rgba(255, 64, 64, 0.92)' : 'rgba(64, 148, 255, 0.92)';
    ctx.lineWidth = 4;
  } else {
    ctx.strokeStyle = 'rgba(20, 16, 13, 0.78)';
    ctx.lineWidth = 4;
  }
  ctx.strokeRect(0, 0, w, h);
  ctx.restore();
}
