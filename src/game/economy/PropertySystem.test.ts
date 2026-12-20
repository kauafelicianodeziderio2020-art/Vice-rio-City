import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMaxGarageSlots,
  findNearestProperty,
  isPropertyOwned,
  WORLD_PROPERTIES,
} from './PropertySystem';

test('owned properties expand garage capacity cleanly', () => {
  assert.equal(WORLD_PROPERTIES.length, 4);
  assert.equal(computeMaxGarageSlots([]), 4);
  assert.equal(computeMaxGarageSlots(['prop-quitinete-beco']), 5);
  assert.equal(computeMaxGarageSlots(['prop-quitinete-beco', 'prop-cobertura-lebrao']), 8);
  assert.equal(isPropertyOwned(['prop-garagem-laje'], 'prop-garagem-laje'), true);
  assert.equal(isPropertyOwned(['prop-garagem-laje'], 'prop-ape-poste'), false);
});

test('findNearestProperty matches Cobertura Lebrão and Quitinete do Beco', () => {
  assert.equal(findNearestProperty(-14.0, 96.0)?.id, 'prop-cobertura-lebrao');
  assert.equal(findNearestProperty(25.2, -33.5)?.id, 'prop-quitinete-beco');
  assert.equal(findNearestProperty(200, 200), null);
});
