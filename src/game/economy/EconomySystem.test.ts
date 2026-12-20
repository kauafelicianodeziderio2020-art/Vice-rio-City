import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEconomyState,
  earnCash,
  findNearestShop,
  MAX_TRANSACTION_HISTORY,
  spendCash,
  WORLD_SHOPS,
} from './EconomySystem';

test('earnCash and spendCash update totals, reject overdraft, and cap history', () => {
  const econ = createEconomyState(250);
  assert.equal(econ.cash, 250);

  earnCash(econ, 500, 'Entrega do Pix', 'activity');
  assert.equal(econ.cash, 750);
  assert.equal(econ.totalEarned, 750);

  assert.equal(spendCash(econ, 1000, 'Muito caro', 'shop'), false);
  assert.equal(econ.cash, 750);

  assert.equal(spendCash(econ, 150, 'Oficina', 'repair'), true);
  assert.equal(econ.cash, 600);
  assert.equal(econ.totalSpent, 150);

  for (let i = 0; i < 40; i++) {
    earnCash(econ, 10, `Tx ${i}`, 'reward');
  }
  assert.equal(econ.transactions.length, MAX_TRANSACTION_HISTORY);
});

test('findNearestShop locates all interactive Rio shops within radius', () => {
  assert.equal(WORLD_SHOPS.length, 3);
  const nearBoteco = findNearestShop(19.2, -15.4);
  assert.equal(nearBoteco?.id, 'boteco');

  const nearFarmacia = findNearestShop(38.5, -39.0);
  assert.equal(nearFarmacia?.id, 'farmacia');

  const nearCamelo = findNearestShop(-29.0, -52.5);
  assert.equal(nearCamelo?.id, 'camelodromo');

  assert.equal(findNearestShop(0, 0), null);
});
