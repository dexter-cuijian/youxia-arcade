import { mountPageChrome } from '../../arcade-page.mjs';
import { createPuzzle, describe, isComplete, levels, perform } from './puzzle.mjs';
import { drawScene, hitScene, projectScene } from './scene.mjs';
import { mechanismPoint, towerPoint } from './mechanical-motion.mjs';

const byId = id => document.getElementById(id);
const canvas = byId('scene');
const viewpoints = byId('viewpoints');
const viewButtons = [...viewpoints.querySelectorAll('button')];
const orbitButtons = ['orbit-left', 'orbit-right', 'orbit-reset'].map(byId);
const floorReading = byId('floor-reading');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const progressKey = 'refraction-archive:progress:v1';
const actorNames = {yan: '砚青', bai: '白栖'};
const achievements = [
  {id: 'light-bridge', title: '光成桥'},
  {id: 'shadow-route', title: '藏进影子'},
  {id: 'double-archive', title: '双人值守'},
  {id: 'arising', title: '层层递送'},
  {id: 'two-angles', title: '换个角度'},
  {id: 'light-return', title: '光归档案'},
  {id: 'rotating-apex', title: '绕塔登顶'},
  {id: 'geared-galleries', title: '一齿一层'},
];
for (const [index, achievement] of achievements.entries()) {
  achievement.description = '通过' + levels[index].title + '。';
}
const fixtureGroups = [
  ['mirror', 'mirrors', '转动观测镜', 'KeyR', 'R 转镜'],
  ['occluder', 'occluders', '移动影栅', 'KeyE', 'E 调影栅'],
  ['hinge', 'hinges', '翻折回廊', 'KeyH', 'H 折叠'],
  ['lift', 'lifts', '开动升降台', 'KeyL', 'L 升降'],
];
const previewKeys = {mirror: 'mirrorPreview', occluder: 'shutterPreview', hinge: 'foldPreview', lift: 'liftPreview'};
const isRotary = item => item?.motion === 'orbit' || item?.motion === 'tower';
let paused = false;
let animation = null;
let transform = null;
let drag = null;
let press = null;
let skipClick = false;
let freeYaw = null;
let cameraAnchor = 0;
let state;
let view;
let history = [];
let message = '';
let frame = 0;
const storage = (() => {
  try { return window.localStorage; } catch { return null; }
})();

function readProgress() {
  try {
    const saved = JSON.parse(storage?.getItem(progressKey));
    if (!saved) return {};
    return saved;
  } catch { return {}; }
}

const progress = readProgress();
const solved = new Set((Array.isArray(progress.solved) ? progress.solved : [])
  .filter(index => Number.isInteger(index) && index >= 0 && index < levels.length));
const chrome = mountPageChrome({
  game: {
    id: 'refraction-archive',
    title: '折光档案馆',
    subtitle: 'Refraction Archive',
    genre: 'puzzle',
    icon: '◈',
    story: '档案馆封闭的那天，最后一束晨光被锁进了石墙。值夜抄录员砚青和纸鸟白栖沿着反光与影子深入楼层，抬起尘封的回廊，试着把断开的馆室重新接通。',
    facts: [['关卡规模', levels.length + ' 间原创谜题室'], ['游玩方式', '单人操作，可切换两名角色'], ['主要机关', '折光、错位栈道、折叠回廊、回转与齿轮升降']],
  },
  onPause: () => {
    if (drag) cancelDrag(true);
    else if (press?.orbiting) finishOrbit(true);
    else setPaused(!paused);
  },
  achievements,
  storage,
  homeHref: '../../platform.html',
  fullscreenTarget: byId('cabinet'),
});

function save() {
  try { storage?.setItem(progressKey, JSON.stringify({current: state.levelIndex, solved: [...solved]})); } catch {}
}

function text(id, value) {
  const node = byId(id);
  if (node.textContent !== value) node.textContent = value;
}

function button(label, callback) {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = 'action';
  node.textContent = label;
  node.addEventListener('click', callback);
  return node;
}

function fixturesOf(level) {
  return fixtureGroups.flatMap(([type, group, label]) => {
    const fixtures = level[group] ?? [];
    return fixtures.map((item, index) => ({
      type, id: item.id, title: item.label ?? (fixtures.length > 1
        ? label + ' · ' + (item.name ?? index + 1) : label),
    }));
  });
}

const roomButtons = levels.map((level, index) => {
  const node = button('', () => openRoom(index, true));
  const number = document.createElement('small');
  const title = document.createElement('span');
  const done = document.createElement('span');
  number.textContent = String(index + 1).padStart(2, '0');
  title.textContent = level.title;
  done.className = 'room-done';
  done.textContent = '✓';
  done.setAttribute('aria-hidden', 'true');
  node.append(number, title, done);
  byId('rooms').append(node);
  return {node, done};
});
let actorButtons = [];
let fixtureButtons = [];
let floorChips = [];

function nextRoomIndex() {
  const next = (state.levelIndex + 1) % levels.length;
  for (let offset = 0; offset < levels.length; offset++) {
    const candidate = (next + offset) % levels.length;
    if (!solved.has(candidate)) return candidate;
  }
  return next;
}

function renderPanel() {
  const busy = Boolean(animation || transform || drag || press?.orbiting);
  const complete = !busy && isComplete(state);
  const locked = paused || busy || complete;
  byId('pause-layer').hidden = !paused;
  byId('complete-layer').hidden = !complete || paused;
  byId('undo').disabled = paused || busy || !history.length;
  byId('reset').disabled = paused || busy;
  const allRooms = solved.size === levels.length;
  const nextRoom = nextRoomIndex();
  text('complete-title', allRooms ? '所有档案室已接通' : '本关已归档');
  text('advance', allRooms && nextRoom === 0 ? '回到第一关' : '前往' + levels[nextRoom].title);
  text('status', message || actorNames[state.selected] + '正在行动。');
  for (const [index, {node, done}] of roomButtons.entries()) {
    if (state.levelIndex === index) node.setAttribute('aria-current', 'step');
    else node.removeAttribute('aria-current');
    done.hidden = !solved.has(index);
    node.setAttribute('aria-label', levels[index].title + (done.hidden ? '' : '，已完成'));
    node.disabled = paused;
  }
  for (const {node, actor} of actorButtons) {
    node.disabled = locked;
    node.setAttribute('aria-pressed', String(actor === state.selected));
  }
  for (const node of fixtureButtons) node.disabled = locked;
  for (const node of viewButtons) {
    node.disabled = locked;
    node.setAttribute('aria-pressed', String(Number(node.dataset.angle) === state.viewpoint));
  }
  for (const node of orbitButtons) node.disabled = locked;
  chrome.update({paused, solved: complete});
}

function roomControls() {
  const level = levels[state.levelIndex];
  text('room-title', level.title);
  text('room-step', '0' + (state.levelIndex + 1) + ' / 0' + levels.length);
  text('goal', level.subtitle);
  text('hint-text', level.hint);
  const hasViews = Boolean(level.views?.length);
  const hasGears = level.lifts?.some(item => item.motion === 'gear');
  const hasTower = level.lifts?.some(item => item.motion === 'tower');
  viewpoints.hidden = !hasViews;
  if (hasViews) {
    ['侧视', '正视'].forEach((label, index) => {
      viewButtons[index].textContent = state.levelIndex === 1 ? label : level.views[index].label;
    });
  }
  canvas.parentElement.classList.toggle('gesture-scene',
    Boolean(level.mirrors?.length || level.occluders?.length || hasGears || hasTower));
  const pointerHint = hasTower ? '登塔后，按住塔身的平台或铜轮左右拖动。'
    : hasGears ? '靠近齿轮后，点击或左右拖动。'
    : level.occluders?.length ? '靠近影栅后沿轨道拖动。'
    : level.mirrors?.length ? '靠近镜面后按住拖动，或直接点击。' : '点亮边框的机关。';
  const keys = fixtureGroups
    .filter(([, group]) => level[group]?.some(item => item.motion !== 'gear' && !isRotary(item)))
    .map(([, , , , key]) => key);
  if (level.lifts?.some(isRotary)) keys.push('T 回转');
  if (hasGears) keys.push('G 转齿轮');
  if (hasViews) keys.push('V 换视角');
  if (state.actors.bai) keys.push('C 切换角色');
  text('controls', '点地移动，拖动地面或空白处旋转视角。' + pointerHint + '方向键行走，'
    + [...keys, '[ / ] 旋转视角', '0 复位', 'Z 撤销'].join('，') + '。');
  const heights = [...new Set(level.tiles.map(tile => tile.y))].sort((a, b) => a - b);
  floorReading.hidden = heights.length < 2;
  floorChips = floorReading.hidden ? [] : heights.map((height, index) => ({
    height, label: (index + 1) + 'F', node: document.createElement('span'),
  }));
  floorReading.replaceChildren(...floorChips.map(item => item.node));
  byId('hint').open = false;
  actorButtons = Object.keys(state.actors).map(actor =>
    ({actor, node: button(actorNames[actor], () => interact({type: 'select', actor}, true))}));
  byId('actors').hidden = actorButtons.length < 2;
  byId('actors').replaceChildren(...actorButtons.map(item => item.node));
  fixtureButtons = fixturesOf(level).map(fixture => button(fixture.title, () => interact(fixture, true)));
  byId('fixtures').replaceChildren(...fixtureButtons);
}

function requestDraw() {
  if (!frame) frame = requestAnimationFrame(renderScene);
}

function advanceMotion(motion, now) {
  if (!paused && motion.last) motion.elapsed += Math.min(50, now - motion.last);
  motion.last = now;
}

const ease = t => t * t * (3 - 2 * t);
const sameCell = (first, second) => first.x === second.x && first.z === second.z && first.y === second.y;
const wrapAngle = angle => ((angle % 360) + 360) % 360;
const closestAngle = (target, origin) => origin + wrapAngle(target - origin + 180) - 180;
const nominalYaw = (index = cameraAnchor) => {
  const detent = view.level.views?.[index];
  return detent ? Math.atan2(detent.yX, detent.yZ) * 180 / Math.PI : 45;
};

function showFloors(actors) {
  for (const {height, label, node} of floorChips) {
    const names = Object.entries(actors)
      .filter(([, actor]) => Math.abs(actor.y - height) < .015)
      .map(([id]) => actorNames[id]);
    const value = [label, ...names].join(' · ');
    if (node.textContent !== value) node.textContent = value;
    node.classList.toggle('occupied', names.length > 0);
  }
}

function carryActors(actors, fixture, position) {
  if (fixture.motion === 'tower') {
    return Object.fromEntries(Object.entries(actors).map(([id, actor]) => {
      const seat = fixture.tiles.findIndex(tile => sameCell(tile, actor));
      return [id, seat < 0 ? actor : towerPoint(fixture, fixture.footprint[seat], position)];
    }));
  }
  const from = fixture.positions[fixture.snap];
  const current = mechanismPoint(fixture, position);
  return Object.fromEntries(Object.entries(actors).map(([id, actor]) => {
    if (!fixture.tiles.some(tile => sameCell(tile, actor))) return [id, actor];
    return [id, {x: actor.x + current.x - from.x, z: actor.z + current.z - from.z, y: actor.y + current.y - from.y}];
  }));
}

function renderScene(now) {
  frame = 0;
  let visualState = state;
  let visualView = drag?.preview ?? view;
  let actors = drag?.type === 'lift' && drag.moved
    ? carryActors(state.actors, drag.fixture, drag.position) : state.actors;
  let viewAngle = state.viewpoint ?? cameraAnchor;
  let cameraYaw = freeYaw ?? undefined;
  let cameraBlend = freeYaw === null ? 0 : 1;
  const previews = drag?.moved ? {[previewKeys[drag.type]]: {id: drag.id, position: drag.position}} : {};
  if (animation) {
    advanceMotion(animation, now);
    const progress = animation.elapsed / animation.stepTime;
    const index = Math.floor(progress);
    const from = animation.points[index];
    const to = animation.points[index + 1];
    if (!to) {
      animation = null;
      settle();
    } else {
      visualState = animation.previous;
      visualView = animation.before;
      const t = progress - index;
      const amount = ease(t);
      actors = {...state.actors, [state.selected]: {
        x: from.x + (to.x - from.x) * amount,
        z: from.z + (to.z - from.z) * amount,
        y: (from.y ?? 0) + ((to.y ?? 0) - (from.y ?? 0)) * amount + Math.sin(t * Math.PI) * .07,
      }};
    }
  }
  if (transform) {
    advanceMotion(transform, now);
    const ratio = Math.min(1, transform.elapsed / transform.duration);
    const amount = ease(ratio);
    const position = transform.from + (transform.to - transform.from) * amount;
    if (ratio === 1) {
      message = transform.completedMessage ?? message;
      transform = null;
      settle();
    } else if (transform.type === 'viewpoint') {
      viewAngle = position;
    } else if (transform.type === 'orbit') {
      cameraYaw = position;
      cameraBlend = transform.startedFree ? 1 : amount;
    } else if (transform.type === 'camera-reset') {
      cameraYaw = transform.cameraFrom + (transform.cameraTo - transform.cameraFrom) * amount;
      cameraBlend = 1 - amount;
      visualView = transform.before;
    } else {
      previews[previewKeys[transform.type]] = {id: transform.id, position};
      if (transform.type === 'lift') {
        actors = carryActors(transform.previousActors, transform.fixture, position);
      }
      if (transform.before && ratio < .53) visualView = transform.before;
    }
  }
  text('orbit-angle', wrapAngle(Math.round(cameraYaw ?? nominalYaw(Math.round(viewAngle)))) + '°');
  showFloors(actors);
  drawScene(canvas, {state: visualState, view: visualView, actors, viewAngle, cameraYaw, cameraBlend, ...previews}, now / 1000);
  if ((animation || transform) && !paused) requestDraw();
}

function settle() {
  if (isComplete(state)) {
    message = '归档完成。';
    if (!solved.has(state.levelIndex)) {
      solved.add(state.levelIndex);
      chrome.unlockAchievement(achievements[state.levelIndex].id);
      save();
    }
    chrome.play('solved');
  }
  renderPanel();
}

function openRoom(index, focus = false) {
  cancelDrag();
  finishOrbit(true);
  state = createPuzzle(index);
  view = describe(state);
  cameraAnchor = state.viewpoint ?? 0;
  freeYaw = null;
  animation = null;
  transform = null;
  history = [];
  message = '';
  roomControls();
  renderPanel();
  requestDraw();
  save();
  if (focus) canvas.focus({preventScroll: true});
}

function startTransform(type, from, to, duration, id, options) {
  if (!reduceMotion.matches && Math.abs(from - to) > .001) {
    transform = {type, from, to, duration, id, elapsed: 0, last: 0, ...options};
  }
}

function applyFreeYaw(yaw) {
  if (freeYaw === null) {
    cameraAnchor = state.viewpoint ?? cameraAnchor;
    const free = perform(state, {type: 'viewpoint', position: null});
    if (free !== state) {
      state = free;
      view = describe(state);
    }
  }
  freeYaw = yaw;
}

function turnCamera(delta) {
  if (paused || animation || transform || drag || press?.orbiting || isComplete(state)) return;
  const startedFree = freeYaw !== null;
  const from = freeYaw ?? nominalYaw();
  applyFreeYaw(from + delta);
  startTransform('orbit', from, freeYaw, 280, undefined, {startedFree});
  message = '自由视角。';
  canvas.focus({preventScroll: true});
  renderPanel();
  requestDraw();
}

function resetCamera() {
  if (paused || animation || transform || drag || press?.orbiting || isComplete(state)) return;
  if (view.level.views) { interact({type: 'viewpoint', position: 0}, true); return; }
  if (freeYaw === null) return;
  const from = freeYaw;
  freeYaw = null;
  startTransform('camera-reset', 0, 1, 350, undefined,
    {cameraFrom: from, cameraTo: closestAngle(nominalYaw(), from), before: view});
  message = '已复位视角。';
  canvas.focus({preventScroll: true});
  renderPanel();
  requestDraw();
}

function interact(action, focus = false, releasedAt) {
  if (paused || animation || transform || drag || press?.orbiting || isComplete(state)) return;
  if (focus) canvas.focus({preventScroll: true});
  const previous = state;
  const group = fixtureGroups.find(([type]) => type === action.type)?.[1];
  const fixture = view.fixtures[group]?.find(item => item.id === action.id);
  const orbit = isRotary(fixture);
  const tower = fixture?.motion === 'tower';
  const gear = fixture?.motion === 'gear';
  const atGear = action.grip !== 'gear' || fixture?.controls.some(control => control.canUse && sameCell(control, action));
  const next = atGear ? perform(previous, action) : previous;
  if (next === previous) {
    if (action.type === 'viewpoint' && action.position === state.viewpoint) return;
    if (action.type !== 'select') {
      message = tower ? '先走上塔身的平台，再拖动或转动铜轮。'
        : gear ? '请先走到这枚齿轮旁。'
        : action.type === 'lift' ? (orbit ? '请先走到回转栈台上。' : '请先走到升降台上。')
        : group ? '请先走到机关旁。有人在受影响的桥上时，需要等对方离开。'
        : '这块地面目前走不到。';
      text('status', message);
      chrome.play('blocked');
    }
    if (releasedAt !== undefined) {
      startTransform(action.type, releasedAt, state[group][action.id], 190, action.id, {fixture, previousActors: state.actors});
      renderPanel();
      requestDraw();
    }
    return;
  }
  if (action.type !== 'select' && action.type !== 'viewpoint') history.push(previous);
  const before = view;
  state = next;
  view = describe(next);
  const moving = action.type === 'move' || action.type === 'step';
  if (moving) message = '';
  else if (action.type === 'mirror') message = '观测镜已转动。';
  else if (action.type === 'occluder') message = '影栅已移动。';
  else if (action.type === 'hinge') message = next.hinges[action.id] ? '回廊已翻起，接上了高层。' : '回廊已放平。';
  else if (gear) message = fixture.positions[next.lifts[action.id]].y > fixture.positions[previous.lifts[action.id]].y
    ? '回廊已抬升。' : '回廊已降下。';
  else if (tower) message = '塔身已转到 ' + fixture.angles[next.lifts[action.id]] + '°，寻找接通的走廊。';
  else if (action.type === 'lift') message = orbit ? '栈台已转向，接上新的楼层。' : '升降台已到站。';
  else if (action.type === 'viewpoint') message = view.perspectiveLinks?.some(link => link.active)
    ? '两段栈道已对齐，到了接缝就能走过去。' : '已切换观察角。';
  else message = '';
  if (moving && state.path.length && !reduceMotion.matches) {
    const origin = previous.actors[state.selected];
    const first = state.path[0];
    const points = first.x === origin.x && first.z === origin.z && first.y === origin.y
      ? state.path : [origin, ...state.path];
    if (points.length > 1) animation = {
      previous, before, points, elapsed: 0, last: 0,
      stepTime: Math.min(115, 790 / (points.length - 1)),
    };
  }
  if (action.type === 'viewpoint') {
    const oldYaw = freeYaw;
    freeYaw = null;
    cameraAnchor = next.viewpoint;
    if (oldYaw === null) startTransform('viewpoint', previous.viewpoint, next.viewpoint, 690);
    else startTransform('camera-reset', 0, 1, 470, undefined,
      {cameraFrom: oldYaw, cameraTo: closestAngle(nominalYaw(), oldYaw), before});
  }
  if (group) {
    const durations = {occluder: 235, mirror: 360, hinge: 930, lift: 820};
    startTransform(action.type, releasedAt ?? previous[group][action.id], next[group][action.id],
      orbit ? 1080 : durations[action.type], action.id, {before, fixture, previousActors: previous.actors});
  }
  if (transform && (action.type === 'hinge' || action.type === 'lift')) {
    transform.completedMessage = message;
    message = action.type === 'hinge' ? '回廊正在翻折。'
      : orbit ? '藏塔正在回转。' : gear ? '齿轮正在带动回廊。' : '升降台正在运行。';
  }
  if (action.type !== 'select') chrome.play(moving ? 'move' : 'shift');
  if (!animation && !transform) settle();
  else renderPanel();
  requestDraw();
}

function setPaused(next) {
  cancelDrag();
  finishOrbit(true);
  paused = next;
  if (animation) animation.last = 0;
  if (transform) transform.last = 0;
  renderPanel();
  if (paused) byId('resume').focus({preventScroll: true});
  else canvas.focus({preventScroll: true});
  requestDraw();
}

function undo() {
  if (paused || animation || transform || drag || press?.orbiting || !history.length) return;
  const oldViewpoint = state.viewpoint;
  const snapshot = history.pop();
  state = view.level.views && oldViewpoint !== snapshot.viewpoint
    ? perform(snapshot, {type: 'viewpoint', position: oldViewpoint}) : snapshot;
  view = describe(state);
  message = '已撤销上一步。';
  renderPanel();
  requestDraw();
  canvas.focus({preventScroll: true});
}

function railPosition(rail, x, y) {
  let position = 0;
  let closest = Infinity;
  for (let i = 0; i < rail.length - 1; i++) {
    const start = rail[i], end = rail[i + 1];
    const dx = end.x - start.x, dy = end.y - start.y;
    const fraction = Math.max(0, Math.min(1, ((x - start.x) * dx + (y - start.y) * dy) / (dx * dx + dy * dy)));
    const distance = (x - start.x - dx * fraction) ** 2 + (y - start.y - dy * fraction) ** 2;
    if (distance < closest) {
      closest = distance;
      position = i + fraction;
    }
  }
  return position;
}

function dragTarget(event) {
  if (paused || animation || transform || isComplete(state)) return null;
  const hit = hitScene(canvas, event.clientX, event.clientY);
  if (!hit) return null;
  const towerId = hit.tower ?? (hit.grip === 'tower' ? hit.id : null);
  const group = towerId || hit.grip === 'gear' ? 'lifts'
    : hit.type === 'mirror' ? 'mirrors' : hit.type === 'occluder' ? 'occluders' : null;
  if (!group) return null;
  const fixture = view.fixtures[group].find(item => item.id === (towerId ?? hit.id) && item.canUse);
  if (hit.grip === 'gear' && !fixture?.controls.some(control => control.canUse && sameCell(control, hit))) return null;
  return fixture ? {fixture, height: hit.y, type: group === 'lifts' ? 'lift' : hit.type, group} : null;
}

function cancelDrag(announce = false) {
  if (!drag) return;
  const {pointerId, moved, previousMessage} = drag;
  drag = null;
  if (announce || moved) skipClick = true;
  delete canvas.dataset.dragging;
  delete canvas.dataset.canDrag;
  if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
  if (announce || moved) {
    message = announce ? '已放回原来的卡位。' : previousMessage;
    renderPanel();
    requestDraw();
  }
}

function finishOrbit(cancel = false) {
  const pointer = press;
  if (!pointer?.orbiting) return;
  press = null;
  skipClick = true;
  delete canvas.dataset.orbiting;
  if (canvas.hasPointerCapture(pointer.pointerId)) canvas.releasePointerCapture(pointer.pointerId);
  if (cancel) {
    ({state, view, freeYaw, cameraAnchor, message} = pointer.origin);
  } else if (view.level.views) {
    const detents = view.level.views.map((_, index) => ({
      index, gap: Math.abs(closestAngle(nominalYaw(index), freeYaw) - freeYaw),
    }));
    const nearest = detents.sort((first, second) => first.gap - second.gap)[0];
    if (nearest.gap <= 3.5) {
      interact({type: 'viewpoint', position: nearest.index});
      return;
    }
    message = '自由视角。用观察角按钮可以重新对位。';
  }
  renderPanel();
  requestDraw();
}

canvas.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || drag) return;
  skipClick = false;
  const hit = hitScene(canvas, event.clientX, event.clientY);
  press = {pointerId: event.pointerId, x: event.clientX, y: event.clientY,
    canOrbit: !hit || (hit.type === 'tile' && !hit.tower), yaw: freeYaw ?? nominalYaw()};
  const handle = dragTarget(event);
  if (!handle) return;
  const {fixture, height, type, group} = handle;
  const rail = type === 'occluder' ? fixture.positions.map(point => projectScene(canvas, {...point, y: height})) : null;
  if (rail?.some(point => !point)) return;
  const position = state[group][fixture.id];
  drag = {id: fixture.id, type, fixture, pointerId: event.pointerId, rail, position, detent: position,
    start: position, x: event.clientX, y: event.clientY, moved: false, preview: view, previousMessage: message};
  canvas.setPointerCapture(event.pointerId);
  canvas.focus({preventScroll: true});
});

canvas.addEventListener('pointermove', event => {
  if (!drag) {
    if (press?.pointerId === event.pointerId && press.canOrbit &&
        !paused && !animation && !transform && !isComplete(state)) {
      const dx = event.clientX - press.x, dy = event.clientY - press.y;
      if (press.orbiting || (Math.abs(dx) >= 5 && Math.abs(dx) >= Math.abs(dy) * .65)) {
        if (!press.orbiting) {
          press.orbiting = true;
          press.origin = {state, view, freeYaw, cameraAnchor, message};
          canvas.dataset.orbiting = 'true';
          canvas.setPointerCapture(event.pointerId);
          canvas.focus({preventScroll: true});
          message = '自由旋转视角。';
          applyFreeYaw(press.yaw + dx * .78);
          renderPanel();
        } else {
          applyFreeYaw(press.yaw + dx * .78);
        }
        requestDraw();
        return;
      }
    }
    canvas.dataset.canDrag = String(Boolean(dragTarget(event)));
    canvas.dataset.pointing = String(Boolean(hitScene(canvas, event.clientX, event.clientY)));
    return;
  }
  if (event.pointerId !== drag.pointerId) return;
  const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 5) return;
  if (!drag.moved) {
    drag.moved = true;
    canvas.dataset.dragging = 'true';
    message = drag.fixture.motion === 'tower' ? '松手让塔身对准停靠口。'
      : drag.type === 'mirror' ? '松手固定镜面角度。'
      : drag.type === 'lift' ? '松手固定回廊高度。' : '松手让影栅落入卡位。';
    renderPanel();
  }
  if (drag.rail) {
    const start = drag.rail[drag.start];
    drag.position = railPosition(drag.rail, start.x + dx, start.y + dy);
  } else {
    const last = drag.fixture.positions ? drag.fixture.positions.length - 1 : 1;
    const distance = drag.fixture.motion === 'tower' ? .112 : .085;
    drag.position = Math.max(0, Math.min(last, drag.start + (dx - .3 * dy) / Math.max(38, canvas.clientWidth * distance)));
  }
  const detent = Math.round(drag.position);
  if (detent !== drag.detent) {
    drag.detent = detent;
    const candidate = perform(state, {type: drag.type, id: drag.id, position: detent});
    drag.preview = candidate === state ? view : describe(candidate);
  }
  requestDraw();
});

canvas.addEventListener('pointerup', event => {
  if (press?.pointerId === event.pointerId) {
    if (press.orbiting) {
      finishOrbit();
      return;
    }
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) >= 5) skipClick = true;
    press = null;
  }
  if (drag?.pointerId !== event.pointerId) return;
  const {id, type, fixture, moved, position, detent, start} = drag;
  cancelDrag();
  if (!moved) return;
  skipClick = true;
  if (start !== detent) {
    interact({type, id, position: detent}, true, position);
  } else {
    startTransform(type, position, start, 180, id, {fixture, previousActors: state.actors});
    message = fixture.motion === 'tower' ? '塔身已回到原停靠口。'
      : type === 'mirror' ? '镜面已回到原角度。'
      : type === 'lift' ? '回廊已回到原高度。' : '影栅已回到原卡位。';
    renderPanel();
    requestDraw();
  }
});

for (const type of ['pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, event => {
    if (press?.pointerId === event.pointerId) {
      if (press.orbiting) finishOrbit(true);
      else press = null;
    }
    if (drag?.pointerId === event.pointerId) cancelDrag();
  });
}
canvas.addEventListener('pointerleave', () => {
  if (!drag) {
    delete canvas.dataset.canDrag;
    delete canvas.dataset.pointing;
  }
});
for (const type of ['blur', 'resize']) {
  window.addEventListener(type, () => { cancelDrag(); finishOrbit(true); press = null; });
}

canvas.addEventListener('click', event => {
  if (skipClick) { skipClick = false; return; }
  const hit = hitScene(canvas, event.clientX, event.clientY);
  if (!hit) return;
  if (hit.type === 'tile') interact({type: 'move', x: hit.x, z: hit.z, y: hit.y}, true);
  else if (hit.type === 'actor') interact({type: 'select', actor: hit.actor}, true);
  else interact(hit, true);
});

const steps = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};

function cameraStep(dx, dz) {
  if (freeYaw === null) return [dx, dz];
  const right = [dx, dz];
  const quarter = wrapAngle(Math.round((freeYaw - 45) / 90) * 90) / 90;
  return [right, [dz, -dx], [-dx, -dz], [-dz, dx]][quarter];
}

document.addEventListener('keydown', event => {
  if (paused || event.metaKey || event.altKey || event.ctrlKey || document.querySelector('dialog[open]')) return;
  if (!event.target.matches?.('canvas, body, html')) return;
  if (Object.hasOwn(steps, event.code)) {
    event.preventDefault();
    const [dx, dz] = cameraStep(...steps[event.code]);
    interact({type: 'step', dx, dz});
  } else if (!event.repeat && event.code === 'KeyC' && state.actors.bai) {
    interact({type: 'select', actor: state.selected === 'yan' ? 'bai' : 'yan'});
  } else if (!event.repeat && event.code === 'KeyV' && view.level.views) {
    interact({type: 'viewpoint'});
  } else if (!event.repeat && (event.code === 'BracketLeft' || event.code === 'BracketRight')) {
    event.preventDefault();
    turnCamera(event.code === 'BracketLeft' ? -45 : 45);
  } else if (!event.repeat && event.code === 'Digit0') {
    resetCamera();
  } else if (!event.repeat && event.code === 'KeyT') {
    const rotor = view.fixtures.lifts?.find(isRotary);
    if (rotor) interact({type: 'lift', id: rotor.id});
  } else if (!event.repeat && event.code === 'KeyG') {
    const gear = view.fixtures.lifts?.find(item => item.motion === 'gear' && item.canUse);
    if (gear) interact({type: 'lift', id: gear.id});
  } else if (!event.repeat && event.code === 'KeyZ') {
    undo();
  } else if (!event.repeat) {
    const control = fixtureGroups.find(([, , , code]) => code === event.code);
    if (!control) return;
    const [type, group] = control;
    const fixtures = (view.fixtures[group] ?? []).filter(item => !isRotary(item) && item.motion !== 'gear');
    const fixture = fixtures.find(item => item.canUse) ?? fixtures[0];
    if (fixture) interact({type, id: fixture.id});
  }
});

for (const node of viewButtons) {
  node.addEventListener('click', () => interact({type: 'viewpoint', position: Number(node.dataset.angle)}, true));
}

byId('orbit-left').addEventListener('click', () => turnCamera(-45));
byId('orbit-right').addEventListener('click', () => turnCamera(45));
byId('orbit-reset').addEventListener('click', resetCamera);

byId('undo').addEventListener('click', undo);
byId('reset').addEventListener('click', () => openRoom(state.levelIndex, true));
byId('advance').addEventListener('click', () => openRoom(nextRoomIndex(), true));
byId('resume').addEventListener('click', () => setPaused(false));
chrome.update({unlocked: [...solved].map(index => achievements[index].id)});
openRoom(Number.isInteger(progress.current) && progress.current >= 0 && progress.current < levels.length
  ? progress.current : 0);
