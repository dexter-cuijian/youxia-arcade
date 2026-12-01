export const bossProfiles = {
  root: {name: '冻枝巨灵', w: 146, h: 89, hp: 5, speed: 39, points: 900},
  ore: {name: '铜铃巨像', w: 118, h: 136, hp: 6, speed: 34, points: 1250},
  beacon: {name: '星盐灯妖', w: 105, h: 119, hp: 7, speed: 56, points: 1600},
  aurora: {name: '寒幕飞鳐', w: 176, h: 81, hp: 8, speed: 47, points: 2000,
    contactWidth: 132, contactHeight: 65},
  crown: {name: '冰冠守卫', w: 146, h: 120, hp: 10, speed: 51, points: 2600,
    contactWidth: 104, contactHeight: 77},
};

const attacks = {
  root: {warning: 0.7, duration: 0.53, recovery: 0.64, interval: 2.35, speed: 326, boost: 1.12},
  ore: {warning: 0.82, duration: 0.88, recovery: 0.73, interval: 2.15, speed: 226, boost: 1.15},
  beacon: {warning: 0.69, duration: 0.4, recovery: 0.58, interval: 1.98, speed: 465, boost: 1.12},
  aurora: {warning: 0.90, enragedWarning: 0.82, duration: 0.93, recovery: 1.18, enragedRecovery: 1.04,
    interval: 2.03, speed: 430, boost: 1.14},
  crown: {warning: 0.86, enragedWarning: 0.77, duration: 0.61, recovery: 1.34, enragedRecovery: 1.22,
    interval: 2.05, speed: 365, boost: 1.16},
};

const crownRepeat = {warning: 0.56, duration: 0.47, speed: 458};

export function moveBoss(enemy, dt, {players, left, right, floor, play}) {
  const target = players.reduce((nearest, player) => {
    if (!player.lives) return nearest;
    return !nearest || Math.abs(player.x - enemy.x) < Math.abs(nearest.x - enemy.x) ? player : nearest;
  }, null);
  enemy.vx = 0;
  if (!target) return;

  const variant = enemy.variant ?? 'crown';
  const attack = attacks[variant];
  const enraged = enemy.hp <= enemy.maxHp / 2;
  const followsUp = variant === 'crown' && enraged;
  const strike = enemy.bossFollowUp ? crownRepeat : attack;
  const towardTarget = Math.sign(target.x - enemy.x) || enemy.face;
  enemy.y = floor;

  if (enemy.windup > 0) {
    enemy.bossMove = 'windup';
    if (variant === 'beacon' && enemy.windup > 0.34) enemy.vx = -enemy.face * 205;
    enemy.windup = Math.max(0, enemy.windup - dt);
    if (enemy.windup === 0) {
      enemy.charge = strike.duration;
      enemy.bossMove = 'attack';
      play('boss');
    }
  } else if (enemy.charge > 0) {
    enemy.bossMove = 'attack';
    enemy.charge = Math.max(0, enemy.charge - dt);
    const progress = 1 - enemy.charge / strike.duration;
    let speed = strike.speed * (enraged && !enemy.bossFollowUp ? attack.boost : 1);

    if (variant === 'ore') {
      // Hang over the arena, then accelerate downward into the stomp.
      const lift = progress < 0.62 ? Math.sin(progress / 0.62 * Math.PI / 2)
        : 1 - ((progress - 0.62) / 0.38) ** 2;
      enemy.y -= 113 * lift;
      speed *= 1 - progress * 0.46;
    } else if (variant === 'aurora') {
      // Build speed on the descent and finish the dive at floor height.
      const arc = Math.min(1, progress / 0.81);
      enemy.y -= 104 * Math.sin(arc * Math.PI);
      speed *= 0.28 + 0.72 * progress;
    }

    enemy.vx = enemy.face * speed;
    if (enemy.charge === 0) {
      if (followsUp && !enemy.bossFollowUp) {
        enemy.bossFollowUp = true;
        enemy.face = towardTarget;
        enemy.windup = crownRepeat.warning;
        enemy.bossMove = 'windup';
      } else {
        enemy.bossFollowUp = false;
        enemy.bossRecovery = enraged ? (attack.enragedRecovery ?? attack.recovery * 0.69) : attack.recovery;
        enemy.chargeIn = attack.interval * (enraged ? 0.78 : 1);
        enemy.bossMove = 'recover';
      }
    }
  } else if (enemy.bossRecovery > 0) {
    enemy.bossMove = 'recover';
    enemy.bossRecovery = Math.max(0, enemy.bossRecovery - dt);
  } else {
    enemy.bossMove = 'idle';
    enemy.face = towardTarget;
    enemy.chargeIn = Math.max(0, enemy.chargeIn - dt);
    if (enemy.chargeIn === 0) {
      enemy.windup = enraged ? (attack.enragedWarning ?? attack.warning * 0.86) : attack.warning;
      enemy.bossMove = 'windup';
    } else if (Math.abs(target.x - enemy.x) > 5) {
      enemy.vx = enemy.face * enemy.speed * (1 - enemy.chill * 0.07);
    }
  }

  enemy.airborne = enemy.y < floor - 1;
  enemy.x = Math.max(left + enemy.w / 2, Math.min(right - enemy.w / 2, enemy.x + enemy.vx * dt));
}
