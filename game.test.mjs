import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from './game.mjs';
import { levels } from './levels.mjs';
import { bonusRooms } from './bonus-rooms.mjs';

const tick = (game, frames, input = []) => {
  for (let frame = 0; frame < frames; frame++) game.step(input);
};

test('two players receive independent movement, jump and attack input', () => {
  const game = createGame(2);
  const [first, second] = game.world.players;
  const x1 = first.x;
  const x2 = second.x;
  tick(game, 12, [{left: true, jump: true}, {right: true, attack: true}]);
  assert.ok(first.x < x1 && first.y < 530);
  assert.ok(second.x > x2 && second.y === 550);
  assert.deepEqual(game.world.shots.map(shot => shot.owner), [2]);
});

test('an explicit new jump press counts even if a release fell between steps', () => {
  const game = createGame(1);
  const [player] = game.world.players;
  player.jumpWasDown = true;
  tick(game, 1, [{jump: true, jumpPressed: true}]);
  assert.ok(player.vy < -500);
  tick(game, 1);
  assert.ok(player.vy > -290 && player.vy < 0);
});

test('building frost, kicking and hitting two targets records a real three-hit combo', () => {
  const game = createGame(2);
  const [first, second] = game.world.players;
  Object.assign(first, {x: 360, face: 1});
  Object.assign(second, {x: 800, invuln: 10});
  const [target, next, last] = game.world.enemies;
  for (const [enemy, x] of [[target, 410], [next, 520], [last, 620]]) {
    Object.assign(enemy, {x, y: 550, kind: 'moss', chill: 0, stun: 10});
  }
  tick(game, 49, [{attack: true}]);
  assert.equal(target.chill, target.maxChill);
  tick(game, 12, [{right: true}]);
  tick(game, 62, [{attack: true}]);
  assert.equal(game.world.maxCombo, 3);
  assert.ok(game.world.score >= 600);
});

test('one player can continue after the other is out', () => {
  const game = createGame(2);
  const [first, second] = game.world.players;
  first.lives = 1;
  first.invuln = 0;
  Object.assign(game.world.enemies[0], {x: first.x, y: first.y});
  tick(game, 1);
  assert.equal(first.lives, 0);
  assert.equal(second.lives, 3);
  assert.equal(game.world.status, 'playing');
  second.lives = 1;
  second.invuln = 0;
  Object.assign(game.world.enemies[0], {x: second.x, y: second.y});
  tick(game, 1);
  assert.equal(game.world.status, 'lost');
});

test('a rolling snowball can leave a wall when it is kicked back into the arena', () => {
  const game = createGame(1);
  const {world} = game;
  const player = world.players[0];
  const [target, next] = world.enemies;
  Object.assign(player, {x: 918, face: -1});
  Object.assign(target, {x: 915, y: 550, frozen: 3, chill: 2});
  Object.assign(next, {x: 795, y: 550, stun: 3});
  tick(game, 32, [{attack: true}]);
  assert.equal(world.maxCombo, 2);
});

test('walking into a frozen snowball moves it at normal speed from either side before kicking', () => {
  for (const [direction, input] of [[1, {right: true}], [-1, {left: true}]]) {
    const game = createGame(1);
    const {world} = game;
    const player = world.players[0];
    const snowball = world.enemies[0];
    const start = 480 - direction * 35;
    const run = createGame(1);
    Object.assign(run.world.players[0], {x: start, invuln: 20});
    Object.assign(player, {x: start, invuln: 20});
    Object.assign(snowball, {x: 480, y: 550, frozen: 6, chill: 3});
    tick(run, 120, [input]);
    tick(game, 120, [input]);
    const pushed = direction * (snowball.x - 480);
    const ordinaryRun = direction * (run.world.players[0].x - start);
    assert.ok(Math.abs(pushed - ordinaryRun) < 0.001, JSON.stringify({pushed, ordinaryRun}));
    assert.equal(world.balls.length, 0);
    assert.equal(world.score, 0);
    assert.ok(snowball.frozen > 0);
    tick(game, 1, [{...input, attack: true}]);
    assert.equal(world.balls[0].vx, direction * 565);
  }
});

test('a pushed snowball falls from a shelf and settles on the next surface', () => {
  const game = createGame(1);
  const {world} = game;
  const platform = {x1: 120, x2: 420, y: 455};
  world.level = {...world.level, platforms: [world.level.platforms[0], platform]};
  const player = world.players[0];
  const snowball = world.enemies[0];
  Object.assign(player, {x: 380, y: 455, support: platform, invuln: 20});
  Object.assign(snowball, {x: 415, y: 455, surface: platform, homeY: 455, frozen: 6, chill: 3});
  tick(game, 16, [{right: true}]);
  assert.ok(snowball.x > platform.x2 && snowball.frozenFall);
  tick(game, 80);
  assert.equal(snowball.y, 550);
  assert.equal(snowball.frozenFall, false);
  assert.equal(world.balls.length, 0);
});

test('a climbing helper cannot be pushed outside its reachable patrol range', () => {
  const stage = levels.findIndex(level => level.spawns.some(spawn => spawn.climbHelper));
  const game = createGame(1, {startAt: stage});
  const {world} = game;
  const helper = world.enemies.find(enemy => enemy.climbHelper);
  const player = world.players[0];
  const rightEdge = helper.range[1];
  Object.assign(helper, {x: rightEdge - 2, frozen: 6, chill: 3});
  Object.assign(player, {x: rightEdge - 37, y: helper.y, support: helper.surface, invuln: 20});
  tick(game, 60, [{right: true}]);
  assert.equal(helper.x, rightEdge);
  assert.equal(helper.frozenFall, false);
});

test('ice shots can freeze an enemy at either wall from point-blank range', () => {
  for (const [x, enemyX, face] of [[914, 915, 1], [46, 45, -1]]) {
    const game = createGame(1, {random: () => 0});
    const [player] = game.world.players;
    const [enemy] = game.world.enemies;
    Object.assign(player, {x, face, invuln: 20});
    Object.assign(enemy, {x: enemyX, stun: 20});
    tick(game, 43, [{attack: true}]);
    assert.ok(enemy.frozen > 0, 'side ' + face);
  }
});

test('players can collect their finishing combo rewards before the next stage', () => {
  const game = createGame(1);
  const {world} = game;
  world.enemies.length = 0;
  tick(game, 1);
  world.pickups.push({x: world.players[0].x + 110, y: 550, vy: 0, kind: 'heart', life: 6});
  tick(game, 76, [{right: true}]);
  assert.equal(world.status, 'clear');
  assert.equal(world.players[0].lives, 4);
});

test('heart pickups add lives above the usual five-life limit without converting to score', () => {
  const game = createGame(2);
  const {world} = game;
  const [collector, partner] = world.players;
  collector.lives = 5;
  for (const remaining of [6, 7]) {
    world.pickups.push({x: collector.x, y: collector.y, vy: 0, kind: 'heart', life: 6});
    tick(game, 1);
    assert.equal(collector.lives, remaining);
    assert.equal(world.score, 0);
    assert.equal(partner.lives, 3);
  }
});

test('an extra life carries across a stage checkpoint and can be spent after resuming', () => {
  const game = createGame(2);
  const {world} = game;
  const [player] = world.players;
  player.lives = 5;
  world.pickups.push({x: player.x, y: player.y, vy: 0, kind: 'heart', life: 6});
  tick(game, 1);
  assert.equal(player.lives, 6);

  world.enemies.length = 0;
  tick(game, 835);
  assert.equal(world.levelIndex, 1);
  assert.equal(world.players[0].lives, 6);
  assert.deepEqual(world.checkpoint.lives, [6, 3]);
  assert.deepEqual(world.checkpoint.playerScores, [150, 150]);
  assert.equal(world.checkpoint.score, 300);

  const resumed = createGame(2, {checkpoint: world.checkpoint});
  const [restored] = resumed.world.players;
  restored.invuln = 0;
  Object.assign(resumed.world.enemies[0], {x: restored.x, y: restored.y, stun: 1});
  tick(resumed, 1);
  assert.equal(restored.lives, 5);
  assert.equal(resumed.world.players[1].lives, 3);
});

test('potions may drop on rolling defeats and benefit only the collector', () => {
  const game = createGame(2, {random: () => 0});
  const {world} = game;
  const [first, second] = world.players;
  const [target, next] = world.enemies;
  for (const enemy of world.enemies) enemy.stun = 40;
  Object.assign(first, {x: 418, face: 1});
  Object.assign(second, {x: 740, face: 1});
  Object.assign(target, {x: 460, y: 550, frozen: 4, chill: 2});
  Object.assign(next, {x: 540, y: 550});
  tick(game, 1, [{attack: true}]);
  assert.equal(world.pickups.length, 0);
  tick(game, 24);
  assert.equal(world.pickups.filter(pickup => pickup.kind === 'swift').length, 1);
  tick(game, 62, [{right: true}]);
  assert.ok(first.effects.swift > 0);
  assert.equal(second.effects.swift, 0);
  tick(game, 20, [{right: true}, {right: true}]);
  assert.ok(first.vx > second.vx);
  tick(game, 12 * 120);
  assert.equal(first.effects.swift, 0);
});

test('frost and reach potions strengthen and extend the holder’s attacks independently', () => {
  const game = createGame(2);
  const {world} = game;
  const [first, second] = world.players;
  for (const player of world.players) {
    world.pickups.push({x: player.x, y: player.y, vy: 0,
      kind: player.id === 1 ? 'frost' : 'reach', life: 5});
    player.face = -1;
  }
  tick(game, 1);
  tick(game, 1, [{attack: true}, {attack: true}]);
  const [strong, distant] = world.shots;
  assert.equal(strong.power, 2);
  assert.equal(distant.power, 1);
  assert.ok(distant.life > strong.life + 0.15);
  assert.equal(first.effects.reach, 0);
  assert.equal(second.effects.frost, 0);
});

test('a mirror shell blocks frontal shots and exposes its rear while shielded', () => {
  const heard = [];
  const game = createGame(1, {play: cue => heard.push(cue)});
  const {world} = game;
  const [player] = world.players;
  const shell = world.enemies[0];
  Object.assign(shell, {kind: 'shell', x: 480, face: 1, shield: true, stun: 10, shieldFlash: 0});
  Object.assign(player, {x: 550, face: -1});
  tick(game, 25, [{attack: true}]);
  assert.equal(shell.chill, 0);
  assert.ok(heard.includes('block'));
  Object.assign(player, {x: 404, face: 1, attackCooldown: 0});
  tick(game, 72, [{attack: true}]);
  assert.ok(shell.frozen > 0);
  assert.equal(shell.shield, false);
});

test('a lantern bug leaps from its platform and drops back down when frozen', () => {
  const game = createGame(1);
  const {world} = game;
  const spring = world.enemies[0];
  Object.assign(spring, {kind: 'spring', phase: 2.1, x: 470});
  tick(game, 1);
  assert.ok(spring.airborne && spring.y < spring.homeY - 32);
  world.shots.push({x: spring.x, y: spring.y - 14, vx: 0, owner: 1, power: 2, life: 0.3});
  tick(game, 1);
  assert.equal(spring.chill, 2);
  world.shots.push({x: spring.x, y: spring.y - 14, vx: 0, owner: 1, power: 1, life: 0.3});
  tick(game, 1);
  assert.ok(spring.frozen > 0);
  assert.equal(spring.y, spring.homeY);
  assert.equal(spring.airborne, false);
});

test('ordinary foes stop at the first frost layer and move again once fully thawed', () => {
  const game = createGame(1);
  const {world} = game;
  const foe = world.enemies[0];
  const shot = () => {
    world.shots.push({x: foe.x, y: foe.y - 15, vx: 0, owner: 1, life: .1});
    tick(game, 1);
  };
  shot();
  const stopX = foe.x;
  const stopY = foe.y;
  tick(game, 12);
  assert.equal(foe.chill, 1);
  assert.ok(!foe.frozen && foe.vx === 0);
  assert.deepEqual([foe.x, foe.y], [stopX, stopY]);
  shot();
  tick(game, 12);
  assert.equal(foe.chill, 2);
  assert.ok(!foe.frozen && foe.vx === 0);
  assert.deepEqual([foe.x, foe.y], [stopX, stopY]);
  shot();
  assert.equal(foe.chill, 3);
  assert.ok(foe.frozen > 0 && foe.vx === 0);
  tick(game, Math.ceil(foe.frozen * 120) + 1);
  assert.equal(foe.frozen, 0);
  assert.equal(foe.chill, 2);
  assert.deepEqual([foe.x, foe.y], [stopX, stopY]);
  tick(game, Math.ceil(foe.chillTimer * 120) + 1);
  assert.equal(foe.chill, 1);
  tick(game, Math.ceil(foe.chillTimer * 120) + 1);
  assert.equal(foe.chill, 0);
  assert.equal(Math.abs(foe.vx), foe.speed);
});

test('personal score milestones only award a life to the scoring player', () => {
  const game = createGame(2);
  const {world} = game;
  const [first, second] = world.players;
  second.lives = 0;
  first.score = 4900;
  world.score = 4900;
  Object.assign(first, {x: 419, face: 1});
  Object.assign(world.enemies[0], {x: 461, y: 550, frozen: 4, chill: 3});
  tick(game, 1, [{attack: true}]);
  assert.equal(world.score, 5000);
  assert.equal(world.nextLifeScore, 15000);
  assert.equal(first.score, 5000);
  assert.equal(first.nextLifeScore, 15000);
  assert.equal(first.lives, 4);
  assert.equal(second.score, 0);
  assert.equal(second.nextLifeScore, 5000);
  assert.equal(second.lives, 0);
  assert.ok(world.labels.some(popup => popup.text.includes('+1 ♥')));

  first.lives = 5;
  first.score = 14750;
  world.score = 14750;
  world.pickups.push({x: first.x, y: first.y, vy: 0, kind: 'berry', life: 2});
  tick(game, 1);
  assert.equal(world.score, 15000);
  assert.equal(world.nextLifeScore, 25000);
  assert.equal(first.score, 15000);
  assert.equal(first.nextLifeScore, 25000);
  assert.equal(first.lives, 5);
});

test('combat scores go to the ball owner and ordinary pickups go to the collector', () => {
  const game = createGame(2, {random: () => .99});
  const {world} = game;
  const [first, second] = world.players;
  const [target] = world.enemies;
  Object.assign(second, {x: 418, face: 1});
  Object.assign(target, {x: 460, y: 550, frozen: 4, chill: 3});
  tick(game, 1, [{}, {attack: true}]);
  assert.deepEqual([first.score, second.score], [0, 100]);
  world.pickups.push({x: first.x, y: first.y, vy: 0, kind: 'berry', life: 1});
  tick(game, 1);
  assert.deepEqual([first.score, second.score], [250, 100]);
  assert.equal(world.score, 350);
  assert.deepEqual(world.stageStats.players, [
    {combat: 0, pickups: 250, clear: 0, bonus: 0},
    {combat: 100, pickups: 0, clear: 0, bonus: 0},
  ]);
});

test('a partner’s real freeze shots replace one rolling-hit berry with a shared crystal', () => {
  const game = createGame(2, {random: () => .99});
  const {world} = game;
  const [kicker, helper] = world.players;
  const [target, next] = world.enemies;
  for (const enemy of world.enemies) enemy.stun = 20;
  Object.assign(kicker, {x: 418, face: 1});
  Object.assign(helper, {x: 370, face: 1});
  Object.assign(target, {x: 460, y: 550});
  Object.assign(next, {x: 540, y: 550});
  tick(game, 62, [{}, {attack: true}]);
  assert.ok(target.frozen > 0);
  tick(game, 24, [{attack: true}]);
  assert.deepEqual(world.pickups.map(pickup => pickup.kind), ['coop-crystal']);
  assert.deepEqual([kicker.score, helper.score], [300, 0]);
  helper.x = 540;
  tick(game, 23);
  assert.deepEqual([kicker.score, helper.score], [425, 125]);
  assert.equal(world.stageStats.pickups, 250);
  assert.equal(world.score, 550);
});

test('an assist heart occupies one combo reward slot and revives the partner or acts as a normal heart', () => {
  for (const alreadyRevived of [false, true]) {
    const game = createGame(2, {startAt: 1, random: () => .99});
    const {world} = game;
    const [collector, partner] = world.players;
    Object.assign(collector, {x: 418, face: 1, lives: 5});
    partner.lives = 0;
    for (const [index, enemy] of world.enemies.entries()) Object.assign(enemy, {
      x: 460 + 80 * index, y: 550, stun: 20,
    });
    Object.assign(world.enemies[0], {frozen: 4, chill: 3});
    tick(game, 1, [{attack: true}]);
    tick(game, 40);
    assert.deepEqual(world.pickups.map(pickup => pickup.kind), ['berry', 'assist-heart']);
    tick(game, 6);
    if (alreadyRevived) Object.assign(partner, {lives: 2, x: 350});
    collector.x = 620;
    tick(game, 1);
    assert.equal(partner.lives, alreadyRevived ? 2 : 1);
    assert.equal(collector.lives, alreadyRevived ? 6 : 5);
    if (!alreadyRevived) assert.ok(partner.invuln > 0);
    assert.equal(world.stageStats.pickups, 0);
  }
});

test('shots refresh a full snowball, and a melting snowball can be frozen again', () => {
  const game = createGame(1);
  const {world} = game;
  const foe = world.enemies[0];
  Object.assign(foe, {chill: 3, frozen: 0.7, stun: 10});
  const reinforce = () => {
    world.shots.push({x: foe.x, y: foe.y - 36, vx: 0, owner: 1, life: .1});
    tick(game, 1);
    assert.ok(foe.frozen > 7.5);
    assert.equal(foe.chill, 3);
    assert.equal(world.shots.length, 0);
    assert.equal(world.balls.length, 0);
  };
  reinforce();
  tick(game, Math.ceil(foe.frozen * 120) + 1);
  assert.equal(foe.chill, 2);
  reinforce();
});

test('ice shots fly straight first, then lose height and break on a platform', () => {
  const game = createGame(1);
  const player = game.world.players[0];
  Object.assign(player, {x: 110, face: 1});
  tick(game, 1, [{attack: true}]);
  const shot = game.world.shots[0];
  const origin = shot.x;
  const height = shot.y;
  tick(game, 47);
  assert.ok(game.world.shots.includes(shot) && shot.x - origin > 240);
  assert.equal(shot.y, height);
  tick(game, 16);
  assert.ok(game.world.shots.includes(shot) && shot.falling && shot.y > height);
  tick(game, 90);
  assert.ok(!game.world.shots.includes(shot));
});

test('a falling ice shot can hit enemies below the original firing height', () => {
  const game = createGame(1);
  const {world} = game;
  const player = world.players[0];
  const target = world.enemies[0];
  world.level = {...world.level, platforms: [
    {x1: 28, x2: 932, y: 550, thick: true},
    {x1: 105, x2: 245, y: 250},
    {x1: 495, x2: 700, y: 450},
  ]};
  Object.assign(player, {x: 170, y: 250, face: 1});
  Object.assign(target, {x: 583, y: 450, stun: 10});
  tick(game, 1, [{attack: true}]);
  tick(game, 159);
  assert.equal(target.chill, 1);
});

test('a free enemy leaves its patrol layer, while a gated helper holds position', () => {
  const game = createGame(1);
  const {world} = game;
  const [mover] = world.enemies;
  Object.assign(mover, {x: 655, face: 1, hopTimer: 0});
  tick(game, 15);
  assert.ok(mover.hop && mover.airborne && mover.y < 550);
  tick(game, 110);
  assert.equal(mover.homeY, 455);
  assert.equal(mover.airborne, false);

  const gated = createGame(1, {startAt: levels.findIndex(level => level.spawns.some(spawn => spawn.climbHelper))});
  const helper = gated.world.enemies.find(enemy => enemy.climbHelper);
  const home = helper.homeY;
  helper.hopTimer = 0;
  tick(gated, 160);
  assert.equal(helper.homeY, home);
  assert.ok(!helper.hop);
});

test('a foe frozen during a crossing drops and becomes a stable step on a platform', () => {
  const game = createGame(1);
  const {world} = game;
  const [mover] = world.enemies;
  Object.assign(mover, {x: 655, face: 1, hopTimer: 0});
  tick(game, 19);
  assert.ok(mover.hop);
  world.shots.push({x: mover.x, y: mover.y - 15, vx: 0, owner: 1, power: 3, life: 0.5});
  tick(game, 1);
  assert.ok(mover.frozenFall && mover.frozen > 0 && !mover.hop);
  tick(game, 100);
  assert.equal(mover.frozenFall, false);
  assert.equal(mover.y, mover.surface.y);
});

test('the campaign has 50 distinct layouts with an original boss every ten stages', () => {
  assert.equal(levels.length, 50);
  assert.equal(new Set(levels.map(level => JSON.stringify(level.platforms))).size, 50);
  const bosses = levels.flatMap((level, index) =>
    level.spawns.filter(spawn => spawn.kind === 'boss').map(spawn => [index + 1, spawn.variant]));
  assert.deepEqual(bosses, [[10, 'root'], [20, 'ore'], [30, 'beacon'], [40, 'aurora'], [50, 'crown']]);
  assert.ok(levels.every(level => level.spawns.every(spawn => !Object.hasOwn(spawn, 'drop'))));
});

test('a full single-ball sweep awards pickup rain and holds five seconds before settlement', () => {
  const game = createGame(1, {random: () => 0.99});
  const {world} = game;
  world.enemies.forEach((enemy, i) => Object.assign(enemy, {x: 475 + i * 90, y: 550, stun: 20}));
  Object.assign(world.enemies[0], {frozen: 4, chill: 2});
  Object.assign(world.players[0], {x: 430, face: 1});
  tick(game, 46, [{attack: true}]);
  assert.equal(world.status, 'clear');
  assert.equal(world.stageStats.sweep, true);
  assert.ok(world.pickups.some(item => item.kind === 'bonus'));
  assert.ok(world.pickups.every(item => !['swift', 'frost', 'reach'].includes(item.kind)));
  tick(game, Math.ceil(world.statusTimer * 120) - 1);
  assert.equal(world.status, 'clear');
  tick(game, 2);
  assert.equal(world.status, 'settlement');
  assert.ok(world.stageStats.combat > 0 && world.stageStats.clear > 0);
  tick(game, 220);
  assert.equal(world.levelIndex, 1);
  assert.equal(world.status, 'playing');
});

test('a swept stage offers one fixed-pool prize without changing its timer', () => {
  const game = createGame(2);
  const {world} = game;
  assert.equal(game.canClaimBonus(), false);
  assert.equal(game.claimBonus(600), false);
  world.enemies.length = 0;
  tick(game, 1);
  assert.equal(game.canClaimBonus(), false);
  world.stageStats.sweep = true;
  const clock = world.statusTimer;
  assert.equal(game.canClaimBonus(), true);
  assert.equal(game.claimBonus(700), false);
  assert.equal(game.claimBonus(600), true);
  assert.equal(world.statusTimer, clock);
  assert.equal(game.canClaimBonus(), false);
  assert.equal(game.claimBonus(150), false);
  assert.equal(world.stageStats.bonus, 600);
  assert.deepEqual(world.players.map(player => player.score), [300, 300]);
  assert.deepEqual(world.players.map(player => player.lives), [4, 3]);
  assert.equal(world.stageStats.jackpotLifePlayer, 1);
  assert.equal(world.score, 600);
  tick(game, 601);
  assert.equal(game.claimBonus(300), false);
  assert.deepEqual(world.players.map(player => player.score), [450, 450]);
  assert.equal(world.score, 900);
});

test('the jackpot grants one spare above five to the player with fewer lives and saves it', () => {
  const game = createGame(2, {startAt: 9});
  const {world} = game;
  world.players[0].lives = 7;
  world.players[1].lives = 5;
  world.enemies.length = 0;
  tick(game, 1);
  assert.equal(game.claimBonus(600), true);
  assert.deepEqual(world.players.map(player => player.lives), [7, 6]);
  assert.deepEqual(world.players.map(player => player.score), [300, 300]);
  assert.equal(world.stageStats.jackpotLifePlayer, 2);
  assert.equal(game.claimBonus(600), false);
  tick(game, 830);
  assert.equal(world.levelIndex, 10);
  assert.deepEqual(world.checkpoint.lives, [7, 6]);
  const resumed = createGame(2, {checkpoint: world.checkpoint});
  assert.deepEqual(resumed.world.players.map(player => player.lives), [7, 6]);
});

test('the jackpot revives the downed teammate and also adds a spare in solo', () => {
  const duo = createGame(2, {startAt: 9});
  const solo = createGame(1, {startAt: 9});
  const teammate = duo.world.players[1];
  Object.assign(teammate, {lives: 0, x: 480});
  solo.world.players[0].lives = 5;
  for (const game of [duo, solo]) {
    game.world.enemies.length = 0;
    tick(game, 1);
    assert.equal(game.claimBonus(600), true);
  }
  assert.equal(teammate.lives, 1);
  assert.equal(teammate.x, duo.world.level.players[1].x);
  assert.deepEqual(duo.world.players.map(player => player.score), [600, 0]);
  assert.equal(solo.world.players[0].lives, 6);
  assert.equal(solo.world.players[0].score, 600);
});

test('a boss finisher belongs to the ball owner and offers the machine without a sweep', () => {
  const game = createGame(2, {startAt: 9});
  const {world} = game;
  const boss = world.enemies.find(enemy => enemy.kind === 'boss');
  world.players[0].lives = 0;
  Object.assign(boss, {hp: 1, stun: 10});
  world.balls.push({x: boss.x - 18, y: boss.y, r: 24, vx: 560, vy: 0, owner: 2, hits: 1});
  tick(game, 1);
  assert.equal(world.stageStats.sweep, false);
  assert.equal(game.canClaimBonus(), true);
  assert.deepEqual(world.players.map(player => player.score), [0, boss.points]);

  tick(game, 601);
  assert.equal(world.status, 'settlement');
  assert.equal(game.claimBonus(300), true);
  assert.deepEqual(world.players.map(player => player.lives), [0, 3]);
  assert.deepEqual(world.stageStats.players, [
    {combat: 0, pickups: 0, clear: 0, bonus: 0},
    {combat: boss.points, pickups: 0, clear: 1000, bonus: 300},
  ]);
  assert.equal(world.score, boss.points + 1300);
  tick(game, 220);
  assert.equal(world.levelIndex, 10);
  assert.equal(game.canClaimBonus(), false);
  assert.equal(world.stageStats.bonus, 0);
});

test('an upper snowball rebounds three times, while a floor snowball shatters on impact', () => {
  const game = createGame(1);
  const {world} = game;
  const upper = {x: 909, y: 420, r: 22, vx: 565, vy: 0, owner: 1, hits: 1, bounces: 0};
  const floor = {...upper, y: 550};
  world.balls.push(upper, floor);
  tick(game, 1);
  assert.deepEqual(world.balls, [upper]);
  assert.equal(upper.bounces, 1);
  assert.ok(upper.vx < 0);
  for (let bounce = 2; bounce < 5; bounce++) {
    Object.assign(upper, {x: upper.vx < 0 ? 51 : 909, y: 420, vy: 0});
    tick(game, 1);
    if (bounce <= 3) assert.equal(upper.bounces, bounce);
  }
  assert.equal(world.balls.length, 0);
});

test('a moving ball can carry both players, jump releases one, and shattering releases the other', () => {
  const game = createGame(2);
  const {world} = game;
  const [first, second] = world.players;
  world.enemies.forEach(enemy => { enemy.stun = 10; });
  Object.assign(first, {x: 487, invuln: 20});
  Object.assign(second, {x: 509, invuln: 20});
  const ball = {x: 480, y: 550, r: 22, vx: 565, vy: 0, owner: 1, hits: 1};
  world.balls.push(ball);
  tick(game, 6);
  assert.equal(first.ride, ball);
  assert.equal(second.ride, ball);
  assert.ok(first.x > 500 && second.x > 500);
  tick(game, 1, [{jump: true, jumpPressed: true}]);
  assert.equal(first.ride, null);
  assert.equal(second.ride, ball);
  assert.ok(first.vy < -500);
  tick(game, 115);
  assert.ok(!world.balls.includes(ball));
  assert.equal(second.ride, null);
  assert.equal(second.lives, 3);
});

test('the timed pursuer warns, threatens players, and leaves when regular foes are cleared', () => {
  const game = createGame(1);
  const {world} = game;
  const player = world.players[0];
  world.enemies.forEach(enemy => { enemy.stun = 120; });
  tick(game, 36 * 120 - 1);
  assert.equal(world.chasePhase, 'quiet');
  tick(game, 1);
  assert.equal(world.chasePhase, 'warning');
  assert.equal(world.pursuer, null);
  tick(game, 8 * 120);
  assert.equal(world.chasePhase, 'active');
  const pursuer = world.pursuer;
  const initialDistance = Math.abs(player.x - pursuer.x);
  tick(game, 120);
  assert.ok(Math.abs(player.x - pursuer.x) < initialDistance);
  Object.assign(pursuer, {x: player.x, y: player.y});
  world.shots.push({x: player.x, y: player.y - 16, vx: 0, owner: 1, life: 0.3});
  tick(game, 1);
  assert.equal(player.lives, 2);
  assert.equal(world.pursuer, pursuer);
  player.invuln = 0;
  Object.assign(pursuer, {x: player.x, y: player.y});
  world.enemies.length = 0;
  tick(game, 1);
  assert.equal(player.lives, 2);
  assert.equal(world.status, 'clear');
  assert.equal(world.pursuer, null);
  assert.equal(world.chasePhase, 'quiet');
});

test('a boss fight does not spawn a timeout pursuer', () => {
  const game = createGame(1, {startAt: 9});
  game.world.players[0].invuln = 120;
  tick(game, 45 * 120);
  assert.equal(game.world.status, 'playing');
  assert.equal(game.world.chasePhase, 'quiet');
  assert.equal(game.world.pursuer, null);
});

test('players can jump onto a frozen foe then use it to reach a higher ledge', () => {
  const game = createGame(1);
  const {world} = game;
  const player = world.players[0];
  world.level = {...world.level, platforms: [{x1: 28, x2: 932, y: 550}, {x1: 420, x2: 540, y: 402}]};
  world.enemies.splice(1);
  Object.assign(world.enemies[0], {x: player.x, y: 550, frozen: 6, chill: 2});
  tick(game, 101, [{jump: true}]);
  assert.equal(player.y, 502);
  assert.equal(player.onSnowball, true);
  tick(game, 2);
  tick(game, 100, [{jump: true}]);
  assert.equal(player.y, 402);
  assert.ok(player.grounded);
  assert.equal(player.onSnowball, false);
});

test('down drops through one thin shelf and cannot drop through thick ground', () => {
  const game = createGame(1);
  const {world} = game;
  const player = world.players[0];
  world.level = {...world.level, platforms: [
    {x1: 28, x2: 932, y: 550, thick: true},
    {x1: 345, x2: 615, y: 520, thick: true},
    {x1: 385, x2: 575, y: 490},
    {x1: 400, x2: 560, y: 445},
  ]};
  world.enemies.forEach(enemy => { enemy.stun = 10; });
  Object.assign(player, {x: 480, y: 445, vy: 0, invuln: 10});
  tick(game, 1);
  assert.equal(player.y, 445);
  tick(game, 90, [{down: true}]);
  assert.equal(player.y, 490);
  tick(game, 1);
  tick(game, 90, [{down: true}]);
  assert.equal(player.y, 520);
  tick(game, 1);
  tick(game, 90, [{down: true}]);
  assert.equal(player.y, 520);
});

test('a spent climbing helper returns if an enemy still guards a high platform', () => {
  const index = levels.findIndex(level => level.spawns.some(spawn => spawn.climbHelper));
  assert.ok(index >= 0);
  const game = createGame(1, {startAt: index});
  const {world} = game;
  const helper = world.enemies.find(enemy => enemy.climbHelper);
  assert.ok(helper);
  helper.dead = true;
  tick(game, 300);
  const restored = world.enemies.find(enemy => enemy.climbHelper);
  assert.ok(restored && restored !== helper && restored.renewed);
  assert.ok(world.enemies.some(enemy => enemy.climbTarget));
});

test('every stage can advance, and the five bosses take damage only from rolling snowballs', () => {
  const game = createGame(1);
  const {world} = game;
  world.players[0].invuln = 60;
  for (let stage = 0; stage < 50; stage++) {
    assert.equal(world.levelIndex, stage);
    const boss = world.enemies.find(enemy => enemy.kind === 'boss');
    if (boss) {
      boss.stun = 10;
      const health = boss.hp;
      world.shots.push({x: boss.x, y: boss.y - 20, vx: 0, owner: 1, life: 1});
      tick(game, 1);
      assert.equal(boss.hp, health);
      for (let i = 0; i < health; i++) {
        boss.flash = 0;
        world.balls.push({x: boss.x - 18, y: boss.y, r: 24, vx: 560, vy: 0, owner: 1, hits: 1});
        tick(game, 1);
      }
      assert.equal(boss.hp, 0);
    } else {
      world.enemies.length = 0;
    }
    tick(game, 850);
  }
  assert.equal(world.status, 'won');
});

test('chapter settlement captures the campaign and resumes at the next chapter', () => {
  const game = createGame(2, {startAt: 9});
  const {world} = game;
  world.enemies.length = 0;
  world.score = 12800;
  world.nextLifeScore = 15000;
  world.maxCombo = 4;
  world.marks = 2;
  Object.assign(world.players[0], {score: 8300, nextLifeScore: 15000});
  world.players[1].score = 4500;
  world.players[0].lives = 4;
  world.players[0].effects.reach = 11;
  world.players[1].lives = 0;
  tick(game, 835);
  assert.equal(world.levelIndex, 10);
  const checkpoint = world.checkpoint;
  assert.equal(checkpoint.nextLevel, 10);
  assert.deepEqual(checkpoint.lives, [4, 0]);
  assert.deepEqual(checkpoint.playerScores, [9300, 4500]);
  assert.deepEqual(checkpoint.playerNextLifeScores, [15000, 5000]);
  const resumed = createGame(2, {checkpoint}).world;
  assert.equal(resumed.levelIndex, 10);
  assert.equal(resumed.score, 13800);
  assert.equal(resumed.nextLifeScore, 15000);
  assert.equal(resumed.maxCombo, 4);
  assert.equal(resumed.marks, 2);
  assert.deepEqual(resumed.players.map(player => player.lives), [4, 0]);
  assert.deepEqual(resumed.players.map(player => player.score), [9300, 4500]);
  assert.deepEqual(resumed.players.map(player => player.nextLifeScore), [15000, 5000]);
  assert.equal(resumed.players[0].effects.reach, checkpoint.effects[0].reach);
  assert.ok(checkpoint.effects[0].reach > 5.9 && checkpoint.effects[0].reach < 6);
});

test('every cleared regular stage checkpoints the next stage after loot and scoring', () => {
  const game = createGame(1, {startAt: 26});
  const {world} = game;
  world.enemies.length = 0;
  tick(game, 601);
  assert.equal(world.status, 'settlement');
  assert.equal(world.checkpoint, undefined);
  tick(game, 220);
  assert.equal(world.levelIndex, 27);
  assert.equal(world.checkpoint?.nextLevel, 27);
  assert.equal(world.checkpoint.score, 300);
  assert.deepEqual(world.checkpoint.playerScores, [300]);
});

test('a legacy team score splits evenly on resume without granting prior life milestones again', () => {
  const legacy = {mode: 2, nextLevel: 10, score: 35001, nextLifeScore: 45000,
    maxCombo: 4, marks: 2, lives: [5, 2], effects: [{}, {}]};
  const {world} = createGame(2, {checkpoint: legacy});
  assert.equal(world.score, 35001);
  assert.equal(world.nextLifeScore, 45000);
  assert.deepEqual(world.players.map(player => player.score), [17501, 17500]);
  assert.deepEqual(world.players.map(player => player.nextLifeScore), [25000, 25000]);
  assert.deepEqual(world.players.map(player => player.lives), [5, 2]);
});

test('the fourth reward mark can revive a downed teammate', () => {
  const game = createGame(2);
  const {world} = game;
  const [collector, teammate] = world.players;
  teammate.lives = 0;
  for (let i = 0; i < 4; i++) {
    world.pickups.push({x: collector.x, y: collector.y, vy: 0, kind: 'mark', life: 1});
    tick(game, 1);
    assert.equal(world.marks, (i + 1) % 4);
    assert.equal(teammate.lives, i === 3 ? 1 : 0);
  }
});

test('a crystal shield absorbs one hit before ordinary contact damage resumes', () => {
  const game = createGame(1, {random: () => 0.5});
  const {world} = game;
  const [player] = world.players;
  world.pickups.push({x: player.x, y: player.y, vy: 0, kind: 'guard', life: 1});
  tick(game, 1);
  assert.ok(player.effects.guard > 0);
  Object.assign(world.enemies[0], {x: player.x, y: player.y, stun: 10});
  player.invuln = 0;
  tick(game, 1);
  assert.equal(player.lives, 3);
  assert.equal(player.effects.guard, 0);
  tick(game, 100);
  assert.equal(player.lives, 2);
});

test('secret room timers return both players to the route and preserve collected marks', () => {
  for (const [index, room] of Object.entries(bonusRooms)) {
    const levelIndex = Number(index);
    const game = createGame(2, {startAt: levelIndex});
    const {world} = game;
    const seed = world.pickups.find(item => item.kind === 'portal-seed');
    assert.ok(seed);
    Object.assign(world.players[0], {x: seed.x, y: seed.y});
    tick(game, 1);
    world.enemies.length = 0;
    tick(game, 835);
    assert.equal(world.status, 'bonus');
    assert.equal(world.checkpoint, undefined);
    assert.equal(world.levelIndex, levelIndex);
    assert.equal(world.level.name, room.name);
    const mark = world.pickups.find(item => item.kind === 'mark');
    Object.assign(world.players[0], {x: mark.x, y: mark.y});
    tick(game, 1);
    assert.equal(world.marks, 1);
    tick(game, Math.ceil(world.bonusClock * 120) + 2);
    assert.equal(world.levelIndex, levelIndex + 1);
    assert.equal(world.status, 'playing');
    assert.equal(world.marks, 1);
    assert.equal(world.players.length, 2);
    assert.equal(world.checkpoint?.nextLevel, levelIndex + 1);
    assert.equal(world.checkpoint.marks, 1);
  }
});

test('snowballs deal double damage when a boss is recovering', () => {
  const game = createGame(1, {startAt: 9});
  const {world} = game;
  const boss = world.enemies.find(enemy => enemy.kind === 'boss');
  boss.bossRecovery = 0.5;
  const health = boss.hp;
  world.balls.push({x: boss.x, y: boss.y, r: 24, vx: 560, vy: 0, owner: 1, hits: 1});
  tick(game, 1);
  assert.equal(boss.hp, health - 2);
});

test('ordinary enemies cannot hurt players until all three frost layers have thawed', () => {
  const game = createGame(1);
  const {world} = game;
  const [player] = world.players;
  const [enemy] = world.enemies;
  world.enemies = [enemy];
  player.invuln = 0;
  Object.assign(enemy, {x: player.x, y: player.y, frozen: 0.05, chill: 3, stun: 10});
  for (const layer of [3, 2, 1]) {
    assert.equal(enemy.chill, layer);
    tick(game, 1);
    assert.equal(player.lives, 3, 'contact with frost layer ' + layer);
    for (let frame = 0; frame < 240 && enemy.chill === layer; frame++) tick(game, 1);
  }
  assert.equal(enemy.chill, 0);
  assert.equal(player.lives, 2);
});
