import test from 'node:test';
import assert from 'node:assert/strict';
import { drawBonusReels } from './bonus-machine.mjs';

test('777 is drawn only below the two-percent jackpot boundary', () => {
  assert.deepEqual(drawBonusReels(() => 0.019999), [0, 0, 0]);
  assert.deepEqual(drawBonusReels(() => 0.02), [0, 0, 1]);
  assert.deepEqual(drawBonusReels(() => 0.9999999999999999), [2, 2, 2]);
});

test('the other 26 combinations remain equally available without any jackpot', () => {
  const results = new Set();
  for (let i = 0; i < 26; i++) {
    const samples = [0.02, (i + 0.5) / 26][Symbol.iterator]();
    const reels = drawBonusReels(() => samples.next().value);
    assert.ok(reels.every(symbol => Number.isInteger(symbol) && symbol >= 0 && symbol < 3));
    assert.ok(reels.some(symbol => symbol !== 0));
    results.add(reels.join(','));
  }
  assert.equal(results.size, 26);
});
