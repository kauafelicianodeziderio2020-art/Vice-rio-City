import assert from 'node:assert/strict';
import test from 'node:test';
import { getDistrictAt, MAJOR_DISTRICT_IDS } from './Districts';
import {
  BAY_BRIDGES,
  getBridgeElevationAt,
  isInBayWater,
  isOnBridgeRoad,
  NITEROI_BLOCKS,
  NITEROI_H_ROADS,
  NITEROI_INTERSECTIONS,
  NITEROI_V_ROADS,
  WORLD_BOUNDS,
} from './SecondCityLayout';
import { groundHeightAt, getSurfaceType } from './Terrain';

test('Niterói do Pix defines 6x5 road grid with 30 intersections and 20 blocks', () => {
  assert.equal(NITEROI_H_ROADS.length, 5);
  assert.equal(NITEROI_V_ROADS.length, 6);
  assert.equal(NITEROI_INTERSECTIONS.length, 30);
  assert.equal(NITEROI_BLOCKS.length, 20);
  assert.equal(MAJOR_DISTRICT_IDS.length, 37);
  assert.equal(WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX, 964);
});

test('bay bridges span Baía de Guanabarata continuously and elevate above bay water', () => {
  assert.equal(BAY_BRIDGES.length, 2);
  const main = BAY_BRIDGES[0];
  const midX = (main.startX + main.endX) / 2;

  assert.equal(isOnBridgeRoad(midX, main.z), true);
  assert.equal(isInBayWater(midX, main.z), false);
  const crestY = getBridgeElevationAt(midX, main.z);
  assert.ok(crestY !== null && crestY > 5.8, `expected bridge crest > 5.8m, got ${crestY}`);
  assert.ok(Math.abs(groundHeightAt(midX, main.z) - crestY) < 1e-4);
  assert.equal(getSurfaceType(midX, main.z), 'asphalt');

  // Mid-bay away from both bridges must be flagged as open water
  assert.equal(isInBayWater(290, -68), true);
  assert.equal(getBridgeElevationAt(290, -68), null);
});

test('getDistrictAt resolves bridge zones and all Niterói do Pix districts', () => {
  assert.equal(getDistrictAt(290, -4).id, 'ponte-boleto-longo');
  assert.equal(getDistrictAt(290, -128).id, 'via-expressa-baia');
  assert.equal(getDistrictAt(290, -68).id, 'baia-guanabarata');
  assert.equal(getDistrictAt(465, -4).id, 'niteroi-orla');
  assert.equal(getDistrictAt(455, -55).id, 'niteroi-fintech');
  assert.equal(getDistrictAt(568, -28).id, 'niteroi-arena');
  assert.equal(getDistrictAt(568, -80).id, 'niteroi-parque');
  assert.equal(getDistrictAt(636, -124).id, 'niteroi-refinaria');
  assert.equal(getDistrictAt(710, -76).id, 'niteroi-autodromo');
  assert.equal(getDistrictAt(455, -128).id, 'niteroi-vila-tech');
});
