import assert from 'node:assert/strict';
import test from 'node:test';
import {createPuzzle, describe, isComplete, levels, perform} from './puzzle.mjs';

const move = (x, z, y) => ({type: 'move', x, z, ...(y === undefined ? {} : {y})});
const mirror = {type: 'mirror', id: 'mirror'};
const shutter = {type: 'occluder', id: 'shutter'};
const shutterTo = position => ({...shutter, position});
const viewAt = position => ({type: 'viewpoint', position});
const hinge = {type: 'hinge', id: 'gallery'};
const select = actor => ({type: 'select', actor});
const tile = (state, x, z, y = 0) => describe(state).terrain.find(cell => cell.x === x && cell.z === z && cell.y === y);
const apply = (initial, ...actions) => actions.reduce((state, action) => {
  const next = perform(state, action);
  assert.notEqual(next, state, JSON.stringify(action));
  return next;
}, initial);

test('reflection routes the real beam into the receiver and completes the first room', () => {
  const start = createPuzzle(0);
  assert.equal(levels.length, 8);
  assert.equal(perform(start, mirror), start, 'the unattended mirror cannot turn remotely');
  assert.equal(perform(start, move(6, 5)), start, 'the exit is across an unlit gap');
  assert.equal(tile(start, 3, 5).active, false);
  const before = apply(start, move(2, 3));
  const moved = apply(before, mirror);
  assert.equal(before.mirrors.mirror, 0, 'older snapshots retain their original orientation');
  assert.equal(moved.mirrors.mirror, 1);
  assert.ok(describe(moved).rays.some(segment => segment.from.x === 3 && segment.from.z === 3
    && segment.to.x === 3 && segment.to.z === 4));
  assert.equal(describe(moved).fixtures.receivers[0].lit, true);
  assert.equal(tile(moved, 3, 5).active, true);
  assert.equal(tile(moved, 4, 5).active, true);
  assert.equal(isComplete(moved), false);
  const complete = apply(moved, move(6, 5));
  assert.deepEqual(complete.path.at(-1), {x: 6, z: 5, y: 0});
  assert.equal(isComplete(complete), true);
});

test('the three-position shutter affects two actual light paths at different heights', () => {
  const start = createPuzzle(1);
  assert.equal(perform(start, shutter), start);
  assert.equal(perform(start, viewAt(2)), start);
  assert.deepEqual([...new Set(describe(start).terrain.map(cell => cell.y))], [0, 1, 3]);
  assert.equal(perform(start, move(3, 4, 1)), start);
  assert.equal(tile(start, 2, 3).active, false);
  assert.ok(describe(start).rays.some(ray => ray.kind === 'beam' && ray.to.x === 1 && ray.to.y === 3));
  assert.ok(!describe(start).rays.some(ray => ray.kind === 'beam' && ray.to.x > 1));
  const near = apply(start, move(1, 1));
  const shaded = apply(near, shutter);
  const view = describe(shaded);
  assert.deepEqual(view.fixtures.occluders.map(({x, z, y}) => [x, z, y]), [[2, 2, 0]]);
  assert.ok(view.shadows.some(({x, z, y}) => x === 2 && z === 3 && y === 0));
  assert.ok(view.rays.every(ray => ray.kind !== 'wash' || (ray.to.z <= 2 && ray.to.y === 0)));
  assert.ok(view.rays.every(ray => ray.kind !== 'beam' || (ray.to.x <= 2 && ray.to.y === 3)));
  assert.equal(tile(shaded, 2, 4).active, true);
  assert.equal(view.stairs[0].active, true);
  assert.equal(perform(shaded, shutterTo(1)), shaded);
  assert.equal(perform(shaded, shutterTo(3)), shaded);
  const withdrawn = apply(shaded, shutterTo(2));
  assert.equal(tile(withdrawn, 2, 3).active, false);
  assert.ok(describe(withdrawn).rays.some(ray => ray.kind === 'beam' && ray.to.x === 3 && ray.to.y === 3));
  assert.ok(describe(withdrawn).rays.some(ray => ray.kind === 'wash' && ray.to.z === 4 && ray.to.y === 0));
  assert.equal(apply(withdrawn, shutter).occluders.shutter, 0);
});

test('the second room can climb a real stair and cross only at the aligned viewport detent', () => {
  const east = {type: 'step', dx: 1, dz: 0};
  const start = createPuzzle(1);
  const foot = apply(start, move(1, 1), shutterTo(1), move(2, 4, 0));
  const refuge = apply(foot, east);
  assert.deepEqual(refuge.actors.yan, {x: 3, z: 4, y: 1});
  assert.deepEqual(describe(refuge).fixtures.occluders[0].control, {x: 3, z: 4, y: 1});
  assert.equal(perform(refuge, mirror), refuge, 'the mirror is controlled from the upper level');
  assert.equal(perform(refuge, move(6, 6, 3)), refuge);
  assert.equal(perform(refuge, east), refuge);
  assert.ok(!describe(refuge).perspectiveLinks[0].active);

  const beamOpen = apply(refuge, shutterTo(2));
  assert.ok(!describe(beamOpen).stairs[0].active);
  assert.equal(perform(beamOpen, move(2, 4, 0)), beamOpen, 'the shadow stairs have no lower landing now');
  const aligned = apply(beamOpen, viewAt(1));
  const {level, perspectiveLinks: [seam]} = describe(aligned);
  assert.ok(seam.active);
  assert.equal(seam.to.y - seam.from.y, 2);
  assert.ok(Math.abs(seam.to.x - seam.from.x) + Math.abs(seam.to.z - seam.from.z) > 1);
  const lip = (point, shift, view) => [
    (point.x + shift) * view.xX + point.z * view.xZ,
    (point.x + shift) * view.yX + point.z * view.yZ - point.y * view.height,
  ];
  assert.deepEqual(lip(seam.from, .5, level.views[1]), lip(seam.to, -.5, level.views[1]));
  assert.notDeepEqual(lip(seam.from, .5, level.views[0]), lip(seam.to, -.5, level.views[0]));
  const upper = apply(aligned, east);
  assert.deepEqual(upper.path, [seam.from, seam.to]);
  assert.equal(perform(upper, move(9, 6, 3)), upper, 'the final light bridge needs the reflected upper beam');
  assert.equal(perform(upper, shutterTo(1)), upper, 'the lower shutter cannot move from the upper deck');
  const unaligned = apply(upper, {type: 'viewpoint'});
  assert.equal(perform(unaligned, move(3, 4, 1)), unaligned);
  assert.ok(describe(apply(unaligned, viewAt(1))).perspectiveLinks[0].active);
  assert.equal(isComplete(apply(upper, mirror, move(9, 6, 3))), true);
});

test('free viewing preserves physical routes but closes the second room’s perspective seam', () => {
  const east = {type: 'step', dx: 1, dz: 0};
  const foot = apply(createPuzzle(1), move(1, 1), shutterTo(1), move(2, 4, 0));
  const freeFoot = apply(foot, viewAt(null));
  assert.equal(describe(freeFoot).viewpoint, null);
  assert.deepEqual(describe(freeFoot).rays, describe(foot).rays);
  assert.ok(describe(freeFoot).stairs[0].active);

  const aligned = apply(freeFoot, east, shutterTo(2), viewAt(1));
  const free = apply(aligned, viewAt(null));
  assert.equal(free.viewpoint, null);
  assert.deepEqual(free.actors, aligned.actors);
  assert.ok(!describe(free).perspectiveLinks[0].active);
  assert.equal(perform(free, east), free);
  assert.equal(perform(free, viewAt(null)), free);

  const cycle = {type: 'viewpoint'};
  const reset = apply(free, cycle);
  assert.equal(reset.viewpoint, 0);
  const realigned = apply(reset, cycle);
  assert.ok(describe(realigned).perspectiveLinks[0].active);
  assert.deepEqual(apply(realigned, east).actors.yan, {x: 6, z: 6, y: 3});
});

test('free viewing closes both of the fifth room’s authored joins', () => {
  const aligned = apply(createPuzzle(4), viewAt(1));
  const free = apply(aligned, viewAt(null));
  assert.equal(describe(free).perspectiveLinks.length, 2);
  assert.ok(describe(free).perspectiveLinks.every(join => !join.active));
  assert.equal(perform(free, move(6, 3, 2)), free);
  const realigned = apply(free, viewAt(1));
  assert.deepEqual(apply(realigned, move(6, 3, 2)).actors.yan, {x: 6, z: 3, y: 2});
});

function verifyFinishable(levelIndex, verifyWin = () => {}) {
  const signature = ({actors, selected, mirrors, occluders, viewpoint, hinges, lifts}) =>
    JSON.stringify([actors, selected, mirrors, occluders, viewpoint, hinges, lifts]);
  const start = createPuzzle(levelIndex);
  const queue = [start];
  const visited = new Set([signature(start)]);
  const leadsTo = new Map();
  const canFinish = new Set();
  for (const state of queue) {
    const from = signature(state);
    if (isComplete(state)) {
      verifyWin(state);
      canFinish.add(from);
      continue;
    }
    const {level, reachable, fixtures} = describe(state);
    const actions = [
      ...Object.keys(state.actors).map(select),
      ...reachable.map(({x, z, y}) => move(x, z, y)),
      ...(level.views ? [viewAt(null), ...level.views.map((_, position) => viewAt(position))] : []),
      ...fixtures.mirrors.map(({id}) => ({type: 'mirror', id})),
      ...fixtures.occluders.flatMap(({id, positions}) => positions.map((_, position) => ({type: 'occluder', id, position}))),
      ...fixtures.hinges.flatMap(({id, positions}) => positions.map((_, position) => ({type: 'hinge', id, position}))),
      ...fixtures.lifts.flatMap(({id, positions}) => positions.map((_, position) => ({type: 'lift', id, position}))),
    ];
    for (const action of actions) {
      const next = perform(state, action);
      if (next === state) continue;
      const to = signature(next);
      if (!leadsTo.has(to)) leadsTo.set(to, new Set());
      leadsTo.get(to).add(from);
      if (!visited.has(to)) {
        visited.add(to);
        queue.push(next);
      }
    }
  }
  assert.ok(canFinish.size > 0, levels[levelIndex].title);
  for (const state of canFinish) for (const ancestor of leadsTo.get(state) ?? []) canFinish.add(ancestor);
  assert.equal(canFinish.size, visited.size, levels[levelIndex].title);
}

test('every reachable state in the revised second room can still reach the exit', () => {
  verifyFinishable(1, state => {
    assert.equal(state.occluders.shutter, 2);
    assert.equal(state.mirrors.mirror, 1);
  });
});

test('the dome gallery turns as a rigid arm and cannot move underneath a player', () => {
  const start = createPuzzle(2);
  assert.equal(perform(start, hinge), start);
  const foothold = apply(start, move(1, 6), mirror, select('bai'), move(1, 2, 1), select('yan'), move(5, 7, 0));
  const east = {type: 'step', dx: 1, dz: 0};
  const flatWalk = apply(foothold, east);
  assert.deepEqual(flatWalk.actors.yan, {x: 6, z: 7, y: 0});
  assert.equal(perform(flatWalk, hinge), flatWalk);
  assert.equal(perform(foothold, move(7, 7, 3)), foothold);

  const raised = apply(foothold, hinge);
  const fold = describe(raised).folds[0];
  assert.equal(foothold.hinges.gallery, 0, 'previous snap survives for undo');
  assert.equal(raised.hinges.gallery, 1);
  assert.equal(fold.angle, 60);
  assert.equal(fold.panels.length, 5);
  for (const [index, panel] of fold.panels.entries()) {
    assert.ok(Math.abs(Math.hypot(panel.x - fold.pivot.x, (panel.y - fold.pivot.y) * fold.riseScale) - index) < 1e-8);
  }
  const firstPanel = apply(raised, east);
  assert.deepEqual(firstPanel.actors.yan, {x: 5.5, z: 7, y: .75});
  assert.equal(perform(firstPanel, hinge), firstPanel);
  const upper = apply(firstPanel, move(7, 7, 3));
  assert.deepEqual(upper.path, fold.panels.slice(1));
  assert.equal(isComplete(upper), false);
});

test('Yan and Bai relay control back and forth and protect occupied temporary bridges', () => {
  const start = createPuzzle(2);
  const lit = apply(start, move(1, 6), mirror);
  const main = describe(lit).fixtures.receivers.find(receiver => receiver.id === 'main');
  assert.ok(main.lit && !main.active, 'an arriving ray still needs the bird’s pressure pad');
  assert.equal(perform(lit, move(5, 7, 0)), lit);

  const pressed = apply(lit, select('bai'), move(1, 2, 1));
  assert.deepEqual(describe(pressed).pressedPads, ['bird-pad']);
  assert.equal(perform(pressed, move(7, 2, 1)), pressed, 'the relay has not been completed');
  const held = apply(pressed, select('yan'), move(3, 7, 0), select('bai'));
  assert.equal(perform(held, move(0, 2, 1)), held, 'leaving would dissolve the first bridge under Yan');
  assert.equal(perform(held, {type: 'step', dx: -1, dz: 0}), held);
  const relay = apply(held, select('yan'), move(5, 7, 0), hinge, move(8, 7, 3));
  assert.equal(isComplete(relay), false);
  assert.ok(describe(relay).activeReceivers.includes('relay'));
  assert.equal(perform(relay, move(11, 7, 3)), relay, 'Yan still needs Bai to reach his far-side pressure pad');
  const baiCrosses = apply(relay, select('bai'), move(4, 2, 1), select('yan'));
  assert.equal(perform(baiCrosses, move(7, 7, 3)), baiCrosses, 'Yan must hold the relay while Bai crosses');
  const yanCrosses = apply(baiCrosses, select('bai'), move(7, 2, 1), select('yan'), move(9, 7, 3), select('bai'));
  assert.equal(perform(yanCrosses, move(8, 2, 1)), yanCrosses, 'Bai must hold the return pad during Yan’s crossing');
  const complete = apply(yanCrosses, select('yan'), move(11, 7, 3), select('bai'), move(9, 2, 1));
  assert.deepEqual(complete.actors, {yan: {x: 11, z: 7, y: 3}, bai: {x: 9, z: 2, y: 1}});
  assert.equal(isComplete(complete), true);
});

test('every reachable state in the new dome can still reach both exits', () => {
  verifyFinishable(2, state => {
    assert.equal(state.hinges.gallery, 1);
    assert.equal(state.mirrors.mirror, 1);
  });
});

test('a fixed gear relocates an empty gallery and changes which route is walkable', () => {
  const intake = position => ({type: 'lift', id: 'intake-gear', position});
  const start = createPuzzle(7);
  const operator = apply(start, move(3, 5, 0));
  assert.equal(tile(operator, 4, 4, 0)?.kind, 'lift');
  const raised = apply(operator, intake(1));
  assert.deepEqual(raised.actors, operator.actors);
  assert.deepEqual(raised.path, []);
  assert.equal(tile(raised, 4, 4, 0), undefined);
  assert.equal(tile(raised, 4, 4, 2)?.kind, 'lift');
  assert.equal(perform(raised, move(5, 4, 0)), raised);
  const [handle] = describe(raised).fixtures.lifts;
  assert.deepEqual(handle.controls, [{x: 3, z: 5, y: 0, canUse: true}, {x: 6, z: 4, y: 2, canUse: false}]);
  assert.equal(tile(apply(raised, intake(0)), 5, 4, 0)?.kind, 'lift');
});

test('the geared gallery retains each rider’s place through a remote rise and a shared descent', () => {
  const intake = position => ({type: 'lift', id: 'intake-gear', position});
  const start = createPuzzle(7);
  const onboard = apply(start, move(5, 4, 0));
  assert.equal(perform(onboard, intake(1)), onboard);
  const raised = apply(onboard, select('bai'), move(3, 5, 0), intake(1));
  assert.deepEqual(raised.actors, {yan: {x: 5, z: 4, y: 2}, bai: {x: 3, z: 5, y: 0}});
  const bothBoard = apply(raised, select('yan'), move(6, 4, 2), intake(0),
    select('bai'), move(4, 4, 0), select('yan'), intake(1), move(5, 4, 2));
  const lowered = apply(bothBoard, intake(0));
  assert.deepEqual(lowered.actors, {yan: {x: 5, z: 4, y: 0}, bai: {x: 4, z: 4, y: 0}});
  assert.deepEqual(lowered.path, [{x: 5, z: 4, y: 2}, {x: 5, z: 4, y: 0}]);
});

test('the added rooms stay solvable from every reachable state', () => {
  for (let levelIndex = 3; levelIndex < levels.length; levelIndex++) verifyFinishable(levelIndex);
});

test('step follows one cardinal edge and invalid selection does not mutate state', () => {
  const start = createPuzzle(0);
  assert.equal(perform(start, select('bai')), start);
  assert.equal(perform(start, {type: 'step', dx: 1, dz: 1}), start);
  assert.equal(perform(start, {type: 'step', dx: 2, dz: 0}), start);
  const next = apply(start, {type: 'step', dx: 1, dz: 0});
  assert.deepEqual(next.actors.yan, {x: 2, z: 5, y: 0});
  assert.deepEqual(start.actors.yan, {x: 1, z: 5, y: 0});
});
