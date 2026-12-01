function leg(fixture, position) {
  const last = fixture.positions.length - 1;
  const limited = Math.max(0, Math.min(last, position));
  const index = Math.floor(limited);
  return [fixture.positions[index], fixture.positions[Math.min(index + 1, last)], limited - index];
}

const direction = (pivot, point) => Math.atan2(point.z - pivot.z, point.x - pivot.x);
const blend = (from, to, fraction) => from + (to - from) * fraction;

function angleBetween(pivot, from, to, fraction) {
  const start = direction(pivot, from);
  const delta = direction(pivot, to) - start;
  return start + Math.atan2(Math.sin(delta), Math.cos(delta)) * fraction;
}

export function mechanismAngle(fixture, position) {
  if (fixture.motion === 'tower') {
    const last = fixture.angles.length - 1;
    const limited = Math.max(0, Math.min(last, position));
    const index = Math.floor(limited);
    return blend(fixture.angles[index], fixture.angles[Math.min(last, index + 1)], limited - index) * Math.PI / 180;
  }
  if (fixture.motion !== 'orbit') return 0;
  const [from, to, fraction] = leg(fixture, position);
  return angleBetween(fixture.pivot, from, to, fraction);
}

const cleanCoordinate = value => {
  const integer = Math.round(value);
  return Math.abs(value - integer) < 1e-9 ? integer : value;
};

export function towerPoint(fixture, local, position) {
  const {x, z, y} = fixture.pivot;
  const angle = mechanismAngle(fixture, position);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return {
    x: cleanCoordinate(x + local.x * cos - local.z * sin),
    z: cleanCoordinate(z + local.x * sin + local.z * cos),
    y: y + local.y,
  };
}

export function mechanismPoint(fixture, position) {
  const [from, to, fraction] = leg(fixture, position);
  if (!fraction) return from;
  const y = blend(from.y, to.y, fraction);
  if (fixture.motion !== 'orbit') {
    return {x: blend(from.x, to.x, fraction), z: blend(from.z, to.z, fraction), y};
  }
  const pivot = fixture.pivot;
  const angle = angleBetween(pivot, from, to, fraction);
  const radius = blend(Math.hypot(from.x - pivot.x, from.z - pivot.z),
    Math.hypot(to.x - pivot.x, to.z - pivot.z), fraction);
  return {x: pivot.x + Math.cos(angle) * radius, z: pivot.z + Math.sin(angle) * radius, y};
}
