import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CITY_BLOCKS,
  HORIZONTAL_ROADS,
  INTERSECTIONS,
  VERTICAL_ROADS,
  getRoadAt,
  isOnAsphalt,
  isOnSidewalk,
  roadRecessMask,
} from './CityLayout';

test('CityLayout defines 7x4 road grid with 28 intersections (9 signalized)', () => {
  assert.equal(HORIZONTAL_ROADS.length, 4);
  assert.equal(VERTICAL_ROADS.length, 7);
  assert.equal(INTERSECTIONS.length, 28);

  const signalized = INTERSECTIONS.filter((i) => i.hasTrafficLight);
  assert.equal(signalized.length, 9);
});

test('CityLayout builds 18 city blocks strictly inside road borders without asphalt overlap', () => {
  assert.equal(CITY_BLOCKS.length, 18);
  for (const block of CITY_BLOCKS) {
    assert.ok(block.maxX > block.minX + 20, `${block.id} should have usable width`);
    assert.ok(block.maxZ > block.minZ + 20, `${block.id} should have usable depth`);

    const cx = (block.minX + block.maxX) / 2;
    const cz = (block.minZ + block.maxZ) / 2;
    assert.equal(isOnAsphalt(cx, cz), false, `${block.id} center must not be asphalt`);
    assert.equal(isOnAsphalt(block.minX + 1, block.minZ + 1), false);
    assert.equal(isOnAsphalt(block.maxX - 1, block.maxZ - 1), false);
    assert.equal(isOnSidewalk(cx, cz), true);
  }
});

test('isOnAsphalt, getRoadAt, and roadRecessMask align across all roads', () => {
  for (const h of HORIZONTAL_ROADS) {
    assert.equal(isOnAsphalt(10, h.coord), true);
    assert.equal(getRoadAt(10, h.coord)?.id, h.id);
    assert.equal(roadRecessMask(10, h.coord), 1);
  }
  for (const v of VERTICAL_ROADS) {
    assert.equal(isOnAsphalt(v.coord, -25), true);
    assert.equal(getRoadAt(v.coord, -25)?.id, v.id);
    assert.equal(roadRecessMask(v.coord, -25), 1);
  }

  assert.equal(isOnAsphalt(0, 6.4), false);
  assert.equal(isOnSidewalk(0, 6.4), true);
  assert.equal(roadRecessMask(0, 6.4), 0);
});
