const SNOW_WINDUP = 0.78;
const SNOW_INTERVAL = 3.15;

const profiles = {
  'snow-shot': {w: 18, h: 14, remaining: 1.6},
  'root-wave': {w: 30, h: 16, remaining: 1.9},
  'ore-crack': {w: 96, h: 23, remaining: 0.55},
  'beacon-ray': {w: 31, h: 14, remaining: 1.75},
  'aurora-shard': {w: 22, h: 30, remaining: 0.78},
  'crown-wave': {w: 27, h: 15, remaining: 1.02},
};

const clamp = (x, low, high) => Math.max(low, Math.min(high, x));

function nearestTarget(players, source, eligible) {
  let nearest = null;
  let distance = Infinity;
  for (const player of players) {
    if (!player.lives || player.invuln > 0 || !eligible(player)) continue;
    const delta = Math.abs(player.x - source.x);
    if (delta >= distance) continue;
    distance = delta;
    nearest = player;
  }
  return nearest;
}

function addHazard(world, kind, options) {
  const hazard = {kind, vx: 0, vy: 0, warning: 0, active: true, ...profiles[kind], ...options};
  world.hazards.push(hazard);
}

function bossPattern(world, boss, {left, right, floor}) {
  const variant = boss.variant ?? 'crown';
  const face = boss.face || 1;
  const warning = boss.windup > 0 ? boss.windup : 0.65;
  const target = nearestTarget(world.players, boss, () => true);
  if (!target) return false;
  const base = {x: boss.x, y: floor, active: false, warning, bossHazard: true};

  if (variant === 'root') {
    addHazard(world, 'root-wave', {...base, warning: warning + 0.16,
      vx: face * 245, emitter: boss, offset: face * 56});
  } else if (variant === 'ore') {
    addHazard(world, 'ore-crack', {...base, warning: warning + 0.83,
      x: clamp(boss.x + face * 135, left + 54, right - 54)});
  } else if (variant === 'beacon') {
    addHazard(world, 'beacon-ray', {...base, warning: warning + 0.10,
      y: floor - 43, vx: face * 340, emitter: boss, offset: face * 43});
  } else if (variant === 'aurora') {
    addHazard(world, 'aurora-shard', {...base, warning: warning + 0.04,
      x: clamp(target.x, left + 28, right - 28), vy: 340, startY: floor - 222});
  } else if (variant === 'crown') {
    for (const direction of [-1, 1]) {
      addHazard(world, 'crown-wave', {...base, warning: warning + 0.07,
        vx: direction * 280, emitter: boss, offset: direction * 53});
    }
  } else {
    return false;
  }
  return true;
}

function trackEmitter(hazard, left, right) {
  if (!hazard.emitter) return;
  const halfWidth = hazard.w / 2;
  hazard.x = clamp(hazard.emitter.x + hazard.offset, left + halfWidth, right - halfWidth);
}

function updateRangedEnemy(world, enemy, dt, {play}) {
  if (!enemy.ranged || enemy.dead) return;
  const disabled = enemy.chill > 0 || enemy.frozen || enemy.stun || enemy.hop || enemy.airborne;
  const cooldown = enemy.rangedCooldown ?? 1.05 + ((enemy.homeX ?? enemy.x) % 41) * 0.015;
  enemy.rangedCooldown = Math.max(0, cooldown - dt);
  if (disabled) {
    if (enemy.rangedWindup > 0) enemy.rangedCooldown = Math.max(0.7, enemy.rangedCooldown);
    enemy.rangedWindup = 0;
    enemy.rangedAim = 0;
    return;
  }
  if (enemy.rangedWindup > 0) {
    enemy.rangedWindup = Math.max(0, enemy.rangedWindup - dt);
    if (enemy.rangedWindup > 0) return;
    const aim = enemy.rangedAim;
    addHazard(world, 'snow-shot', {
      x: enemy.x + aim * (enemy.w / 2 + 8),
      y: enemy.y - 13,
      vx: aim * 250,
    });
    enemy.rangedAim = 0;
    enemy.rangedCooldown = SNOW_INTERVAL;
    play('hazard-fire');
    return;
  }
  if (enemy.rangedCooldown > 0) return;
  const target = nearestTarget(world.players, enemy, player => {
    const distance = Math.abs(player.x - enemy.x);
    const height = player.y - enemy.y;
    return distance >= 74 && distance <= 355 && height > -16 && height < 24;
  });
  if (!target) return;
  enemy.rangedAim = Math.sign(target.x - enemy.x);
  enemy.rangedWindup = SNOW_WINDUP;
  play('hazard-warn');
}

export function updateHazards(world, dt, {left, right, floor, play = () => {}}) {
  world.hazards ??= [];
  const boss = world.enemies.find(enemy => enemy.kind === 'boss' && !enemy.dead && enemy.hp !== 0);
  let fired = false;
  world.hazards = world.hazards.filter(hazard => {
    if (hazard.bossHazard && !boss) return false;
    if (!hazard.active) {
      trackEmitter(hazard, left, right);
      hazard.warning = Math.max(0, hazard.warning - dt);
      if (hazard.warning > 0) return true;
      hazard.active = true;
      hazard.y = hazard.startY ?? hazard.y;
      fired = true;
    }
    hazard.x += hazard.vx * dt;
    hazard.y = Math.min(floor, hazard.y + hazard.vy * dt);
    hazard.remaining -= dt;
    return hazard.remaining > 0 && hazard.x + hazard.w / 2 >= left && hazard.x - hazard.w / 2 <= right;
  });
  if (fired) play('hazard-fire');

  for (const enemy of world.enemies) updateRangedEnemy(world, enemy, dt, {play});
  if (boss) {
    const startsWindup = boss.bossMove === 'windup' && boss.hazardMove !== 'windup' && !boss.bossFollowUp;
    if (startsWindup && bossPattern(world, boss, {left, right, floor})) {
      for (const hazard of world.hazards) {
        if (!hazard.active) trackEmitter(hazard, left, right);
      }
      play('hazard-warn');
    }
    boss.hazardMove = boss.bossMove;
  }
}
