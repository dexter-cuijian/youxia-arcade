const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function landingX(enemy, surface) {
  const half = enemy.w / 2;
  const min = Math.max(surface.x1 + half, enemy.range?.[0] ?? -Infinity);
  const max = Math.min(surface.x2 - half, enemy.range?.[1] ?? Infinity);
  if (min > max) return null;

  const aim = enemy.x + (enemy.face === -1 ? -38 : 38);
  if (surface.y < enemy.surface.y) return clamp(aim, min, max);

  // To drop a level, aim beyond the source ledge instead of falling through it.
  const clearance = half + 38;
  const leftMax = Math.min(max, enemy.surface.x1 - clearance);
  const rightMin = Math.max(min, enemy.surface.x2 + clearance);
  const left = min <= leftMax ? clamp(aim, min, leftMax) : null;
  const right = rightMin <= max ? clamp(aim, rightMin, max) : null;
  if (left === null) return right;
  if (right === null) return left;
  return Math.abs(left - enemy.x) < Math.abs(right - enemy.x) ? left : right;
}

function chooseHop(enemy, platforms, players) {
  let target;
  let targetDistance = Infinity;
  for (const player of players) {
    if (!(player.lives > 0)) continue;
    const distance = Math.abs(player.x - enemy.x) + Math.abs(player.y - enemy.y);
    if (distance >= targetDistance) continue;
    target = player;
    targetDistance = distance;
  }

  let chosen;
  let best = Infinity;
  for (const surface of platforms) {
    if (surface === enemy.surface) continue;
    const rise = Math.abs(surface.y - enemy.surface.y);
    if (rise < 25 || rise > 105) continue;
    const x = landingX(enemy, surface);
    if (x === null) continue;
    const drift = Math.abs(x - enemy.x);
    if (drift > 145) continue;
    const towardPlayer = target ? Math.abs(target.y - surface.y) * 0.30 + Math.abs(target.x - x) * 0.10 : 0;
    const score = drift + rise * 0.35 + towardPlayer;
    if (score >= best) continue;
    best = score;
    chosen = {
      surface, startX: enemy.x, startY: enemy.y, x,
      y: surface.y - (enemy.kind === 'bat' ? 49 : 0),
      duration: 0.61 + rise / 470 + drift / 870, elapsed: 0,
      height: surface.y > enemy.surface.y ? 80 : Math.max(46, rise * 0.58),
    };
  }
  return chosen;
}

export function travelBetweenPlatforms(enemy, dt, {platforms, players = [], slowed = 1, allow = true}) {
  if (!allow || !enemy.surface || dt <= 0 || slowed <= 0) return false;
  const pace = dt * slowed;
  if (!enemy.hop) {
    if (enemy.airborne) return false;
    enemy.hopTimer = (enemy.hopTimer ?? 3.5) - pace;
    if (enemy.hopTimer > 0) return false;
    const hop = chooseHop(enemy, platforms, players);
    if (!hop) {
      enemy.hopTimer = 1.05;
      return false;
    }
    enemy.hop = hop;
  }

  const hop = enemy.hop;
  hop.elapsed += pace;
  const t = Math.min(1, hop.elapsed / hop.duration);
  const eased = t * t * (3 - 2 * t);
  const x = hop.startX + (hop.x - hop.startX) * eased;
  const y = hop.startY + (hop.y - hop.startY) * t - 4 * hop.height * t * (1 - t);
  enemy.vx = (x - enemy.x) / dt;
  enemy.vy = (y - enemy.y) / dt;
  if (Math.abs(enemy.vx) > 0.1) enemy.face = Math.sign(enemy.vx);
  enemy.x = x;
  enemy.y = y;
  enemy.airborne = t < 1;

  if (!enemy.airborne) {
    enemy.surface = hop.surface;
    enemy.homeX = x;
    enemy.homeY = hop.surface.y;
    enemy.vx = 0;
    enemy.vy = 0;
    enemy.hop = null;
    if (enemy.kind === 'bat' || enemy.kind === 'spring') enemy.phase = 0;
    const variation = (Math.sin(x * 0.037 + enemy.homeY * 0.019 + (enemy.phase ?? 0)) + 1) / 2;
    enemy.hopTimer = 2.8 + variation * 2.7;
  }
  return true;
}
