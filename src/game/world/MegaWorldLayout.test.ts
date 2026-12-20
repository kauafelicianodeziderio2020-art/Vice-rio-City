import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getMegaRegionElevation,
  isInsideMegaLand,
  isOnMegaRoad,
  MAJOR_MEGA_REGION_IDS,
  MEGA_HIGHWAYS,
  MEGA_POIS,
  MEGA_REGIONS,
  MEGA_WORLD_BOUNDS,
  megaWorldToOfficialMapUV,
} from './MegaWorldLayout';
import { groundHeightAt, WATER_LEVEL } from './Terrain';

test('MEGA_WORLD_BOUNDS spans 3800x2700m with 18 regions and 17 major districts', () => {
  assert.equal(MEGA_WORLD_BOUNDS.maxX - MEGA_WORLD_BOUNDS.minX, 3800);
  assert.equal(MEGA_WORLD_BOUNDS.maxZ - MEGA_WORLD_BOUNDS.minZ, 2700);
  assert.equal(MEGA_REGIONS.length, 18);
  assert.equal(MAJOR_MEGA_REGION_IDS.length, 17);
  assert.equal(MEGA_HIGHWAYS.length, 28);
});

test('getMegaRegionElevation returns arched bridges, flat airport runway, and submerged Barra lagoon', () => {
  const bridgeMid = getMegaRegionElevation(1360, 390);
  const bridgeEnd = getMegaRegionElevation(1360, 220);
  assert.ok(bridgeMid !== null && bridgeEnd !== null && bridgeMid > bridgeEnd + 5);

  const pescBridgeMid = getMegaRegionElevation(825, 400);
  assert.ok(pescBridgeMid !== null && pescBridgeMid > 5);

  const viaductMid = getMegaRegionElevation(121, -510);
  assert.ok(viaductMid !== null && viaductMid > 21);

  assert.equal(getMegaRegionElevation(MEGA_POIS.aeroportoRunway.x, MEGA_POIS.aeroportoRunway.z), 1.6);
  const lagoonY = getMegaRegionElevation(MEGA_POIS.barraLagoon.x, MEGA_POIS.barraLagoon.z);
  assert.ok(lagoonY !== null && lagoonY < WATER_LEVEL);
});

test('isOnMegaRoad and isInsideMegaLand detect highways, Ilha do Sol, Cabo do Oeste, and Ponta dos Pescadores', () => {
  assert.equal(isOnMegaRoad(-400, -4), true);
  assert.equal(isOnMegaRoad(-1100, -4), true);
  assert.equal(isOnMegaRoad(1360, 390), true);
  assert.equal(isInsideMegaLand(1400, 640), true);
  assert.equal(isInsideMegaLand(-1110, 10), true);
  assert.equal(isInsideMegaLand(825, 670), true);
  assert.equal(isInsideMegaLand(-90, -1090), true);
  assert.equal(isInsideMegaLand(1920, 10), true);
  assert.equal(isInsideMegaLand(-1420, 1280), false);
});

test('expanded world preserves core Vice Rio spawn boardwalk and Copabacana ocean water', () => {
  assert.ok(groundHeightAt(0, 6.4) > WATER_LEVEL);
  assert.ok(groundHeightAt(0, 36) < WATER_LEVEL);
  const uv = megaWorldToOfficialMapUV(1400, 640);
  assert.ok(uv.u >= 0.03 && uv.u <= 0.97 && uv.v >= 0.03 && uv.v <= 0.97);
});
