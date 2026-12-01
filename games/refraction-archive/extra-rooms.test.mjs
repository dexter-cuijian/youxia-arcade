import assert from 'node:assert/strict';
import test from 'node:test';
import {createPuzzle, describe, isComplete, perform} from './puzzle.mjs';

const at = (x, z, y = 0) => ({x, z, y});
const move = (x, z, y) => ({type: 'move', ...at(x, z, y)});
const select = actor => ({type: 'select', actor});
const lift = position => ({type: 'lift', id: 'folio-lift', position});
const viewAt = position => ({type: 'viewpoint', position});
const mirror = id => ({type: 'mirror', id});

function play(initial, ...actions) {
  return actions.reduce((state, action) => {
    const next = perform(state, action);
    assert.notEqual(next, state, JSON.stringify(action));
    return next;
  }, initial);
}

test('the lift carries both riders, then leaves a rider at the mid-level light switch', () => {
  const start = createPuzzle(3);
  assert.equal(perform(start, lift(1)), start);
  assert.equal(perform(start, move(10, 3, 4)), start);
  const middle = play(start, move(5, 4), select('bai'), move(6, 4), lift(1));
  assert.deepEqual(middle.actors, {yan: at(5, 4, 2), bai: at(6, 4, 2)});
  const lit = play(middle, move(9, 4, 2), select('yan'));
  assert.deepEqual(describe(lit).activeReceivers, ['upper-span']);
  const summit = play(lit, lift(2));
  assert.deepEqual(summit.actors, {yan: at(5, 4, 4), bai: at(9, 4, 2)});
  assert.equal(isComplete(play(summit, move(10, 3, 4))), true);
});

test('the viewpoint relay requires two different detents and a lit middle span', () => {
  const joins = state => describe(state).perspectiveLinks.filter(link => link.active).map(link => link.id);
  const start = createPuzzle(4);
  assert.deepEqual(joins(start), ['upper-index']);
  assert.equal(perform(start, move(6, 3, 2)), start);
  const middle = play(start, viewAt(1), move(6, 3, 2));
  assert.deepEqual(joins(middle), ['lower-index']);
  assert.equal(perform(middle, move(8, 4, 2)), middle);
  const ledge = play(middle, move(6, 4, 2), mirror('index-mirror'), move(8, 4, 2));
  assert.equal(perform(ledge, move(9, 5, 4)), ledge);
  const aligned = play(ledge, viewAt(0));
  assert.deepEqual(joins(aligned), ['upper-index']);
  assert.equal(isComplete(play(aligned, move(10, 6, 4))), true);
});

test('two mirrors first send light east, then reroute the same beam west for the upper bridge', () => {
  const start = createPuzzle(5);
  const nearFirst = play(start, move(5, 5, 2));
  assert.equal(perform(nearFirst, mirror('dispatch-mirror')), nearFirst);
  assert.equal(perform(nearFirst, move(7, 3, 2)), nearFirst);
  const east = play(nearFirst, mirror('arrival-mirror'));
  assert.deepEqual(describe(east).activeReceivers, ['intake']);
  const turn = play(east, move(7, 3, 2));
  assert.equal(perform(turn, move(13, 3, 4)), turn);
  const west = play(turn, mirror('dispatch-mirror'));
  assert.deepEqual(describe(west).activeReceivers, ['catalog']);
  assert.ok(describe(west).rays.some(ray => ray.from.x === 6 && ray.from.z === 5 && ray.to.z === 4));
  assert.ok(describe(west).rays.some(ray => ray.from.x === 6 && ray.from.z === 2 && ray.to.x === 5));
  const oneExit = play(west, move(13, 3, 4));
  assert.equal(isComplete(oneExit), false);
  assert.equal(isComplete(play(oneExit, select('bai'), move(13, 4, 4))), true);
});

const towerLift = position => ({type: 'lift', id: 'tower-lift', position});
const rotor = position => ({type: 'lift', id: 'tower-rotor', position});

function rideVaultLift(start) {
  return play(start, move(2, 4), mirror('bridge-mirror'), move(7, 6),
    select('bai'), move(6, 6), towerLift(1));
}

test('the vault rotates its tower stairs and connects three different dock levels', () => {
  const start = createPuzzle(6);
  assert.deepEqual([...new Set(describe(start).terrain.map(tile => tile.y))].sort(), [0, 2, 3, 4, 5, 6]);
  assert.equal(perform(start, move(7, 6)), start);
  assert.equal(perform(start, towerLift(1)), start);
  const middle = rideVaultLift(start);
  assert.deepEqual(middle.actors, {yan: at(7, 6, 2), bai: at(6, 6, 2)});
  const powered = play(middle, move(5, 5, 2), select('yan'));
  assert.equal(perform(powered, rotor(1)), powered);
  const core = play(powered, move(9, 5, 2));
  const staircase = play(core, {type: 'step', dx: 0, dz: 1});
  assert.deepEqual(staircase.actors.yan, at(9, 6, 3));
  assert.equal(perform(staircase, move(13, 2, 4)), staircase);
  assert.equal(perform(staircase, move(12, 5, 6)), staircase);
  const turned = play(core, rotor(1));
  const model = describe(turned).fixtures.lifts.find(item => item.id === 'tower-rotor');
  assert.equal(model.motion, 'tower');
  assert.equal(model.tiles.length, 13);
  assert.deepEqual(model.angles, [0, 90, 180]);
  assert.ok(describe(turned).stairs.some(link => link.active && link.direction === 'west'
    && link.to.x === 8 && link.to.z === 5 && link.to.y === 3));
  assert.equal(perform(turned, move(6, 5, 2)), turned);
  const turnedStair = play(turned, {type: 'step', dx: -1, dz: 0});
  assert.deepEqual(turnedStair.actors.yan, at(8, 5, 3));
  assert.equal(perform(turnedStair, move(12, 5, 6)), turnedStair);

  const premature = play(turnedStair, rotor(2), move(12, 5, 6));
  assert.equal(perform(premature, move(15, 5, 6)), premature);
  assert.equal(perform(premature, move(13, 2, 4)), premature);
  const returned = play(premature, move(11, 5, 6), rotor(1), move(13, 2, 4));
  assert.equal(perform(returned, rotor(2)), returned);
  const aligned = play(returned, mirror('vault-mirror'));
  assert.deepEqual(describe(aligned).activeReceivers, ['lower-passage', 'vault-passage']);
  const summit = play(aligned, move(11, 5, 4), rotor(2));
  assert.deepEqual(summit.path, [at(11, 5, 4), at(9, 7, 4)]);
  assert.deepEqual(summit.actors, {yan: at(9, 7, 4), bai: at(5, 5, 2)});
  assert.equal(isComplete(play(summit, move(15, 5, 6))), true);
});

test('the whole tower carries both archivists at different heights and back', () => {
  const boarded = play(rideVaultLift(createPuzzle(6)), select('yan'), move(9, 3, 4),
    select('bai'), move(8, 5, 2), select('yan'));
  const turned = play(boarded, rotor(1));
  assert.deepEqual(turned.actors, {yan: at(11, 5, 4), bai: at(9, 4, 2)});
  assert.deepEqual(play(turned, rotor(0)).actors, boarded.actors);
});

test('fixed gear controls raise and lower complete decks while the two archivists relay', () => {
  const intake = position => ({type: 'lift', id: 'intake-gear', position});
  const loft = position => ({type: 'lift', id: 'loft-gear', position});
  const gearTiles = (state, id) => describe(state).fixtures.lifts.find(item => item.id === id).tiles;
  const start = createPuzzle(7);
  assert.deepEqual(gearTiles(start, 'intake-gear'), [at(4, 4), at(5, 4)]);
  assert.deepEqual(gearTiles(start, 'loft-gear'), [at(8, 4, 4), at(9, 4, 4), at(9, 5, 4)]);

  const boarded = play(start, move(5, 4));
  assert.equal(perform(boarded, intake(1)), boarded, 'the raised deck is operated from a fixed landing');
  const raised = play(boarded, select('bai'), move(3, 5), intake(1));
  assert.deepEqual(raised.actors, {yan: at(5, 4, 2), bai: at(3, 5)});
  assert.deepEqual(gearTiles(raised, 'intake-gear'), [at(4, 4, 2), at(5, 4, 2)]);

  const waiting = play(raised, select('yan'), move(6, 4, 2), intake(0));
  assert.deepEqual(waiting.actors.yan, at(6, 4, 2));
  const together = play(waiting, select('bai'), move(5, 4), select('yan'), intake(1));
  assert.deepEqual(together.actors, {yan: at(6, 4, 2), bai: at(5, 4, 2)});
  const handle = play(together, move(7, 3, 2));
  assert.equal(perform(handle, move(9, 4, 2)), handle);

  const lowered = play(handle, loft(1));
  assert.deepEqual(gearTiles(lowered, 'loft-gear'), [at(8, 4, 2), at(9, 4, 2), at(9, 5, 2)]);
  const taken = play(lowered, move(9, 4, 2));
  assert.equal(perform(taken, loft(0)), taken);
  const delivered = play(taken, select('bai'), move(7, 3, 2), loft(0), select('yan'));
  assert.deepEqual(delivered.actors, {yan: at(9, 4, 4), bai: at(7, 3, 2)});
  assert.equal(isComplete(play(delivered, move(12, 4, 4))), true);
});
