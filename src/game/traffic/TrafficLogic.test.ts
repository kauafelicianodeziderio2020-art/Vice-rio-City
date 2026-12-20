import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SIGNAL_CYCLE_SECONDS,
  chooseNextDirection,
  computeVehicleTargetSpeed,
  getIntersectionSignal,
  laneCoordForDirection,
  validOutgoingDirs,
} from './TrafficLogic';
import { HORIZONTAL_ROADS, VERTICAL_ROADS } from '../world/CityLayout';

test('getIntersectionSignal never grants EW and NS green simultaneously and enforces all-red clearance', () => {
  for (let t = 0; t < SIGNAL_CYCLE_SECONDS; t += 0.25) {
    const ew = getIntersectionSignal(t, 0, 'EW');
    const ns = getIntersectionSignal(t, 0, 'NS');
    assert.ok(!(ew !== 'red' && ns !== 'red'), `conflict at t=${t}: EW=${ew}, NS=${ns}`);
  }
  assert.equal(getIntersectionSignal(11.5, 0, 'EW'), 'red');
  assert.equal(getIntersectionSignal(11.5, 0, 'NS'), 'red');
  assert.equal(getIntersectionSignal(23.5, 0, 'EW'), 'red');
  assert.equal(getIntersectionSignal(23.5, 0, 'NS'), 'red');
});

test('laneCoordForDirection applies Brazilian right-hand-drive lane offsets', () => {
  const h0 = HORIZONTAL_ROADS[0];
  const v2 = VERTICAL_ROADS[2];
  assert.equal(laneCoordForDirection('E', 0, 2), h0.coord + h0.laneOffset);
  assert.equal(laneCoordForDirection('W', 0, 2), h0.coord - h0.laneOffset);
  assert.equal(laneCoordForDirection('S', 0, 2), v2.coord - v2.laneOffset);
  assert.equal(laneCoordForDirection('N', 0, 2), v2.coord + v2.laneOffset);
});

test('validOutgoingDirs stays inside 3x5 grid and avoids U-turns', () => {
  const center = validOutgoingDirs(1, 2, 'E');
  assert.ok(!center.includes('W'));
  assert.ok(center.includes('E') && center.includes('N') && center.includes('S'));

  const swCorner = validOutgoingDirs(0, 0, 'W');
  assert.deepEqual(swCorner, ['N']);

  const picked = chooseNextDirection(1, 2, 'E', 0.2);
  assert.equal(picked, 'E');
});

test('computeVehicleTargetSpeed stops for red lights, lead cars, and obstacles, and cruises when clear', () => {
  assert.equal(computeVehicleTargetSpeed(10, 50, 'green', 50, 50), 10);
  assert.equal(computeVehicleTargetSpeed(10, 1.0, 'red', 50, 50), 0);
  assert.ok(computeVehicleTargetSpeed(10, 8.0, 'red', 50, 50) < 10);
  assert.equal(computeVehicleTargetSpeed(10, 50, 'green', 2.0, 50), 0);
  assert.equal(computeVehicleTargetSpeed(10, 50, 'green', 50, 1.8), 0);
});
