import { levels } from './levels.mjs';
import { bossProfiles, moveBoss } from './bosses.mjs';
import { travelBetweenPlatforms } from './enemy-travel.mjs';
import { updateHazards } from './battle-hazards.mjs';
import { bonusRooms } from './bonus-rooms.mjs';

const LEFT = 28;
const RIGHT = 932;
const FLOOR = 550;
const GRAVITY = 1460;
const PLAYER_W = 28;
const PLAYER_H = 42;
const STEP = 1 / 120;
const FROZEN_HEIGHT = 48;
const RUN_SPEED = 245;
const PUSH_GAP = (FROZEN_HEIGHT + PLAYER_W) / 2 - 3;
const CHILL_LAYER_SECONDS = 1.7;
const FROZEN_SECONDS = 7.6;
const SHOT_SPEED = 620;
const SHOT_RANGE = 284;
const BOOSTED_SHOT_RANGE = 415;
const SHOT_FALL_GRAVITY = 1080;
const SHOT_FALL_FORWARD = 0.33;
const MAX_REBOUNDS = 3;
const CLEAR_SECONDS = 5;
const SETTLEMENT_SECONDS = 1.8;
const BONUS_SECONDS = 12;
const POTION_CHANCE = 0.18;
const GUARD_CHANCE = 0.025;
const MARK_CHANCE = 0.055;
const MARKS_FOR_LIFE = 4;
const WARNING_AT = 36;
const PURSUIT_AT = 44;
const FIRST_EXTRA_LIFE = 5000;
const EXTRA_LIFE_INTERVAL = 10000;
const REWARD_LIFE_CAP = 5;
const BERRY_POINTS = 250;
const BONUS_JACKPOT = 600;
const BONUS_PRIZES = [150, 300, BONUS_JACKPOT];
const kinds = {
  moss: {w: 34, h: 34, speed: 41, points: 100},
  bat: {w: 38, h: 30, speed: 60, points: 160},
  ram: {w: 40, h: 37, speed: 66, points: 220},
  spring: {w: 35, h: 35, speed: 46, points: 180},
  shell: {w: 42, h: 34, speed: 34, points: 210},
};
export const potions = {
  swift: {name: '风铃药水', effect: '疾跑', color: '#a0f5ba'},
  frost: {name: '冰芯药水', effect: '强冻', color: '#a4e6ff'},
  reach: {name: '远星药水', effect: '远射', color: '#ffb6ed'},
  guard: {name: '晶盾药水', effect: '晶盾', color: '#ffdea0', duration: 8},
};
const potionKeys = Object.keys(potions);
const commonPotions = ['swift', 'frost', 'reach'];
const POTION_DURATION = 12;
const playerColors = ['#ffab78', '#8af3de'];
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const toward = (n, destination, max) => n + clamp(destination - n, -max, max);
const close = (a, ah, b, bh, width) =>
  Math.abs(a.x - b.x) < width && a.y > b.y - bh && a.y - ah < b.y;
const stationarySnowball = enemy => enemy.frozen > 0 && !enemy.dead && !enemy.frozenFall;
const scoreTotals = () => ({combat: 0, pickups: 0, clear: 0, bonus: 0});
const share = (points, index, count) => Math.floor(points / count) + Number(index < points % count);
const nextMilestone = (score, threshold = FIRST_EXTRA_LIFE) => score < threshold ? threshold
  : threshold + (Math.floor((score - threshold) / EXTRA_LIFE_INTERVAL) + 1) * EXTRA_LIFE_INTERVAL;

function surfaceAt(level, x, y) {
  return level.platforms.find(surface => surface.y === y && x >= surface.x1 && x <= surface.x2)
    ?? level.platforms.find(surface => surface.y === FLOOR);
}

function land(entity, oldY, surfaces, padding = 0) {
  if (entity.vy < 0) return null;
  let landing;
  for (const surface of surfaces) {
    if (oldY <= surface.y + 0.01 && entity.y >= surface.y && entity.x + padding >= surface.x1 &&
        entity.x - padding <= surface.x2 && (!landing || surface.y < landing.y)) landing = surface;
  }
  if (!landing) return null;
  entity.y = landing.y;
  entity.vy = 0;
  return landing;
}

export function createGame(mode = 2, {play = () => {}, random = Math.random, startAt = 0, checkpoint} = {}) {
  const world = {
    mode, levelIndex: 0, score: 0, maxCombo: 0, marks: 0, combo: 0, comboTime: 0, stageTime: 0,
    status: 'playing', statusTimer: 0, intro: 1.35, shake: 0, players: [], enemies: [],
    shots: [], balls: [], pickups: [], particles: [], labels: [], hazards: [],
    rolled: false, rebounded: false, stepped: false, nextLifeScore: FIRST_EXTRA_LIFE,
  };

  function spawnEnemy(spawn) {
    const type = spawn.kind === 'boss'
      ? bossProfiles[spawn.variant ?? 'crown']
      : kinds[spawn.kind];
    const surface = surfaceAt(world.level, spawn.x, spawn.y);
    const chargeIn = 2.1 + random();
    const phase = random() * Math.PI * 2;
    world.enemies.push({
      ...type, ...spawn, homeX: spawn.x, homeY: spawn.y, surface, face: spawn.face ?? -1,
      vx: 0, chill: 0, chillTimer: 0, frozen: 0, flash: 0, stun: 0, windup: 0, contributors: 0,
      maxChill: spawn.kind === 'boss' ? 6 : 3,
      maxHp: type.hp, chargeIn, charge: 0, phase, airborne: false,
      shield: spawn.kind === 'shell' && phase % 2.8 < 1.6, shieldFlash: 0,
      standHeight: FROZEN_HEIGHT, hopTimer: 3.1 + phase % 2.8, frozenFall: false,
    });
  }

  function resetPlayerPositions() {
    world.players = world.level.players.slice(0, mode).map((spot, i) => ({
      ...spot, id: i + 1, lives: world.players[i]?.lives ?? 3, vx: 0, vy: 0,
      score: world.players[i]?.score ?? 0, nextLifeScore: world.players[i]?.nextLifeScore ?? FIRST_EXTRA_LIFE,
      face: i === 0 ? 1 : -1, grounded: true, onSnowball: false, coyote: 0, jumpBuffer: 0,
      support: surfaceAt(world.level, spot.x, spot.y), dropFromY: null, attackCooldown: 0,
      ride: null, rideGrace: 0,
      jumpWasDown: world.players[i]?.jumpWasDown ?? false, downWasDown: world.players[i]?.downWasDown ?? false,
      invuln: 1.1, attackPose: 0, effects: world.players[i]?.effects ?? {swift: 0, frost: 0, reach: 0, guard: 0},
    }));
    if (mode === 1) world.players[0].x = (world.level.players[0].x + world.level.players[1].x) / 2;
  }

  function startLevel(index) {
    world.levelIndex = index;
    world.level = levels[index];
    Object.assign(world, {
      status: 'playing', stageTime: 0, statusTimer: 0, intro: 1.35, shake: 0,
      combo: 0, comboTime: 0, addTimer: 0, climbTimer: 0, enemies: [], shots: [], balls: [],
      pickups: [], particles: [], labels: [], hazards: [], chasePhase: 'quiet', pursuer: null,
      bonusEntry: false, bonusClock: 0,
      stageStats: {...scoreTotals(), combo: 0, sweep: false, players: Array.from({length: mode}, scoreTotals)},
      bossStage: world.level.spawns.some(spawn => spawn.kind === 'boss'),
    });
    resetPlayerPositions();
    for (const spawn of world.level.spawns) spawnEnemy(spawn);
    const room = bonusRooms[index];
    if (room) world.pickups.push({...room.entry, vy: 0, kind: 'portal-seed', life: Infinity});
  }

  function startBonus(room) {
    world.level = {name: room.name, theme: room.theme, platforms: room.platforms,
      players: room.players, chapter: world.level.chapter, spawns: []};
    Object.assign(world, {
      status: 'bonus', statusTimer: 0, bonusClock: BONUS_SECONDS, intro: 0, shake: 0,
      enemies: [], shots: [], balls: [], particles: [], labels: [], hazards: [], bossStage: false,
      pickups: room.items.map(item => ({...item, vy: 0, life: BONUS_SECONDS + STEP})),
    });
    resetPlayerPositions();
    play('potion');
  }

  function burst(x, y, color, count = 8, speed = 120) {
    for (let i = 0; i < count; i++) {
      const angle = random() * Math.PI * 2;
      const magnitude = (0.4 + random()) * speed;
      const life = 0.24 + random() * 0.24;
      world.particles.push({
        x, y, color, life, size: 2 + random() * 4,
        vx: Math.cos(angle) * magnitude, vy: Math.sin(angle) * magnitude - 40,
      });
    }
  }

  function label(x, y, text, color = '#effdff') {
    world.labels.push({x, y, text, color, life: 0.8});
  }

  function respawnPlayer(player) {
    const spot = world.level.players[player.id - 1];
    Object.assign(player, {x: spot.x, y: spot.y, vx: 0, vy: 0, invuln: 2.15,
      grounded: true, onSnowball: false, support: surfaceAt(world.level, spot.x, spot.y), dropFromY: null,
      coyote: 0, jumpBuffer: 0, ride: null, rideGrace: 0});
  }

  function fewestLivesPlayer() {
    return world.players.reduce((fewest, player) => player.lives < fewest.lives ? player : fewest);
  }

  function awardLife(reason, recipient, limit = REWARD_LIFE_CAP) {
    if (recipient.lives >= limit) return;
    if (!recipient.lives) respawnPlayer(recipient);
    recipient.lives++;
    label(recipient.x, recipient.y - 54, reason + ' +1 ♥', '#ffccc0');
    play('pickup');
  }

  function addScore(player, points, category) {
    player.score += points;
    world.score += points;
    world.stageStats[category] += points;
    world.stageStats.players[player.id - 1][category] += points;
    world.nextLifeScore = nextMilestone(world.score, world.nextLifeScore);
    while (player.score >= player.nextLifeScore) {
      player.nextLifeScore += EXTRA_LIFE_INTERVAL;
      awardLife('分数奖励', player);
    }
  }

  function shareScore(players, points, category) {
    players.forEach((player, index) => addScore(player, share(points, index, players.length), category));
  }

  function recordHit(enemy, ball) {
    if (ball.hits > 1) {
      world.combo = ball.hits;
      world.comboTime = 1.35;
      world.maxCombo = Math.max(world.maxCombo, ball.hits);
      world.stageStats.combo = Math.max(world.stageStats.combo, ball.hits);
    }
    if (enemy.renewed) return;
    ball.stageHits = (ball.stageHits ?? 0) + 1;
    if (ball.stageHits === world.level.spawns.length) world.stageStats.sweep = true;
    const points = enemy.points + (ball.hits - 1) * 100;
    addScore(world.players[ball.owner - 1], points, 'combat');
    label(enemy.x, enemy.y - enemy.h - 10, '+' + points, playerColors[ball.owner - 1]);
  }

  function rollPickup(enemy, ball) {
    if (enemy.renewed) return;
    const roll = random();
    let kind = ball.hits === 3 && world.levelIndex >= 1 ? 'heart' : 'berry';
    if (roll < POTION_CHANCE) kind = commonPotions[Math.floor(random() * commonPotions.length)];
    else if (roll < POTION_CHANCE + GUARD_CHANCE) kind = 'guard';
    else if (roll < POTION_CHANCE + GUARD_CHANCE + MARK_CHANCE) kind = 'mark';
    else if (mode === 2) {
      const partner = world.players.find(player => player.id !== ball.owner);
      const contributions = ball.contributors | enemy.contributors;
      if (kind === 'heart' && world.players.some(player => !player.lives)) kind = 'assist-heart';
      else if (kind === 'berry' && (contributions & (1 << partner.id))) kind = 'coop-crystal';
    }
    world.pickups.push({x: enemy.x, y: enemy.y - 12, vy: -115,
      kind, life: potions[kind] || kind === 'mark' ? 10 : 6, collectAfter: 0.17});
  }

  function kick(player, enemy) {
    enemy.dead = true;
    const radius = 22;
    const ball = {
      x: clamp(enemy.x, LEFT + radius, RIGHT - radius), y: enemy.y, r: radius,
      vx: player.face * 565, vy: 0,
      owner: player.id, hits: 1, bounces: 0, catchDelay: 0.12, struck: new Set(),
      contributors: enemy.contributors,
    };
    world.balls.push(ball);
    world.rolled = true;
    recordHit(enemy, ball);
    burst(enemy.x, enemy.y - 17, '#c6f9ff', 15, 145);
    play('roll', 1);
  }

  function followBall(player, ball) {
    const offset = world.mode === 2 ? (player.id === 1 ? -5 : 5) : 0;
    player.x = clamp(ball.x + offset, LEFT + PLAYER_W / 2, RIGHT - PLAYER_W / 2);
    player.y = Math.max(46, ball.y - ball.r * 0.55);
  }

  function leaveBall(player, jumping) {
    const ball = player.ride;
    followBall(player, ball);
    Object.assign(player, {ride: null, rideGrace: 0.36, vx: ball.vx * 0.4,
      vy: jumping ? -575 : -105, invuln: Math.max(player.invuln, 0.24)});
    if (jumping) {
      burst(player.x, player.y - 2, '#c6edff', 4, 46);
      play('jump');
    }
  }

  function updateRiders() {
    for (const player of world.players) {
      if (!player.lives) continue;
      if (player.ride) {
        if (player.ride.dead) leaveBall(player, false);
        else followBall(player, player.ride);
        continue;
      }
      if (player.rideGrace > 0) continue;
      const ball = world.balls.find(candidate => (candidate.owner !== player.id || !candidate.catchDelay) &&
        close(player, PLAYER_H - 6, candidate, candidate.r * 2, PLAYER_W / 2 + candidate.r - 4));
      if (!ball) continue;
      Object.assign(player, {ride: ball, grounded: false, onSnowball: false, support: null,
        dropFromY: null, coyote: 0, jumpBuffer: 0, attackPose: 0, vx: 0, vy: 0});
      followBall(player, ball);
    }
  }

  function pushSnowball(player, previousX, direction, dt) {
    const travel = (player.x - previousX) * direction;
    if (travel <= 0 || !player.grounded || player.onSnowball) return;

    let snowball;
    let distance = PUSH_GAP + travel;
    for (const enemy of world.enemies) {
      const ahead = (enemy.x - previousX) * direction;
      if (stationarySnowball(enemy) && enemy.y === player.y && ahead >= 0 && ahead < distance) {
        snowball = enemy;
        distance = ahead;
      }
    }
    if (!snowball) return;

    const radius = FROZEN_HEIGHT / 2;
    const limit = direction > 0
      ? Math.min(RIGHT - radius, snowball.range?.[1] ?? RIGHT)
      : Math.max(LEFT + radius, snowball.range?.[0] ?? LEFT);
    let available = (limit - snowball.x) * direction;
    for (const other of world.enemies) {
      const ahead = (other.x - snowball.x) * direction;
      if (other !== snowball && stationarySnowball(other) && other.y === snowball.y && ahead >= 0) {
        available = Math.min(available, ahead - FROZEN_HEIGHT);
      }
    }

    const shift = Math.max(0, Math.min(travel, PUSH_GAP + travel - distance, available));
    if (shift > 0) snowball.contributors |= 1 << player.id;
    snowball.x += direction * shift;
    snowball.homeX = snowball.x;
    if (snowball.x < snowball.surface.x1 || snowball.x > snowball.surface.x2) {
      snowball.frozenFall = true;
      snowball.vy = 0;
    }

    const advance = Math.max(0, distance + shift - PUSH_GAP);
    player.x = previousX + direction * advance;
    player.vx = direction * advance / dt;
  }

  function playerStep(player, input, dt) {
    const jump = Boolean(input.jump);
    const justJumped = Boolean(input.jumpPressed) || (jump && !player.jumpWasDown);
    const releasedJump = !jump && player.jumpWasDown;
    const down = Boolean(input.down);
    const justPressedDown = Boolean(input.downPressed) || (down && !player.downWasDown);
    player.jumpWasDown = jump;
    player.downWasDown = down;
    if (!player.lives) return;
    player.invuln = Math.max(0, player.invuln - dt);
    player.attackPose = Math.max(0, player.attackPose - dt);
    player.attackCooldown -= dt;
    player.rideGrace = Math.max(0, player.rideGrace - dt);
    for (const kind of potionKeys) player.effects[kind] = Math.max(0, player.effects[kind] - dt);
    const jumpingFromBall = Boolean(player.ride && justJumped);
    if (player.ride) {
      if (!jumpingFromBall) return;
      leaveBall(player, true);
    }
    player.coyote = player.grounded ? 0.085 : Math.max(0, player.coyote - dt);
    player.jumpBuffer = justJumped && !jumpingFromBall ? 0.11 : Math.max(0, player.jumpBuffer - dt);
    const direction = Number(Boolean(input.right)) - Number(Boolean(input.left));
    const air = player.grounded ? 1 : 0.82;
    const boost = player.effects.swift ? 1.28 : 1;
    player.vx = toward(player.vx, direction * RUN_SPEED * boost, (direction ? 2200 : 2600) * air * boost * dt);
    if (direction) player.face = direction;
    const support = player.support;
    if (justPressedDown && player.grounded && support && !support.thick &&
        !support.snowball && support.y < FLOOR) {
      player.dropFromY = support.y;
      player.vy = 45;
      player.grounded = false;
      player.coyote = 0;
      player.jumpBuffer = 0;
    } else if (player.jumpBuffer && player.coyote) {
      player.vy = -575;
      player.grounded = false;
      player.coyote = 0;
      player.jumpBuffer = 0;
      burst(player.x, player.y - 2, '#c6edff', 4, 46);
      play('jump');
    } else if (releasedJump && player.vy < -265) {
      player.vy = -265;
    }

    const oldX = player.x;
    const oldY = player.y;
    player.x = clamp(player.x + player.vx * dt, LEFT + PLAYER_W / 2, RIGHT - PLAYER_W / 2);
    player.vy = Math.min(700, player.vy + GRAVITY * dt);
    player.y += player.vy * dt;
    const frozenSteps = world.enemies.filter(stationarySnowball).map(enemy => ({
      x1: enemy.x - enemy.w / 2 - 4,
      x2: enemy.x + enemy.w / 2 + 4,
      y: enemy.y - enemy.standHeight,
      snowball: true,
    }));
    const surfaces = [...world.level.platforms, ...frozenSteps];
    const landing = land(player, oldY, player.dropFromY === null ? surfaces
      : surfaces.filter(surface => surface.y !== player.dropFromY), 6);
    if (player.dropFromY !== null && player.y > player.dropFromY + 2) player.dropFromY = null;
    player.support = landing;
    player.grounded = Boolean(landing);
    player.onSnowball = Boolean(landing?.snowball);
    if (player.onSnowball) world.stepped = true;
    if (player.y < 46) {
      player.y = 46;
      player.vy = Math.max(0, player.vy);
    }

    if (!input.attack) {
      if (direction) pushSnowball(player, oldX, direction, dt);
      return;
    }
    if (player.attackCooldown > 0) return;
    player.attackPose = 0.16;
    const frozen = world.enemies.filter(enemy => !enemy.dead && enemy.frozen > 0 &&
      close(player, PLAYER_H, enemy, enemy.h, 49) && (enemy.x - player.x) * player.face > -13);
    frozen.sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x));
    if (frozen.length) {
      kick(player, frozen[0]);
      player.attackCooldown = 0.23;
      return;
    }
    world.shots.push({x: clamp(player.x + player.face * 16, LEFT, RIGHT), y: player.y - 24, vx: player.face * SHOT_SPEED,
      owner: player.id, power: player.effects.frost ? 2 : 1,
      vy: 0, falling: false,
      life: (player.effects.reach ? BOOSTED_SHOT_RANGE : SHOT_RANGE) / SHOT_SPEED});
    player.attackCooldown = 0.17;
    play('shot');
  }

  function enemyStep(enemy, dt) {
    enemy.flash = Math.max(0, enemy.flash - dt);
    enemy.shieldFlash = Math.max(0, enemy.shieldFlash - dt);
    if (enemy.frozen > 0) {
      if (enemy.frozenFall) {
        const oldY = enemy.y;
        enemy.vy = Math.min(700, enemy.vy + GRAVITY * dt);
        enemy.y += enemy.vy * dt;
        const landing = land(enemy, oldY, world.level.platforms, 2);
        if (landing) Object.assign(enemy, {
          surface: landing, homeX: enemy.x, homeY: landing.y, frozenFall: false,
        });
      }
      enemy.frozen = Math.max(0, enemy.frozen - dt);
      if (enemy.frozen === 0) {
        enemy.chill = enemy.maxChill - 1;
        enemy.chillTimer = CHILL_LAYER_SECONDS;
        burst(enemy.x, enemy.y - 14, '#b7e9fc', 8);
      }
      return;
    }
    enemy.chillTimer = Math.max(0, enemy.chillTimer - dt);
    if (!enemy.chillTimer && enemy.chill) {
      enemy.chill = enemy.kind === 'boss' ? 0 : enemy.chill - 1;
      enemy.chillTimer = enemy.chill ? CHILL_LAYER_SECONDS : 0;
      if (!enemy.chill) enemy.contributors = 0;
    }
    enemy.stun = Math.max(0, enemy.stun - dt);
    if (enemy.stun) {
      enemy.vx = 0;
      return;
    }
    if (enemy.kind === 'boss') {
      moveBoss(enemy, dt, {players: world.players, left: LEFT, right: RIGHT, floor: FLOOR, play});
      return;
    }
    if (enemy.chill > 0) {
      enemy.vx = 0;
      enemy.vy = 0;
      return;
    }
    const min = Math.max(enemy.surface.x1 + enemy.w / 2, enemy.range?.[0] ?? LEFT);
    const max = Math.min(enemy.surface.x2 - enemy.w / 2, enemy.range?.[1] ?? RIGHT);
    if (enemy.kind === 'shell') {
      enemy.phase = (enemy.phase + dt) % 2.8;
      enemy.shield = enemy.phase < 1.6;
    }
    const canTravel = !enemy.climbHelper && !enemy.climbTarget && !(world.bossStage && enemy.homeY === FLOOR);
    if (travelBetweenPlatforms(enemy, dt, {platforms: world.level.platforms, players: world.players,
      allow: canTravel})) return;
    if (enemy.kind === 'bat') {
      enemy.phase += dt * 2.3;
      const hoverX = clamp(enemy.homeX + Math.sin(enemy.phase) * 53, min, max);
      enemy.vx = (hoverX - enemy.x) / dt;
      if (Math.abs(enemy.vx) > 4) enemy.face = Math.sign(enemy.vx);
      enemy.x = hoverX;
      enemy.y = enemy.homeY - 31 - Math.cos(enemy.phase * 1.6) * 18;
      return;
    }
    let speed = enemy.speed;
    if (enemy.kind === 'ram') {
      enemy.phase += dt;
      if (enemy.phase % 3.2 > 2.46) speed *= 2.4;
    } else if (enemy.kind === 'spring') {
      enemy.phase = (enemy.phase + dt) % 2.55;
      const arc = Math.max(0, (enemy.phase - 1.72) / 0.83);
      enemy.airborne = arc > 0;
      enemy.y = enemy.homeY - Math.sin(arc * Math.PI) * 58;
      if (enemy.airborne) speed *= 2.05;
    }
    enemy.vx = enemy.face * speed;
    enemy.x += enemy.vx * dt;
    if (enemy.x <= min || enemy.x >= max) {
      enemy.x = clamp(enemy.x, min, max);
      enemy.face = enemy.x <= min ? 1 : -1;
    }
  }

  function updateShots(dt) {
    for (const shot of world.shots) {
      const oldY = shot.y;
      shot.x = clamp(shot.x + shot.vx * dt, LEFT, RIGHT);
      if (!shot.falling) {
        shot.life -= dt;
        if (shot.life <= 0) {
          shot.falling = true;
          shot.vx *= SHOT_FALL_FORWARD;
          shot.vy = 0;
        }
      }
      let landing = null;
      if (shot.falling) {
        shot.vy = Math.min(560, shot.vy + SHOT_FALL_GRAVITY * dt);
        shot.y += shot.vy * dt;
        landing = land(shot, oldY, world.level.platforms);
      }
      const enemy = world.enemies.find(candidate => {
        const height = candidate.frozen ? candidate.standHeight : candidate.h;
        return !candidate.dead && Math.abs(shot.x - candidate.x) < candidate.w / 2 + 7 &&
          shot.y >= candidate.y - height - 5 && shot.y <= candidate.y + 5;
      });
      if (!enemy) {
        if (landing || shot.x <= LEFT || shot.x >= RIGHT || shot.y >= FLOOR) shot.dead = true;
        continue;
      }
      shot.dead = true;
      if (!enemy.frozen && enemy.shield && shot.vx * enemy.face < 0) {
        enemy.shieldFlash = 0.15;
        burst(shot.x, shot.y, '#fbdfad', 5, 73);
        play('block');
        continue;
      }
      enemy.contributors |= 1 << shot.owner;
      if (enemy.frozen) {
        enemy.frozen = FROZEN_SECONDS;
        burst(shot.x, shot.y, '#ecfbff', 4, 64);
        continue;
      }
      enemy.chill = Math.min(enemy.maxChill, enemy.chill + (shot.power ?? 1));
      enemy.chillTimer = CHILL_LAYER_SECONDS;
      if (enemy.kind !== 'boss') {
        enemy.flash = 0.095;
        enemy.vx = 0;
        enemy.vy = 0;
      }
      burst(shot.x, shot.y, '#8be8ff', 5, 76);
      if (enemy.kind === 'boss' || enemy.chill < enemy.maxChill) continue;
      enemy.frozen = FROZEN_SECONDS;
      enemy.vx = 0;
      enemy.shield = false;
      enemy.airborne = false;
      if (enemy.hop) {
        Object.assign(enemy, {hop: null, frozenFall: true, vy: 0, hopTimer: 3.8});
      } else if (enemy.kind === 'bat' || enemy.kind === 'spring') {
        enemy.y = enemy.homeY;
      }
      if (enemy.kind === 'spring') enemy.phase = 0;
      burst(enemy.x, enemy.y - enemy.h / 2, '#c2f7ff', 11, 132);
      play('freeze');
    }
    world.shots = world.shots.filter(shot => !shot.dead);
  }

  function updateBalls(dt) {
    for (const ball of world.balls) {
      ball.catchDelay = Math.max(0, (ball.catchDelay ?? 0) - dt);
      ball.x += ball.vx * dt;
      const oldY = ball.y;
      ball.vy = Math.min(ball.vy + GRAVITY * dt, 720);
      ball.y += ball.vy * dt;
      land(ball, oldY, world.level.platforms, 1);
      const wall = ball.vx < 0 ? LEFT + ball.r : RIGHT - ball.r;
      if (ball.vx < 0 ? ball.x <= wall : ball.x >= wall) {
        ball.x = wall;
        if (ball.y >= FLOOR - 0.1 || (ball.bounces ?? 0) >= MAX_REBOUNDS) {
          ball.dead = true;
          burst(ball.x, ball.y - ball.r, '#d5f8ff', 12, 140);
          continue;
        }
        ball.bounces = (ball.bounces ?? 0) + 1;
        ball.vx = -ball.vx;
        world.rebounded = true;
        burst(ball.x, ball.y - ball.r, '#c2ecff', 8, 110);
        play('block');
      }
      ball.struck ??= new Set();
      for (const enemy of world.enemies) {
        if (enemy.dead || ball.struck.has(enemy) ||
            !close(ball, ball.r * 2, enemy, enemy.h, ball.r + enemy.w / 2)) continue;
        ball.struck.add(enemy);
        if (enemy.kind === 'boss') {
          if (enemy.flash > 0) continue;
          const damage = enemy.bossMove === 'recover' ? 2 : 1;
          enemy.hp = Math.max(0, enemy.hp - damage);
          enemy.flash = 0.58;
          enemy.chill = 0;
          ball.dead = true;
          world.shake = 0.16;
          if (damage === 2) label(enemy.x, enemy.y - enemy.h, '破绽 ×2', '#9df3da');
          if (enemy.hp === 0) {
            for (const target of world.enemies) target.dead = true;
            addScore(world.players[ball.owner - 1], enemy.points, 'combat');
            burst(enemy.x, enemy.y - 48, '#d8f5ff', 40, 230);
          }
          burst(enemy.x, enemy.y - 34, '#bef5ff', 24, 180);
          play('hit', Math.max(2, ball.hits));
          break;
        }
        enemy.dead = true;
        ball.hits++;
        ball.r = Math.min(30, ball.r + 2);
        recordHit(enemy, ball);
        world.shake = ball.hits > 2 ? 0.13 : 0.08;
        rollPickup(enemy, ball);
        burst(enemy.x, enemy.y - enemy.h / 2, '#d1f8ff', 13, 150);
        play('hit', ball.hits);
      }
    }
    world.balls = world.balls.filter(ball => !ball.dead);
    updateRiders();
  }

  function updatePursuer(dt) {
    if (world.bossStage || world.stageTime + 1e-8 < WARNING_AT) return;
    if (!world.enemies.some(enemy => !enemy.dead)) {
      world.chasePhase = 'quiet';
      world.pursuer = null;
      return;
    }
    const target = world.players.reduce((nearest, player) => {
      if (!player.lives) return nearest;
      const pursuer = world.pursuer;
      return !nearest || (pursuer && Math.hypot(player.x - pursuer.x, player.y - pursuer.y) <
        Math.hypot(nearest.x - pursuer.x, nearest.y - pursuer.y)) ? player : nearest;
    }, null);
    if (!target) return;
    if (!world.pursuer) {
      if (world.chasePhase === 'quiet') {
        world.chasePhase = 'warning';
        play('boss');
      }
      if (world.stageTime + 1e-8 < PURSUIT_AT) return;
      const fromRight = target.x < (LEFT + RIGHT) / 2;
      world.chasePhase = 'active';
      world.pursuer = {
        x: fromRight ? RIGHT + 32 : LEFT - 32, y: clamp(target.y - 35, 80, FLOOR),
        w: 46, h: 43, face: fromRight ? -1 : 1, vx: 0, vy: 0,
      };
      play('boss');
    }
    const pursuer = world.pursuer;
    const dx = target.x - pursuer.x;
    const dy = target.y - pursuer.y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    const speed = 104 + world.level.chapter * 9;
    pursuer.vx = toward(pursuer.vx, speed * dx / distance, 520 * dt);
    pursuer.vy = toward(pursuer.vy, speed * dy / distance, 520 * dt);
    pursuer.x += pursuer.vx * dt;
    pursuer.y = clamp(pursuer.y + pursuer.vy * dt, 64, FLOOR);
    if (Math.abs(pursuer.vx) > 2) pursuer.face = Math.sign(pursuer.vx);
  }

  function checkPlayer(player) {
    if (!player.lives || player.invuln || player.ride) return;
    const touches = enemy => close(player, PLAYER_H - 6, enemy, (enemy.contactHeight ?? enemy.h) - 4,
      (PLAYER_W + (enemy.contactWidth ?? enemy.w)) / 2 - 5);
    const touchesHazard = hazard => hazard.active &&
      close(player, PLAYER_H - 6, hazard, hazard.h, (PLAYER_W + hazard.w) / 2 - 5);
    const touchesEnemy = enemy => !enemy.dead && !enemy.frozen &&
      (enemy.kind === 'boss' || enemy.chill === 0) && touches(enemy);
    if ((world.pursuer && touches(world.pursuer)) ||
        world.enemies.some(touchesEnemy) ||
        world.hazards.some(touchesHazard)) {
      if (player.effects.guard > 0) {
        player.effects.guard = 0;
        player.invuln = 0.65;
        burst(player.x, player.y - 20, potions.guard.color, 13, 132);
        label(player.x, player.y - 49, '晶盾抵挡', potions.guard.color);
        play('block');
        return;
      }
      player.lives--;
      burst(player.x, player.y - 20, playerColors[player.id - 1], 16, 146);
      world.shake = 0.13;
      play('hurt');
      if (player.lives) respawnPlayer(player);
    }
  }

  function updatePickups(dt) {
    for (const item of world.pickups) {
      const oldY = item.y;
      item.life -= dt;
      item.vy = Math.min(item.vy + GRAVITY * dt, 490);
      item.y += item.vy * dt;
      land(item, oldY, world.level.platforms);
      if (item.life <= 0) continue;
      if (item.collectAfter > 0) {
        item.collectAfter -= dt;
        continue;
      }
      const player = world.players.find(candidate => candidate.lives && close(candidate, PLAYER_H, item, 20, 24));
      if (!player) continue;
      item.life = 0;
      const potion = potions[item.kind];
      if (potion) {
        player.effects[item.kind] = potion.duration ?? POTION_DURATION;
        label(player.x, player.y - 49, potion.name, potion.color);
        play('potion');
        continue;
      }
      if (item.kind === 'portal-seed') {
        world.bonusEntry = true;
        label(player.x, player.y - 49, '发现雪藏小径', '#a6f1dc');
      } else if (item.kind === 'mark') {
        world.marks = (world.marks + 1) % MARKS_FOR_LIFE;
        if (world.marks === 0) awardLife('印记奖励', fewestLivesPlayer());
        else label(player.x, player.y - 49, '奖励印记 ' + world.marks + '/' + MARKS_FOR_LIFE, '#ffdea0');
      } else if (item.kind === 'heart' || item.kind === 'assist-heart') {
        if (item.kind === 'assist-heart') {
          const partner = world.players.find(candidate => candidate !== player && !candidate.lives);
          if (partner) {
            awardLife('援护爱心', partner);
            continue;
          }
        }
        player.lives++;
        label(player.x, player.y - 49, '+1 ♥', '#ffaeaa');
      } else if (item.kind === 'coop-crystal') {
        shareScore(world.players, BERRY_POINTS, 'pickups');
        label(player.x, player.y - 49, '接力果晶 各+' + BERRY_POINTS / world.players.length, '#e2c6ff');
      } else {
        const points = item.kind === 'bonus' ? 650 : BERRY_POINTS;
        addScore(player, points, 'pickups');
        label(player.x, player.y - 49, '+' + points, '#ffd394');
      }
      play('pickup');
    }
    world.pickups = world.pickups.filter(item => item.life > 0);
  }

  function advanceEffects(dt) {
    for (const particle of world.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 320 * dt;
    }
    for (const popup of world.labels) {
      popup.y -= dt * 37;
      popup.life -= dt;
    }
    world.particles = world.particles.filter(particle => particle.life > 0);
    world.labels = world.labels.filter(popup => popup.life > 0);
    world.shake = Math.max(0, world.shake - dt);
  }

  function clearStage() {
    Object.assign(world, {status: 'clear', statusTimer: CLEAR_SECONDS, chasePhase: 'quiet', pursuer: null, hazards: []});
    if (world.stageStats.sweep) {
      [170, 310, 428, 532, 650, 790].forEach((x, i) => {
        world.pickups.push({x, y: 38 + i % 3 * 17, vy: 0, kind: 'bonus',
          life: CLEAR_SECONDS + STEP, collectAfter: 0.22});
      });
    }
    for (const item of world.pickups) item.life = Math.max(item.life, CLEAR_SECONDS + STEP);
    play('clear');
  }

  function settleStage() {
    shareScore(world.players.filter(player => player.lives), world.bossStage ? 1000 : 300, 'clear');
    Object.assign(world, {status: 'settlement', statusTimer: SETTLEMENT_SECONDS});
  }

  function canClaimBonus() {
    return (world.status === 'clear' || world.status === 'settlement') &&
      (world.stageStats.sweep || world.bossStage) && !world.stageStats.bonus &&
      world.players.some(player => player.lives);
  }

  function claimBonus(points) {
    if (!BONUS_PRIZES.includes(points) || !canClaimBonus()) return false;
    const lifeRecipient = points === BONUS_JACKPOT ? fewestLivesPlayer() : null;
    shareScore(world.players.filter(player => player.lives), points, 'bonus');
    if (lifeRecipient) {
      awardLife('七星果台', lifeRecipient, Infinity);
      world.stageStats.jackpotLifePlayer = lifeRecipient.id;
    }
    return true;
  }

  function finishLevel() {
    const nextLevel = world.levelIndex + 1;
    if (nextLevel < levels.length) {
      world.checkpoint = {
        mode, nextLevel, score: world.score, nextLifeScore: world.nextLifeScore,
        maxCombo: world.maxCombo, marks: world.marks,
        lives: world.players.map(player => player.lives),
        playerScores: world.players.map(player => player.score),
        playerNextLifeScores: world.players.map(player => player.nextLifeScore),
        effects: world.players.map(player => ({...player.effects})),
      };
      startLevel(nextLevel);
    } else {
      world.status = 'won';
      play('win');
    }
  }

  function spawnReinforcements(dt) {
    const boss = world.enemies.find(enemy => enemy.kind === 'boss');
    const floorSupplies = world.enemies.filter(enemy => enemy.kind !== 'boss' && enemy.homeY === FLOOR).length;
    world.addTimer = boss && floorSupplies < 2 ? world.addTimer + dt : 0;
    if (world.addTimer >= 1.8) {
      const x = boss.x >= 480 ? 113 : 847;
      spawnEnemy({x, y: FLOOR, kind: 'moss', face: x < 480 ? 1 : -1, renewed: true});
      world.addTimer = 0;
    }

    const needsClimbHelper = world.enemies.some(enemy => enemy.climbTarget) &&
      !world.enemies.some(enemy => enemy.climbHelper);
    world.climbTimer = needsClimbHelper ? world.climbTimer + dt : 0;
    if (world.climbTimer >= 1.65) {
      const helper = world.level.spawns.find(spawn => spawn.climbHelper);
      if (helper) spawnEnemy({...helper, renewed: true});
      world.climbTimer = 0;
    }
  }

  function step(inputs = [], dt = STEP) {
    if (world.status === 'lost' || world.status === 'won') return;
    advanceEffects(dt);
    world.comboTime = Math.max(0, world.comboTime - dt);
    if (world.status === 'clear') {
      world.players.forEach((player, index) => playerStep(player, {...inputs[index], attack: false}, dt));
      updateShots(dt);
      updateBalls(dt);
      updatePickups(dt);
      world.statusTimer -= dt;
      if (world.statusTimer <= 1e-8) settleStage();
      return;
    }
    if (world.status === 'settlement') {
      world.statusTimer -= dt;
      if (world.statusTimer > 1e-8) return;
      if (world.bonusEntry) startBonus(bonusRooms[world.levelIndex]);
      else finishLevel();
      return;
    }
    if (world.status === 'bonus') {
      world.players.forEach((player, index) => playerStep(player, {...inputs[index], attack: false}, dt));
      updatePickups(dt);
      world.bonusClock -= dt;
      if (world.bonusClock <= 1e-8 || world.pickups.length === 0) finishLevel();
      return;
    }
    world.stageTime += dt;
    world.intro = Math.max(0, world.intro - dt);
    world.players.forEach((player, index) => playerStep(player, inputs[index] ?? {}, dt));
    for (const enemy of world.enemies) if (!enemy.dead) enemyStep(enemy, dt);
    updateShots(dt);
    updateBalls(dt);
    updatePursuer(dt);
    if (world.enemies.some(enemy => !enemy.dead)) {
      updateHazards(world, dt, {left: LEFT, right: RIGHT, floor: FLOOR, play});
      world.players.forEach(checkPlayer);
    }
    updatePickups(dt);
    world.enemies = world.enemies.filter(enemy => !enemy.dead);
    if (world.enemies.length === 0) {
      clearStage();
    } else if (world.players.every(player => player.lives === 0)) {
      world.status = 'lost';
      play('lose');
    } else {
      spawnReinforcements(dt);
    }
  }

  const resume = checkpoint?.mode === mode ? checkpoint : null;
  startLevel(clamp(Math.trunc(resume?.nextLevel ?? startAt) || 0, 0, levels.length - 1));
  if (resume) {
    Object.assign(world, {score: resume.score, maxCombo: resume.maxCombo, marks: resume.marks,
      nextLifeScore: resume.nextLifeScore});
    world.players.forEach((player, index) => {
      player.lives = resume.lives[index];
      player.score = resume.playerScores?.[index] ?? share(resume.score, index, mode);
      player.nextLifeScore = resume.playerNextLifeScores?.[index] ??
        (mode === 1 ? resume.nextLifeScore : nextMilestone(player.score));
      for (const kind of potionKeys) player.effects[kind] = resume.effects[index][kind] ?? 0;
    });
  }
  return {world, step, canClaimBonus, claimBonus};
}

export {STEP};
