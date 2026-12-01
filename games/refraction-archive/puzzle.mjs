import {extraRooms} from './extra-rooms.mjs';
import {towerPoint} from './mechanical-motion.mjs';

const point = (x, z, y = 0) => Object.freeze({x, z, y});
const key = ({x, z, y = 0}) => x + ',' + z + ',' + y;
const distance = (left, right) => Math.abs(left.x - right.x) + Math.abs(left.z - right.z);

const offsets = {
  north: [0, -1],
  east: [1, 0],
  south: [0, 1],
  west: [-1, 0],
};
const clockwise = Object.keys(offsets);

const reflections = [
  {north: 'east', east: 'north', south: 'west', west: 'south'},
  {north: 'west', east: 'south', south: 'east', west: 'north'},
];

const opposite = {north: 'south', east: 'west', south: 'north', west: 'east'};

function room(rows, bindings, {layers = [], ...config}) {
  const tiles = [];
  for (const layer of [{rows, y: 0}, ...layers]) {
    layer.rows.forEach((row, z) => {
      for (let x = 0; x < row.length; x++) {
        const symbol = row[x];
        if (symbol === '.') continue;
        const location = point(x, z, layer.y);
        if (symbol === '#') tiles.push({...location, kind: 'stone'});
        else if (symbol === '~') tiles.push({...location, kind: 'shadow'});
        else tiles.push({...location, kind: 'light', receiver: bindings[symbol]});
      }
    });
  }
  return {width: rows[0].length, depth: rows.length, tiles,
    sources: [], receivers: [], mirrors: [], occluders: [], pads: [], ...config};
}

const refuge = point(3, 4, 1);
const highLanding = point(6, 6, 3);
const galleryPivot = point(5, 7);
const galleryPositions = [
  Array.from({length: 5}, (_, index) => point(5 + index, 7)),
  Array.from({length: 5}, (_, index) => point(5 + index / 2, 7, 3 * index / 4)),
];

export const levels = [
  room([
    '........',
    '........',
    '#..#....',
    '.##.....',
    '####.##.',
    '###aa###',
    '###..###',
    '..#.....',
  ], {a: 'entry'}, {
    id: 'calibration',
    title: '校准室',
    subtitle: '借一束光接上断开的回廊',
    hint: '走到镜台旁的刻痕，再点镜面。接收器亮起后，沿光桥前往出口。',
    actors: [{id: 'yan', name: '砚青', ...point(1, 5)}],
    sources: [{id: 'lamp', kind: 'beam', direction: 'east', ...point(0, 2)}],
    mirrors: [{id: 'mirror', start: 0, control: point(2, 3), ...point(3, 2)}],
    receivers: [{id: 'entry', ...point(3, 4)}],
    occluders: [],
    pads: [],
    exits: [{actor: 'yan', ...point(6, 5)}],
  }),
  room([
    '.###......',
    '####......',
    '##........',
    '.#~.......',
    '..~.......',
    '..........',
    '..........',
    '..........',
    '..........',
  ], {a: 'aisle'}, {
    id: 'shadow-stacks',
    title: '影栅库',
    subtitle: '穿过影桥，在高低错层间接上光路',
    hint: '从低处拖动遮光板，试试它的三个卡位。走上石阶后，可在中层继续操纵遮光板，并切换观察角度寻找接缝。',
    layers: [
      {y: 1, rows: ['..........', '..........', '..........', '...#......', '...#......']},
      {y: 3, rows: [
        '..........',
        '..........',
        '#..#......',
        '..........',
        '...#......',
        '......#...',
        '......#aa#',
        '......#..#',
        '.........#',
      ]},
    ],
    views: [
      {id: 'oblique', label: '斜望', xX: 1.24, xZ: -0.55, yX: .28, yZ: .64, height: .70},
      {id: 'aligned', label: '对望', xX: 1, xZ: -1, yX: .49, yZ: .49, height: .98},
    ],
    stairs: [{id: 'refuge-rise', from: point(2, 4), to: refuge, direction: 'east'}],
    perspectiveLinks: [{id: 'archive-seam', from: refuge, to: highLanding, direction: 'east'}],
    actors: [{id: 'yan', name: '砚青', ...point(0, 2)}],
    sources: [
      {id: 'wash', kind: 'wash', direction: 'south', ...point(2, 0)},
      {id: 'lamp', kind: 'beam', direction: 'east', ...point(0, 2, 3)},
    ],
    mirrors: [{id: 'mirror', start: 0, control: point(6, 5, 3), ...point(3, 2, 3)}],
    receivers: [{id: 'aisle', ...point(3, 4, 3)}],
    occluders: [{
      id: 'shutter', start: 0, control: point(1, 1), controls: [point(1, 1), refuge],
      ...point(1, 2), positions: [point(1, 2), point(2, 2), point(4, 2)], heights: [0, 3],
    }],
    pads: [],
    exits: [{actor: 'yan', ...point(9, 6, 3)}],
  }),
  room([
    '............',
    '............',
    '............',
    '............',
    '............',
    '#.#.........',
    '###..#......',
    '###aa#......',
    '.##..#......',
    '.....#......',
  ], {a: 'main', b: 'relay', c: 'return'}, {
    id: 'folded-dome',
    title: '对折穹顶',
    subtitle: '折起回廊，登上高台，把光路交给彼此',
    hint: '砚青能操作回廊铰链，白栖能压住羽纹盘。每次交接前，先让同伴走到稳固的石台。',
    layers: [
      {y: 1, rows: ['.....#..#...', '###....###..', '###bbbb###..', '.##....###..']},
      {y: 3, rows: [
        '............',
        '............',
        '............',
        '............',
        '........#.#.',
        '............',
        '.......##...',
        '.......##cc#',
        '.......##..#',
      ]},
    ],
    actors: [
      {id: 'yan', name: '砚青', ...point(0, 7)},
      {id: 'bai', name: '白栖', ...point(0, 2, 1)},
    ],
    sources: [
      {id: 'lamp', kind: 'beam', direction: 'east', ...point(0, 5)},
      {id: 'relay-lamp', kind: 'beam', direction: 'east', pad: 'relay-pad', ...point(5, 0, 1)},
      {id: 'return-lamp', kind: 'beam', direction: 'west', pad: 'return-pad', ...point(10, 4, 3)},
    ],
    mirrors: [{id: 'mirror', start: 0, control: point(1, 6), ...point(2, 5)}],
    receivers: [
      {id: 'main', pad: 'bird-pad', ...point(2, 8)},
      {id: 'relay', ...point(8, 0, 1)},
      {id: 'return', ...point(8, 4, 3)},
    ],
    occluders: [],
    hinges: [{
      id: 'gallery', start: 0, actor: 'yan', control: galleryPivot, pivot: galleryPivot, ...point(5, 8),
      positions: galleryPositions, axis: 'z', angles: [0, 60], riseScale: 2 / Math.sqrt(3),
    }],
    pads: [
      {id: 'bird-pad', actor: 'bai', ...point(1, 2, 1)},
      {id: 'relay-pad', actor: 'yan', ...point(8, 7, 3)},
      {id: 'return-pad', actor: 'bai', ...point(7, 2, 1)},
    ],
    exits: [{actor: 'yan', ...point(11, 7, 3)}, {actor: 'bai', ...point(9, 2, 1)}],
  }),
  ...extraRooms(room, point),
];

function immutable(state) {
  Object.freeze(state.actors);
  Object.freeze(state.mirrors);
  Object.freeze(state.occluders);
  if (state.hinges) Object.freeze(state.hinges);
  if (state.lifts) Object.freeze(state.lifts);
  Object.freeze(state.path);
  return Object.freeze(state);
}

export function createPuzzle(levelIndex = 0) {
  const level = levels[levelIndex];
  if (!Number.isInteger(levelIndex) || !level) throw new RangeError('Unknown puzzle room');
  return immutable({
    levelIndex,
    actors: Object.fromEntries(level.actors.map(actor => [actor.id, point(actor.x, actor.z, actor.y)])),
    selected: level.actors[0].id,
    mirrors: Object.fromEntries(level.mirrors.map(mirror => [mirror.id, mirror.start])),
    occluders: Object.fromEntries(level.occluders.map(screen => [screen.id, screen.start])),
    ...(level.hinges ? {hinges: Object.fromEntries(level.hinges.map(hinge => [hinge.id, hinge.start]))} : {}),
    ...(level.lifts ? {lifts: Object.fromEntries(level.lifts.map(lift => [lift.id, lift.start ?? 0]))} : {}),
    ...(level.views ? {viewpoint: 0} : {}),
    path: [],
  });
}

export function isComplete(state) {
  return levels[state.levelIndex].exits.every(exit => key(exit) === key(state.actors[exit.actor]));
}

function pressedBy(pad, actors) {
  return Object.entries(actors).some(([actor, location]) =>
    (!pad.actor || actor === pad.actor) && key(pad) === key(location));
}

function covers(screen, location) {
  const [bottom, top] = screen.heights ?? [screen.y, screen.y];
  return screen.x === location.x && screen.z === location.z && location.y >= bottom && location.y <= top;
}

function projectDetent({x, z, y}, view) {
  return [x * view.xX + z * view.xZ, x * view.yX + z * view.yZ - y * view.height];
}

function edgesMeet({from, to, direction}, view) {
  const [dx, dz] = offsets[direction];
  const leftEdge = point(from.x + dx / 2, from.z + dz / 2, from.y);
  const rightEdge = point(to.x - dx / 2, to.z - dz / 2, to.y);
  const [ax, ay] = projectDetent(leftEdge, view);
  const [bx, by] = projectDetent(rightEdge, view);
  return Math.abs(ax - bx) < 1e-8 && Math.abs(ay - by) < 1e-8;
}

function trace(level, sources, mirrors, screens) {
  const rays = [];
  const shadows = new Map();
  const lit = new Set();
  const mirrorAt = new Map(mirrors.map(mirror => [key(mirror), mirror.snap]));
  const receiversAt = new Map(level.receivers.map(receiver => [key(receiver), receiver.id]));
  const inside = ({x, z}) => x >= 0 && x < level.width && z >= 0 && z < level.depth;

  for (const source of sources) {
    if (!source.active) continue;
    const visited = new Set();
    let from = point(source.x, source.z, source.y);
    let direction = source.direction;
    while (!visited.has(key(from) + direction)) {
      visited.add(key(from) + direction);
      const [dx, dz] = offsets[direction];
      const to = point(from.x + dx, from.z + dz, from.y);
      if (!inside(to)) break;
      const cell = key(to);
      rays.push({kind: source.kind, source: source.id, from, to});
      if (screens.some(screen => covers(screen, to))) {
        if (source.kind === 'wash') {
          for (let shade = point(to.x + dx, to.z + dz, to.y); inside(shade);
            shade = point(shade.x + dx, shade.z + dz, shade.y)) {
            shadows.set(key(shade), shade);
          }
        }
        break;
      }
      if (source.kind === 'beam') {
        if (receiversAt.has(cell)) {
          lit.add(receiversAt.get(cell));
          break;
        }
        const snap = mirrorAt.get(cell);
        if (snap !== undefined) direction = reflections[snap][direction];
      }
      from = to;
    }
  }
  return {rays, shadows, lit};
}

const singleLiftTile = [point(0, 0)];
function liftAt(lift, snap) {
  const anchor = lift.positions[snap];
  const footprint = lift.footprint ?? singleLiftTile;
  const isTower = lift.motion === 'tower';
  const worldPoint = offset => {
    if (!isTower) return point(anchor.x + offset.x, anchor.z + offset.z, anchor.y + (offset.y ?? 0));
    const {x, z, y} = towerPoint(lift, offset, snap);
    return point(x, z, y);
  };
  const view = {...lift, ...anchor, snap, tiles: footprint.map(worldPoint), footprint,
    control: lift.controls?.[0] ?? anchor};
  if (!isTower) return view;

  const turns = (lift.angles[snap] / 90 % clockwise.length + clockwise.length) % clockwise.length;
  const internalStairs = lift.stairs ?? [];
  const stairs = internalStairs.map(stair => ({...stair, tower: lift.id,
    from: worldPoint(stair.from), to: worldPoint(stair.to),
    direction: clockwise[(clockwise.indexOf(stair.direction) + turns) % clockwise.length]}));
  return {...view, internalStairs, stairs};
}

function geometry(level, state, pressed) {
  const padOpen = id => !id || pressed.has(id);
  const mirrors = level.mirrors.map(mirror => {
    const snap = state.mirrors[mirror.id];
    return {...mirror, snap, orientation: snap ? '\\' : '/'};
  });
  const occluders = level.occluders.map(screen => {
    const snap = state.occluders[screen.id];
    return {...screen, ...screen.positions[snap], snap};
  });
  const hinges = (level.hinges ?? []).map(hinge => ({...hinge, snap: state.hinges[hinge.id]}));
  const folds = hinges.map(hinge => ({...hinge, panels: hinge.positions[hinge.snap], angle: hinge.angles[hinge.snap]}));
  const lifts = (level.lifts ?? []).map(lift => liftAt(lift, state.lifts[lift.id]));
  const sources = level.sources.map(source => ({...source, active: padOpen(source.pad)}));
  const {rays, shadows, lit} = trace(level, sources, mirrors, occluders);
  const receivers = level.receivers.map(receiver => ({
    ...receiver, lit: lit.has(receiver.id), active: lit.has(receiver.id) && padOpen(receiver.pad),
  }));
  const activeReceivers = receivers.filter(receiver => receiver.active).map(receiver => receiver.id);
  const terrainByPoint = new Map(level.tiles.map(tile => [key(tile), {...tile,
    active: tile.kind === 'stone' || (tile.kind === 'light' && activeReceivers.includes(tile.receiver))
      || (tile.kind === 'shadow' && shadows.has(key(tile))),
  }]));
  for (const fold of folds) for (const panel of fold.panels) {
    if (!terrainByPoint.has(key(panel))) terrainByPoint.set(key(panel), {...panel, kind: 'gallery', active: true});
  }
  for (const lift of lifts) for (const tile of lift.tiles) {
    if (!terrainByPoint.has(key(tile))) terrainByPoint.set(key(tile), {...tile, kind: 'lift', active: true});
  }
  const terrain = [...terrainByPoint.values()];
  const blocked = new Set([...mirrors, ...sources, ...receivers, ...hinges].map(key));
  const walkable = new Set(terrain.filter(tile => tile.active && !blocked.has(key(tile))
    && !occluders.some(screen => covers(screen, tile))).map(key));
  const hasSupport = link => walkable.has(key(link.from)) && walkable.has(key(link.to));
  const stairs = [...(level.stairs ?? []), ...lifts.flatMap(lift => lift.stairs ?? [])]
    .map(link => ({...link, active: hasSupport(link)}));
  const foldLinks = folds.flatMap(fold => fold.panels.slice(1).map((to, index) => {
    const link = {from: fold.panels[index], to, direction: fold.direction ?? 'east'};
    return {...link, active: hasSupport(link)};
  }));
  const view = level.views?.[state.viewpoint];
  const perspectiveLinks = (level.perspectiveLinks ?? []).map(link => ({
    ...link, active: hasSupport(link) && Boolean(view) && (!link.detents || link.detents.includes(state.viewpoint))
      && edgesMeet(link, view),
  }));
  return {terrain, rays, shadows: [...shadows.values()], fixtures: {mirrors, occluders, sources, receivers, hinges, lifts},
    activeReceivers, walkable, stairs, perspectiveLinks, folds, foldLinks, lifts};
}

function snapshotFor(level, state) {
  const layouts = new Map();
  return actors => {
    const pressed = level.pads.filter(pad => pressedBy(pad, actors)).map(pad => pad.id);
    const signature = pressed.join(',');
    if (!layouts.has(signature)) layouts.set(signature, geometry(level, state, new Set(pressed)));
    return layouts.get(signature);
  };
}

function supported(actors, layout) {
  const occupied = Object.values(actors).map(key);
  return new Set(occupied).size === occupied.length && occupied.every(location => layout.walkable.has(location));
}

function neighbors(from, layout) {
  const options = Object.entries(offsets).map(([direction, [dx, dz]]) => ({
    direction, next: point(from.x + dx, from.z + dz, from.y),
  }));
  const origin = key(from);
  for (const link of [...layout.stairs, ...layout.perspectiveLinks, ...layout.foldLinks]) {
    if (!link.active) continue;
    if (origin === key(link.from)) options.push({direction: link.direction, next: link.to});
    if (origin === key(link.to)) options.push({direction: opposite[link.direction], next: link.from});
  }
  return options;
}

function findRoutes(state, snapshot) {
  const start = state.actors[state.selected];
  const otherPositions = Object.entries(state.actors)
    .filter(([actor]) => actor !== state.selected).map(([, location]) => key(location));
  const routes = new Map([[key(start), {location: start, previous: null}]]);
  const queue = [start];
  for (let index = 0; index < queue.length; index++) {
    const from = queue[index];
    const actorsHere = {...state.actors, [state.selected]: from};
    const layoutHere = snapshot(actorsHere);
    for (const {direction, next} of neighbors(from, layoutHere)) {
      const destination = key(next);
      if (routes.has(destination) || otherPositions.includes(destination)
          || !layoutHere.walkable.has(destination)) continue;
      const actorsThere = {...actorsHere, [state.selected]: next};
      // A temporarily active route must support both actors after every individual step.
      if (!supported(actorsThere, snapshot(actorsThere))) continue;
      routes.set(destination, {location: next, previous: key(from), direction});
      queue.push(next);
    }
  }
  return routes;
}

const derivedStates = new WeakMap();
function usableControl(location, fixture, actor) {
  if (fixture.actor && fixture.actor !== actor) return undefined;
  return (fixture.controls ?? [fixture.control]).find(control =>
    control.y === location.y && distance(location, control) <= 1);
}

function canOperateLift(location, lift, actor) {
  if (lift.motion === 'gear') return Boolean(usableControl(location, lift, actor));
  return lift.tiles.some(tile => key(tile) === key(location));
}

function derived(state) {
  const cached = derivedStates.get(state);
  if (cached) return cached;
  const level = levels[state.levelIndex];
  const snapshot = snapshotFor(level, state);
  const {walkable, ...layout} = snapshot(state.actors);
  const routes = findRoutes(state, snapshot);
  const pads = level.pads.map(pad => ({...pad, pressed: pressedBy(pad, state.actors)}));
  const selectedLocation = state.actors[state.selected];
  const fixtureRange = fixture => {
    const control = usableControl(selectedLocation, fixture, state.selected);
    return {...fixture, control: control ?? fixture.control, canUse: Boolean(control)};
  };
  const lifts = layout.lifts.map(lift => ({...lift, canUse: canOperateLift(selectedLocation, lift, state.selected)}));
  const view = {
    ...layout,
    level,
    lifts,
    fixtures: {
      ...layout.fixtures,
      mirrors: layout.fixtures.mirrors.map(fixtureRange),
      occluders: layout.fixtures.occluders.map(fixtureRange),
      hinges: layout.fixtures.hinges.map(fixtureRange),
      lifts: lifts.map(lift => {
        if (lift.motion !== 'gear') return lift;
        const controls = lift.controls.map(control => ({...control,
          canUse: Boolean(usableControl(selectedLocation, {control, actor: lift.actor}, state.selected))}));
        return {...lift, ...lift.control, controls};
      }),
      pads,
    },
    exits: level.exits,
    viewpoint: state.viewpoint === undefined ? 0 : state.viewpoint,
    reachable: [...routes.values()].map(route => route.location),
    pressedPads: pads.filter(pad => pad.pressed).map(pad => pad.id),
    complete: isComplete(state),
  };
  const entry = {routes, view};
  derivedStates.set(state, entry);
  return entry;
}

export function describe(state) {
  return derived(state).view;
}

function pathTo(routes, destination) {
  const path = [];
  for (let current = destination; current !== null; current = routes.get(current).previous) {
    path.push(routes.get(current).location);
  }
  return path.reverse();
}

export function perform(state, action) {
  if (!action || isComplete(state)) return state;
  if (action.type === 'select') {
    if (!Object.hasOwn(state.actors, action.actor) || state.selected === action.actor) return state;
    return immutable({...state, selected: action.actor, path: []});
  }
  const level = levels[state.levelIndex];
  if (action.type === 'viewpoint' && level.views) {
    let {position} = action;
    if (position === undefined) position = state.viewpoint === null ? 0 : (state.viewpoint + 1) % level.views.length;
    if (position === state.viewpoint || (position !== null && (!Number.isInteger(position) || !level.views[position]))) {
      return state;
    }
    return immutable({...state, viewpoint: position, path: []});
  }

  const current = state.actors[state.selected];
  if (action.type === 'move' || action.type === 'step') {
    const {routes} = derived(state);
    let reach;
    if (action.type === 'step') {
      const direction = Object.entries(offsets).find(([, [dx, dz]]) => dx === action.dx && dz === action.dz)?.[0];
      if (!direction) return state;
      reach = [...routes.values()].find(route => route.previous === key(current) && route.direction === direction);
    } else {
      const {x, z, y} = action;
      if (!Number.isFinite(x) || !Number.isFinite(z) || (y !== undefined && !Number.isFinite(y))) return state;
      reach = routes.get(key({x, z, y: y ?? current.y}));
      if (!reach && y === undefined) {
        const candidates = [...routes.values()].filter(route => route.location.x === x && route.location.z === z);
        if (candidates.length === 1) [reach] = candidates;
      }
    }
    if (!reach || reach.previous === null) return state;
    return immutable({
      ...state, actors: {...state.actors, [state.selected]: reach.location}, path: pathTo(routes, key(reach.location)),
    });
  }

  if (action.type === 'lift') {
    const lift = level.lifts?.find(item => item.id === action.id);
    if (!lift) return state;
    const prior = liftAt(lift, state.lifts[lift.id]);
    if (!canOperateLift(current, prior, state.selected)) return state;
    const position = action.position ?? (prior.snap + 1) % lift.positions.length;
    if (!Number.isInteger(position) || !lift.positions[position] || position === prior.snap) return state;
    const destination = liftAt(lift, position);
    const actors = Object.fromEntries(Object.entries(state.actors).map(([id, loc]) => {
      const slot = prior.tiles.findIndex(tile => key(tile) === key(loc));
      return [id, slot < 0 ? loc : destination.tiles[slot]];
    }));
    const next = {...state, actors, lifts: {...state.lifts, [lift.id]: position},
      path: key(actors[state.selected]) === key(current) ? [] : [current, actors[state.selected]]};
    return supported(actors, snapshotFor(level, next)(actors)) ? immutable(next) : state;
  }

  if (action.type === 'mirror' || action.type === 'occluder' || action.type === 'hinge') {
    const group = {mirror: 'mirrors', occluder: 'occluders', hinge: 'hinges'}[action.type];
    const fixture = level[group]?.find(item => item.id === action.id);
    if (!fixture || !usableControl(current, fixture, state.selected)) return state;
    const snapCount = fixture.positions?.length ?? 2;
    const position = action.position ?? (state[group][fixture.id] + 1) % snapCount;
    if (!Number.isInteger(position) || position < 0 || position >= snapCount
      || position === state[group][fixture.id]) return state;
    const next = {...state, [group]: {...state[group], [fixture.id]: position}, path: []};
    return supported(next.actors, snapshotFor(level, next)(next.actors)) ? immutable(next) : state;
  }
  return state;
}
