import test from 'node:test';
import assert from 'node:assert/strict';
import {mechanismPoint} from './mechanical-motion.mjs';

test('the turning deck follows an arc at constant radius and gains height', () => {
  const rotor = {motion: 'orbit', pivot: {x: 9, z: 5, y: 2}, positions: [
    {x: 7, z: 5, y: 2}, {x: 9, z: 3, y: 4}, {x: 11, z: 5, y: 6},
  ]};
  const halfway = mechanismPoint(rotor, .5);
  assert.equal(halfway.y, 3);
  assert.ok(halfway.x > 7 && halfway.z < 5);
  assert.ok(Math.abs(Math.hypot(halfway.x - 9, halfway.z - 5) - 2) < 1e-9);
  assert.deepEqual(mechanismPoint(rotor, 1), rotor.positions[1]);
  assert.deepEqual(mechanismPoint(rotor, 2), rotor.positions[2]);
});
