import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GEOGRAPHY_REPORT_MAPPING,
  isInsideLandmarkClearZone,
  isInsideMaracanaClearZone,
  RIO_HALF_ISLAND_POIS,
  worldToOfficialMapUV,
} from './RioGeography';
import { ESCADARIA } from './CityLayout';
import { HIGHWAY_GANTRIES } from './Phase7WorldPolish';
import { CURB_HEIGHT, getSurfaceType, groundHeightAt } from './Terrain';
import { generateHillsideHouseSpots } from './UrbanDetailsBuilder';

test('worldToOfficialMapUV projects both islands cleanly within normalized bounds', () => {
  const cristo = worldToOfficialMapUV(RIO_HALF_ISLAND_POIS.cristo.x, RIO_HALF_ISLAND_POIS.cristo.z);
  const lebrao = worldToOfficialMapUV(RIO_HALF_ISLAND_POIS.lebrao.x, RIO_HALF_ISLAND_POIS.lebrao.z);
  const saoCarioca = worldToOfficialMapUV(520, -60);

  assert.ok(cristo.u >= 0.2 && cristo.u <= 0.55);
  assert.ok(cristo.v < lebrao.v); // Cristo is north of Lebrão
  assert.ok(saoCarioca.u > cristo.u); // East island sits right of Vice Rio
  assert.ok(GEOGRAPHY_REPORT_MAPPING.length >= 3);
});

test('Maracanã clear zone protects bowl, esplanade, all 4 gates, M2 pad, and approach avenues', () => {
  const { x: mx, z: mz } = RIO_HALF_ISLAND_POIS.maracana;
  assert.equal(isInsideMaracanaClearZone(mx, mz), true); // pitch center
  assert.equal(isInsideMaracanaClearZone(mx, mz + 48), true); // South Gate M2 pad
  assert.equal(isInsideMaracanaClearZone(mx, mz - 44), true); // North Gate
  assert.equal(isInsideMaracanaClearZone(mx + 55, mz), true); // East Gate
  assert.equal(isInsideMaracanaClearZone(mx - 55, mz), true); // West Gate
  assert.equal(isInsideMaracanaClearZone(mx, -140), true); // South access ramp
  assert.equal(isInsideMaracanaClearZone(mx, -278), true); // North Serra approach
  assert.equal(isInsideMaracanaClearZone(0, -160), false); // Mirante hill far east
  assert.equal(isInsideMaracanaClearZone(-230, -160), false); // West hillside slope
});

test('hillside houses and highway gantries stay clear of Maracanã, Cristo, and Escadaria', () => {
  const spots = generateHillsideHouseSpots(155);
  assert.equal(spots.length, 155);
  for (const s of spots) {
    const halfSpan = Math.hypot(s.w, s.d) * 0.5;
    assert.equal(
      isInsideLandmarkClearZone(s.x, s.z, halfSpan),
      false,
      `House at (${s.x.toFixed(1)}, ${s.z.toFixed(1)}) overlaps protected landmark`,
    );
    const hitsEscadaria =
      Math.abs(s.x) < ESCADARIA.miranteMaxX + 5.5 + halfSpan &&
      s.z > ESCADARIA.miranteEndZ - 6 - halfSpan;
    assert.equal(hitsEscadaria, false, `House at (${s.x.toFixed(1)}, ${s.z.toFixed(1)}) blocks Escadaria`);
    assert.ok(s.x <= 188, `House at x=${s.x.toFixed(1)} extends into eastern bay`);
    assert.ok(s.gy >= 1.0, `House at (${s.x.toFixed(1)}, ${s.z.toFixed(1)}) sits too low (${s.gy})`);
  }

  for (const gt of HIGHWAY_GANTRIES) {
    assert.equal(
      isInsideMaracanaClearZone(gt.x, gt.z, 2),
      false,
      `Highway gantry "${gt.title}" at (${gt.x}, ${gt.z}) intrudes on Maracanã clear zone`,
    );
  }
});

test('Maracanã oval esplanade is flat and south access avenue ramps smoothly from Av. Presidente Gambiarra', () => {
  const { x: mx, z: mz } = RIO_HALF_ISLAND_POIS.maracana;
  assert.equal(groundHeightAt(mx, mz), 0.4);
  assert.equal(groundHeightAt(mx, mz + 48), 0.4);
  assert.equal(groundHeightAt(mx + 68, mz), 0.4);
  assert.equal(groundHeightAt(mx - 68, mz), 0.4);
  assert.equal(groundHeightAt(mx, mz - 56), 0.4);

  const midRamp = groundHeightAt(mx, -140);
  assert.ok(midRamp > CURB_HEIGHT && midRamp < 0.4, `Expected smooth ramp height, got ${midRamp}`);
  assert.equal(getSurfaceType(mx, mz + 48), 'concrete');
  assert.equal(getSurfaceType(mx, -140), 'asphalt');
});
