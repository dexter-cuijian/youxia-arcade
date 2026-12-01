import test from 'node:test';
import assert from 'node:assert/strict';
import {mechanismAngle, mechanismPoint, towerPoint} from './mechanical-motion.mjs';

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

test('every part of the tower turns about the same axis and keeps its elevation', () => {
  const tower = {motion: 'tower', pivot: {x: 9, z: 5, y: 2}, angles: [0, 90, 180]};
  const lower = {x: -2, z: 0, y: 0};
  const upper = {x: -2, z: 0, y: 4};
  assert.deepEqual(towerPoint(tower, lower, 0), {x: 7, z: 5, y: 2});
  assert.deepEqual(towerPoint(tower, upper, 2), {x: 11, z: 5, y: 6});
  assert.equal(mechanismAngle(tower, .5), Math.PI / 4);
  const halfway = towerPoint(tower, lower, .5);
  assert.ok(Math.abs(Math.hypot(halfway.x - 9, halfway.z - 5) - 2) < 1e-9);
  assert.equal(halfway.y, 2);
});
