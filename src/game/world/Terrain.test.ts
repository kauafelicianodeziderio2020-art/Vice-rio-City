import test from 'node:test';
import assert from 'node:assert/strict';
import { CURB_HEIGHT, getSurfaceType, groundHeightAt, PLAYER_SPAWN, WATER_LEVEL } from './Terrain';
import { findNearestLandmark, getDistrictAt } from './Districts';

test('groundHeightAt produces expected elevations across expanded Phase 3 city', () => {
  assert.equal(groundHeightAt(0, -4), 0); // Av. Atlântida
  assert.equal(groundHeightAt(0, -45), 0); // Av. Getúlio Bargas
  assert.equal(groundHeightAt(0, -86), 0); // Rua do Mirante
  assert.equal(groundHeightAt(0, -128), 0); // Av. Presidente Gambiarra

  assert.equal(groundHeightAt(0, PLAYER_SPAWN.z), CURB_HEIGHT);
  assert.ok(groundHeightAt(0, 16) < 0);
  assert.ok(groundHeightAt(0, 36) < WATER_LEVEL);
  assert.equal(groundHeightAt(-134, 18), CURB_HEIGHT + 0.06);

  // Shifted Walkable Escadaria do Wi-Fi & Mirante do 1 Tracinho
  const midStair = groundHeightAt(0, -141);
  assert.ok(midStair > CURB_HEIGHT && midStair < 5.8);
  assert.equal(groundHeightAt(0, -155), 5.8);
  assert.ok(groundHeightAt(60, -180) > 6);
});

test('getSurfaceType distinguishes asphalt, sidewalks, boardwalk, sand, concrete, and cobble', () => {
  assert.equal(groundHeightAt(0, -20), 0);
  assert.equal(groundHeightAt(12, -20), CURB_HEIGHT);
  assert.equal(getSurfaceType(0, -20), 'asphalt');
  assert.equal(getSurfaceType(12, -13), 'sidewalk');
  assert.equal(getSurfaceType(0, 6), 'boardwalk');
  assert.equal(getSurfaceType(0, 18), 'sand');
  assert.equal(getSurfaceType(-80, -20), 'concrete');
  assert.equal(getSurfaceType(25, -20), 'cobble');
  assert.equal(getSurfaceType(0, -141), 'cobble');
});

test('getDistrictAt and findNearestLandmark resolve expanded Phase 3 regions', () => {
  assert.equal(getDistrictAt(0, 6).id, 'copabacana-calcadao');
  assert.equal(getDistrictAt(0, -4).id, 'av-atlantida');
  assert.equal(getDistrictAt(0, -20).id, 'rua-do-boleto');
  assert.equal(getDistrictAt(0, 18).id, 'copabacana-areia');
  assert.equal(getDistrictAt(-90, -25).id, 'zona-portuaria');
  assert.equal(getDistrictAt(-155, -25).id, 'polo-industrial');
  assert.equal(getDistrictAt(-30, -65).id, 'camelodromo-zap');
  assert.equal(getDistrictAt(30, -65).id, 'centro-praca');
  assert.equal(getDistrictAt(90, -25).id, 'vila-ipes');
  assert.equal(getDistrictAt(155, -25).id, 'leme-boletos');
  assert.equal(getDistrictAt(0, -141).id, 'escadaria-wifi');
  assert.equal(getDistrictAt(0, -156).id, 'morro-mirante');

  const nearOrelhao = findNearestLandmark(4.4, 5.8);
  assert.ok(nearOrelhao);
  assert.equal(nearOrelhao.id, 'orelhao-orla');

  const nearMirante = findNearestLandmark(0, -156.5);
  assert.ok(nearMirante);
  assert.equal(nearMirante.id, 'mirante-tracinho');

  assert.equal(findNearestLandmark(0, 6.4), null);
});
