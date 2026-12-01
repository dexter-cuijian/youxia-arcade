import test from 'node:test';
import assert from 'node:assert/strict';
import { updateHazards } from './battle-hazards.mjs';
import { bossProfiles, moveBoss } from './bosses.mjs';

const STEP = 1 / 120;
const field = {left: 28, right: 932, floor: 550};
const target = () => ({x: 462, y: 550, lives: 3, invuln: 0});

function tick(world, frames, heard = []) {
  for (let i = 0; i < frames; i++) updateHazards(world, STEP, {...field, play: cue => heard.push(cue)});
}

test('a ranged enemy aims visibly, fires once, and skips invulnerable or jumping-out-of-lane targets', () => {
  const ranged = {kind: 'moss', x: 704, y: 550, w: 34, ranged: true, rangedCooldown: 0};
  const player = target();
  const world = {players: [player], enemies: [ranged], hazards: []};
  player.invuln = 1;
  tick(world, 12);
  assert.ok(!ranged.rangedWindup);
  player.invuln = 0;
  player.y = 460;
  tick(world, 12);
  assert.ok(!ranged.rangedWindup);

  player.y = 550;
  tick(world, 1);
  assert.ok(ranged.rangedWindup > 0);
  assert.equal(ranged.rangedAim, -1);
  assert.equal(world.hazards.length, 0);
  player.x = 794;
  tick(world, 95);
  assert.equal(world.hazards.length, 1);
  const shot = world.hazards[0];
  assert.ok(shot.active && shot.vx < 0);
  assert.equal(shot.kind, 'snow-shot');
  assert.ok(shot.y < field.floor);
  tick(world, 260);
  assert.equal(world.hazards.length, 0);
});

test('the first frost layer interrupts a possible ranged shot, including while fully frozen', () => {
  for (const frost of [{chill: 1}, {chill: 3, frozen: 4}]) {
    const ranged = {kind: 'moss', x: 704, y: 550, w: 34, ranged: true, rangedCooldown: 0};
    const world = {players: [target()], enemies: [ranged], hazards: []};
    tick(world, 1);
    assert.ok(ranged.rangedWindup > 0);
    Object.assign(ranged, frost);
    tick(world, 105);
    assert.equal(ranged.rangedWindup, 0);
    assert.equal(world.hazards.length, 0);
  }
});

test('all five boss patterns warn, activate, and disappear on boss death', () => {
  const cases = [
    ['root', 'root-wave', 1],
    ['ore', 'ore-crack', 1],
    ['beacon', 'beacon-ray', 1],
    ['aurora', 'aurora-shard', 1],
    ['crown', 'crown-wave', 2],
  ];
  for (const [variant, kind, count] of cases) {
    const boss = {kind: 'boss', variant, bossMove: 'windup', windup: 0.65, x: 642, y: 550, w: 116, face: -1};
    const world = {players: [target()], enemies: [boss], hazards: []};
    const heard = [];
    tick(world, 1, heard);
    assert.equal(world.hazards.length, count);
    assert.ok(world.hazards.every(h => h.kind === kind && !h.active && h.warning > 0));
    tick(world, 40, heard);
    assert.equal(world.hazards.length, count);
    assert.ok(world.hazards.every(h => !h.active));
    assert.equal(heard.filter(cue => cue === 'hazard-warn').length, 1);

    boss.bossMove = 'attack';
    tick(world, 165, heard);
    assert.ok(heard.includes('hazard-fire'));
    if (variant === 'crown') {
      boss.bossMove = 'windup';
      boss.bossFollowUp = true;
      const previousCount = world.hazards.length;
      tick(world, 1, heard);
      assert.ok(world.hazards.length <= previousCount);
    }
    boss.dead = true;
    tick(world, 1, heard);
    assert.equal(world.hazards.length, 0);
  }
});

test('aurora crystal gives a grounded marker before falling onto that same x', () => {
  const boss = {kind: 'boss', variant: 'aurora', bossMove: 'windup', windup: 0.65, x: 710, y: 550, face: -1};
  const player = target();
  const world = {players: [player], enemies: [boss], hazards: []};
  tick(world, 1);
  const shard = world.hazards[0];
  assert.equal(shard.x, player.x);
  assert.equal(shard.y, field.floor);
  player.x += 130;
  boss.bossMove = 'attack';
  tick(world, 106);
  assert.ok(shard.active);
  assert.equal(shard.x, 462);
  assert.ok(shard.y < field.floor);
  tick(world, 32);
  assert.ok(shard.y > field.floor - 120);
  tick(world, 180);
  assert.equal(world.hazards.length, 0);
});

test('late bosses allow a grounded counterattack after their hazards and keep the crown follow-up visible', () => {
  for (const variant of ['aurora', 'crown']) {
    const profile = bossProfiles[variant];
    for (const enraged of [false, true]) {
      const boss = {kind: 'boss', variant, ...profile, maxHp: profile.hp,
        hp: enraged ? profile.hp / 2 : profile.hp, x: 684, y: field.floor, face: -1,
        windup: 0, charge: 0, chargeIn: 0, chill: 0};
      const world = {players: [target()], enemies: [boss], hazards: []};
      const arena = {...field, players: world.players, play() {}};
      let followUpWarning = 0;
      let recoveryFrames = 0;
      let unblockedRecoveryFrames = 0;
      for (let frame = 0; frame < 6 / STEP; frame++) {
        moveBoss(boss, STEP, arena);
        updateHazards(world, STEP, arena);
        if (boss.bossFollowUp) followUpWarning = Math.max(followUpWarning, boss.windup);
        if (boss.bossMove !== 'recover') {
          if (recoveryFrames) break;
          continue;
        }
        recoveryFrames++;
        assert.equal(boss.y, field.floor);
        if (recoveryFrames > 1 && !world.hazards.some(hazard => hazard.active)) unblockedRecoveryFrames++;
      }
      assert.ok(recoveryFrames * STEP >= 1);
      assert.ok(unblockedRecoveryFrames * STEP >= 0.75);
      if (variant === 'crown' && enraged) assert.ok(followUpWarning >= 0.55);
      else assert.equal(followUpWarning, 0);
    }
  }
});
