import { createGame, potions, STEP } from './game.mjs';
import { chapters, levels } from './levels.mjs';
import { drawMascot, render } from './render.mjs';
import { createAudio } from './audio.mjs';
import { mountDetails } from './game-details.mjs';
import { mountAchievements } from './achievements.mjs';
import { recordGameLaunch } from './library-history.mjs';
import { isCampaignCheckpointKey, readCampaignCheckpoint, saveCampaignCheckpoint } from './campaign-save.mjs';
import { defaultBindings, mountKeyboard } from './keyboard.mjs';
import { mountBonusMachine } from './bonus-machine.mjs';

const byId = id => document.getElementById(id);
const cabinet = byId('cabinet');
const canvas = byId('arena');
const screen = byId('screen');
const context = canvas.getContext('2d');
const mascots = byId('mascots');
const mascotContext = mascots.getContext('2d');
const audio = createAudio();
const heldKeys = new Map();
const pendingPresses = defaultBindings.map(() => new Map());
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const [overlay, titlePanel, resultPanel] = ['overlay', 'title-panel', 'result-panel'].map(byId);
const [announcement, bossMeter, bossHealth] = ['announcement', 'boss-meter', 'boss-health'].map(byId);
const [stageHint, lootStatus, settlement] = ['stage-hint', 'loot-status', 'settlement'].map(byId);
const [firstLives, secondLives, score, best, comboDisplay] = ['lives-first', 'lives-second', 'score', 'best', 'max-combo'].map(byId);
const [scoreboard, soloScore, duoScores, soloLifeTarget] = ['scoreboard', 'solo-score', 'duo-scores', 'solo-life-target'].map(byId);
const playerScores = ['score-first', 'score-second'].map(byId);
const playerLifeTargets = ['next-life-first', 'next-life-second'].map(byId);
const settlementCategories = ['combat', 'pickups', 'clear', 'bonus'];
const settlementBoards = ['settlement-solo', 'settlement-duo'].map(byId);
const settlementScores = ['', 'first-', 'second-'].map(prefix => settlementCategories.map(kind => byId('settlement-' + prefix + kind)));
const settlementBonusCells = settlement.querySelectorAll('[data-settlement-bonus]');
const bonusTrigger = byId('bonus-trigger');
const playerEffects = ['effects-first', 'effects-second'].map(byId);
const potionEntries = Object.entries(potions);
const [soundButton, pauseButton, fullscreenButton] = ['sound', 'pause', 'fullscreen'].map(byId);
const stageTrack = byId('stage-track');
const hudStage = byId('stage-number');
const hudName = byId('stage-name');
const nextLifeScore = byId('next-life-score');
const bonusMarks = byId('bonus-marks');
const numberFormat = new Intl.NumberFormat('zh-CN');
const compactLifeFormat = new Intl.NumberFormat('zh-CN', {notation: 'compact'});
const continueButton = byId('continue');
const campaignActions = byId('campaign-continue');
const campaignButtons = [[2, byId('campaign-duo')], [1, byId('campaign-solo')]];
const bestScoreKey = 'frostberry-best';
const storage = (() => {
  try { return window.localStorage; } catch { return null; }
})();

function stored(key) {
  try { return storage?.getItem(key); } catch { return null; }
}

function save(key, value) {
  try { storage?.setItem(key, value); } catch {}
}

function parseBestScore(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
}

const scoreText = value => String(value).padStart(6, '0');
let bestScore = parseBestScore(stored(bestScoreKey));
let muted = stored('frostberry-muted') === '1';
let game = createGame();
let panel = 'title';
let paused = false;
let previousTime = 0;
let accumulator = 0;
let sceneTime = 0;
let attemptedCheckpoint = null;
const titleScene = {...game.world, players: [], enemies: []};
const achievements = mountAchievements({onOpen: pause});
const bonusMachine = mountBonusMachine({
  trigger: bonusTrigger,
  dialog: byId('bonus-dialog'),
  canOpen: () => panel === 'game' && game.canClaimBonus(),
  roundKey: () => game.world.stageStats,
  award: points => game.claimBonus(points) ? {lifePlayer: game.world.stageStats.jackpotLifePlayer ?? null} : null,
  play: audio.play,
  onOpen: () => {
    clearInputs();
    accumulator = 0;
  },
  onClose: () => {
    clearInputs();
    if (bonusTrigger.hidden) screen.focus({preventScroll: true});
  },
  reducedMotion,
});

const floorsPerChapter = levels.length / chapters.length;
const chapterFloor = world => world.levelIndex % floorsPerChapter;
const stageCode = world => (world.level.chapter + 1) + '-' + (chapterFloor(world) + 1);
const stageTitle = world => stageCode(world) + ' ' + world.level.name;
const resultScore = (world, label) => world.mode === 2
  ? world.players.map((player, index) => (index + 1) + 'P ' + label + ' ' + scoreText(player.score)).join('　｜　')
  : label + ' ' + scoreText(world.score);
for (let i = 0; i < floorsPerChapter; i++) {
  const mark = document.createElement('i');
  if (i === floorsPerChapter - 1) mark.className = 'boss-stop';
  stageTrack.append(mark);
}
const bossCount = levels.filter(level => level.spawns.some(spawn => spawn.kind === 'boss')).length;
byId('campaign-summary').textContent = levels.length + ' 关 · ' + chapters.length + ' 章 · ' + bossCount + ' 场首领战';

function refreshAudio() {
  audio.setMuted(muted);
  soundButton.setAttribute('aria-pressed', String(muted));
  soundButton.querySelector('b').textContent = muted ? '声音关' : '声音开';
  soundButton.title = (muted ? '打开声音' : '关闭声音') + '（M）';
}

function toggleMuted() {
  muted = !muted;
  audio.unlock();
  save('frostberry-muted', muted ? '1' : '0');
  refreshAudio();
}

function refreshCampaign() {
  let available = false;
  for (const [mode, button] of campaignButtons) {
    const checkpoint = readCampaignCheckpoint(mode, storage);
    button.hidden = !checkpoint;
    if (!checkpoint) continue;
    available = true;
    const savedStage = {levelIndex: checkpoint.nextLevel, level: levels[checkpoint.nextLevel]};
    const destination = '从 ' + stageTitle(savedStage) + ' 继续';
    setText(button.querySelector('span'), stageCode(savedStage));
    button.title = destination;
    const modeName = mode === 2 ? '双人' : '单人';
    button.setAttribute('aria-label', modeName + '续玩，' + destination);
  }
  campaignActions.hidden = !available;
}

function setPanel(next) {
  const previous = panel;
  panel = next;
  overlay.hidden = next === 'game';
  mascots.hidden = next !== 'title';
  titlePanel.hidden = next !== 'title';
  resultPanel.hidden = next === 'title' || next === 'game';
  continueButton.hidden = next !== 'lost';
  pauseButton.disabled = next === 'title' || next === 'won' || next === 'lost';
  pauseButton.querySelector('b').textContent = next === 'paused' ? '继续' : '暂停';
  if (next === 'game') {
    screen.tabIndex = -1;
    screen.focus({preventScroll: true});
    return;
  }
  if (next === 'title') {
    refreshCampaign();
    if (previous !== 'title') byId('duo').focus({preventScroll: true});
    return;
  }
  const content = {
    paused: ['PAUSED', '游戏暂停', '准备好后按 Esc 或继续游戏。', '继续游戏'],
    won: ['ALL STAGES CLEAR', '五章全部通关', resultScore(game.world, '通关分数') + '　｜　最高连击 ×' + game.world.maxCombo, '再玩一次'],
    lost: ['GAME OVER', '冒险结束', stageTitle(game.world) + '　｜　' + resultScore(game.world, '本局分数'), '再玩一次'],
  }[next];
  ['result-kicker', 'result-title', 'result-text', 'retry'].forEach((id, i) => {
    byId(id).textContent = content[i];
  });
  byId('retry').focus({preventScroll: true});
}

function start(mode, {checkpoint} = {}) {
  clearInputs();
  accumulator = 0;
  sceneTime = 0;
  paused = false;
  game = createGame(mode, {play: audio.play, checkpoint});
  audio.unlock();
  audio.setMusic(true);
  audio.play('start');
  setPanel('game');
  updateHud(game.world);
  recordGameLaunch('frostberry-duo');
}

function continueAfterLoss() {
  if (panel !== 'lost') return;
  const {mode, levelIndex, score, nextLifeScore, maxCombo, marks, players} = game.world;
  start(mode, {checkpoint: {
    mode, nextLevel: levelIndex, score, nextLifeScore, maxCombo, marks,
    lives: players.map(() => 3),
    effects: players.map(player => ({...player.effects})),
    playerScores: players.map(player => player.score),
    playerNextLifeScores: players.map(player => player.nextLifeScore),
  }});
}

function pause() {
  if (panel !== 'game' || bonusMachine.open) return;
  clearInputs();
  accumulator = 0;
  paused = true;
  audio.setMusic(false);
  setPanel('paused');
}

function resume() {
  if (panel !== 'paused') return;
  audio.unlock();
  audio.setMusic(true);
  paused = false;
  previousTime = 0;
  setPanel('game');
}

function goHome() {
  clearInputs();
  paused = false;
  audio.setMusic(false);
  setPanel('title');
  updateHud(titleScene);
}

function healthText(element, player, number) {
  const remaining = player?.lives;
  const value = remaining ?? 'off';
  if (element.dataset.value === String(value)) return;
  element.dataset.value = value;
  element.setAttribute('role', 'img');
  if (!player) {
    element.textContent = '—';
    element.setAttribute('aria-label', '玩家 ' + number + ' 未加入');
    return;
  }
  element.setAttribute('aria-label', '玩家 ' + number + '，' + remaining + ' 条生命');
  element.textContent = remaining === 0 || remaining > 5
    ? '♥ ×' + compactLifeFormat.format(remaining)
    : '♥'.repeat(remaining);
}

function setText(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

function showBestScore(value) {
  bestScore = Math.max(bestScore, value);
  setText(best, scoreText(bestScore));
}

function persistBestScore() {
  const merge = () => {
    const saved = parseBestScore(stored(bestScoreKey));
    showBestScore(saved);
    if (bestScore > saved) save(bestScoreKey, String(bestScore));
  };
  try {
    if (navigator.locks) {
      navigator.locks.request(bestScoreKey, merge).catch(merge);
      return;
    }
  } catch {}
  merge();
}

function updateEffects(element, player) {
  const active = player?.lives ? potionEntries
    .map(([kind, potion]) => [potion, Math.ceil(player.effects?.[kind] ?? 0)])
    .filter(([, seconds]) => seconds > 0) : [];
  const value = active.map(([potion, seconds]) => potion.effect + seconds).join(',');
  if (element.dataset.value === value) return;
  element.dataset.value = value;
  element.hidden = active.length === 0;
  element.replaceChildren(...active.map(([potion, seconds]) => {
    const badge = document.createElement('span');
    badge.style.setProperty('--effect-color', potion.color);
    badge.textContent = potion.effect + ' ' + seconds + 's';
    badge.title = potion.name;
    return badge;
  }));
}

function updateHud(world) {
  const bonus = world.status === 'bonus';
  const players = world.players.length ? world.players : [{lives: 3}, {lives: 3}];
  const duo = world.players.length === 2;
  healthText(firstLives, players[0], 1);
  healthText(secondLives, players[1], 2);
  playerEffects.forEach((element, index) => updateEffects(element, players[index]));
  setText(hudStage, bonus ? '奖励关' : stageCode(world));
  setText(hudName, world.level.name);
  const floorInChapter = chapterFloor(world);
  for (const [index, mark] of Array.from(stageTrack.children).entries()) {
    mark.classList.toggle('active', !bonus && index === floorInChapter && world.status !== 'won');
    mark.classList.toggle('complete', index < floorInChapter || world.status === 'won');
  }
  if (!duo && world.score > bestScore) {
    bestScore = world.score;
    persistBestScore();
  }
  scoreboard.classList.toggle('duo', duo);
  soloScore.hidden = duo;
  duoScores.hidden = !duo;
  soloLifeTarget.hidden = duo;
  if (duo) {
    world.players.forEach((player, index) => {
      setText(playerScores[index], scoreText(player.score));
      setText(playerLifeTargets[index], numberFormat.format(player.nextLifeScore));
    });
  } else {
    setText(score, scoreText(world.score));
    setText(nextLifeScore, numberFormat.format(world.nextLifeScore));
  }
  best.parentElement.hidden = duo;
  setText(best, scoreText(bestScore));
  setText(bonusMarks, (world.marks ?? 0) + '/4');
  const hot = world.comboTime > 0 && world.combo > 1;
  const combo = comboDisplay.parentElement;
  const offerBonus = panel === 'game' && game.canClaimBonus();
  bonusTrigger.hidden = !offerBonus;
  combo.hidden = offerBonus;
  combo.classList.toggle('hot', hot);
  setText(combo.querySelector('span'), hot ? '雪球连击' : '最高连击');
  setText(comboDisplay, hot ? '×' + world.combo : world.maxCombo ? '×' + world.maxCombo : '—');

  const boss = world.enemies.find(enemy => enemy.kind === 'boss');
  bossMeter.hidden = !boss || panel !== 'game';
  if (boss) {
    setText(byId('boss-name'), boss.name);
    bossHealth.setAttribute('aria-label', boss.name + '生命');
    bossHealth.setAttribute('aria-valuemax', String(boss.maxHp));
    bossHealth.setAttribute('aria-valuenow', String(boss.hp));
    if (bossHealth.childElementCount !== boss.maxHp) {
      bossHealth.style.setProperty('--boss-max', boss.maxHp);
      bossHealth.replaceChildren(...Array.from({length: boss.maxHp}, () => document.createElement('i')));
    }
    for (const [index, bar] of Array.from(bossHealth.children).entries()) {
      bar.classList.toggle('full', index < boss.hp);
    }
  }
  const playing = panel === 'game' && world.status === 'playing';
  const collecting = panel === 'game' && world.status === 'clear';
  const playingBonus = panel === 'game' && bonus;
  const message = playing && world.intro > 0 ? stageTitle(world) : '';
  announcement.hidden = !message;
  setText(announcement, message);
  let hint = '';
  if (playing) {
    if (world.chasePhase === 'warning') hint = '霜雾逼近，尽快清场！';
    else if (world.chasePhase === 'active' && world.stageTime >= 44 && world.stageTime < 47) hint = '霜雾游灵出现！';
    else if (world.stageTime <= 9) hint = world.level.hint ?? '';
  }
  if ((playing || collecting) && world.players.some(player => player.lives > 0 && player.ride)) {
    hint = hint ? '按跳跃离开雪球　·　' + hint : '按跳跃离开雪球';
  }
  stageHint.hidden = !hint;
  setText(stageHint, hint);
  const hintTop = collecting || !bossMeter.hidden ? 'calc(6% + 38px)' : '';
  if (stageHint.style.top !== hintTop) stageHint.style.top = hintTop;
  lootStatus.hidden = !collecting && !playingBonus;
  if (!lootStatus.hidden) {
    setText(byId('loot-title'), playingBonus ? '收集果晶' : world.stageStats.sweep ? '一球全清' : '清场完成');
    byId('loot-action').hidden = playingBonus;
    const remaining = playingBonus ? world.bonusClock : world.statusTimer;
    const seconds = Math.max(1, Math.ceil(remaining - 1e-8));
    setText(byId('loot-countdown'), playingBonus ? seconds + ' 秒' : String(seconds));
  }
  settlement.hidden = panel !== 'game' || world.status !== 'settlement';
  if (!settlement.hidden) {
    const stats = world.stageStats;
    settlementBoards[0].classList.toggle('with-bonus', stats.bonus > 0);
    settlementBonusCells.forEach(cell => { cell.hidden = stats.bonus === 0; });
    setText(byId('settlement-stage'), stageTitle(world));
    settlementBoards[0].hidden = duo;
    settlementBoards[1].hidden = !duo;
    if (duo) {
      stats.players.forEach((player, index) => {
        settlementCategories.forEach((kind, column) => setText(settlementScores[index + 1][column], '+' + player[kind]));
      });
    } else {
      settlementCategories.forEach((kind, column) => setText(settlementScores[0][column], '+' + stats[kind]));
    }
    setText(byId('settlement-combo'), stats.sweep ? '一球全清　连击 ×' + stats.combo : stats.combo ? '本关最高连击 ×' + stats.combo : '即将进入下一关');
  }
  achievements.observe(world);
}

function clearInputs() {
  heldKeys.clear();
  for (const presses of pendingPresses) presses.clear();
}

function readInputs() {
  const inputs = defaultBindings.map((binding, player) => {
    const input = Object.fromEntries(Object.keys(binding).map(action => [action, false]));
    const presses = pendingPresses[player];
    for (const [action, count] of presses) {
      input[action] = true;
      if (count === 1) presses.delete(action);
      else presses.set(action, count - 1);
    }
    input.jumpPressed = input.jump;
    input.downPressed = input.down;
    return input;
  });
  for (const {player, action} of heldKeys.values()) inputs[player][action] = true;
  return inputs;
}

const keyToken = event => event.code && event.code !== 'Unidentified' ? event.code : event.key + ':' + event.location;
const matchControl = mountKeyboard(storage, pause, clearInputs);

function frame(now) {
  const elapsed = previousTime ? Math.min((now - previousTime) / 1000, 0.05) : 0;
  previousTime = now;
  if (!paused && !bonusMachine.open) sceneTime += elapsed;
  if (panel === 'game') {
    if (!bonusMachine.open) accumulator += elapsed;
    while (accumulator >= STEP) {
      game.step(readInputs());
      accumulator -= STEP;
    }
    const checkpoint = game.world.checkpoint;
    if (checkpoint && checkpoint !== attemptedCheckpoint) {
      attemptedCheckpoint = checkpoint;
      if (saveCampaignCheckpoint(checkpoint, storage)) refreshCampaign();
    }
    if (game.world.status === 'won' || game.world.status === 'lost') {
      audio.setMusic(false);
      setPanel(game.world.status);
    }
    updateHud(game.world);
  } else if (panel === 'paused' || panel === 'won' || panel === 'lost') {
    updateHud(game.world);
  }
  const world = panel === 'title' ? titleScene : game.world;
  const time = reducedMotion.matches && panel === 'title' ? 0 : sceneTime;
  context.save();
  if (panel === 'game' && world.shake > 0 && !reducedMotion.matches) {
    context.translate(Math.round(Math.sin(now * 0.09) * world.shake * 16), 0);
  }
  render(context, world, time);
  context.restore();
  if (panel === 'title') {
    mascotContext.clearRect(0, 0, mascots.width, mascots.height);
    drawMascot(mascotContext, 164, 455, 3.15, 1, time);
    drawMascot(mascotContext, 796, 455, 3.15, 2, time + 0.4);
  }
  requestAnimationFrame(frame);
}

document.addEventListener('keydown', event => {
  if (event.code === 'KeyM' && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey) {
    event.preventDefault();
    toggleMuted();
  }
  if (bonusMachine.open) return;
  if (event.code === 'Escape' && !event.repeat) {
    if (panel === 'game') pause();
    else if (panel === 'paused') resume();
  }
  if (panel !== 'game' || event.metaKey || event.ctrlKey || event.altKey) return;
  const token = keyToken(event);
  const control = heldKeys.get(token) ?? matchControl(event);
  if (!control) return;
  event.preventDefault();
  if (heldKeys.has(token)) return;
  heldKeys.set(token, control);
  if (!event.repeat) {
    const presses = pendingPresses[control.player];
    presses.set(control.action, (presses.get(control.action) ?? 0) + 1);
  }
});
document.addEventListener('keyup', event => heldKeys.delete(keyToken(event)));
window.addEventListener('storage', event => {
  if (event.storageArea !== storage) return;
  if (event.key === null || isCampaignCheckpointKey(event.key)) refreshCampaign();
  if (event.key !== bestScoreKey || event.newValue === null) return;
  showBestScore(parseBestScore(event.newValue));
  if (bestScore > parseBestScore(stored(bestScoreKey))) persistBestScore();
});
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
byId('duo').addEventListener('click', () => start(2));
byId('solo').addEventListener('click', () => start(1));
for (const [mode, button] of campaignButtons) {
  button.addEventListener('click', () => {
    const checkpoint = readCampaignCheckpoint(mode, storage);
    if (checkpoint) start(mode, {checkpoint});
    else refreshCampaign();
  });
}
byId('retry').addEventListener('click', () => { if (paused) resume(); else start(game.world.mode); });
continueButton.addEventListener('click', continueAfterLoss);
byId('home').addEventListener('click', goHome);
pauseButton.addEventListener('click', () => { if (paused) resume(); else pause(); });
soundButton.addEventListener('click', toggleMuted);
if (!document.fullscreenEnabled || !cabinet.requestFullscreen) fullscreenButton.hidden = true;
fullscreenButton.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await cabinet.requestFullscreen();
  } catch {}
});
document.addEventListener('fullscreenchange', () => {
  fullscreenButton.querySelector('b').textContent = document.fullscreenElement ? '退出全屏' : '全屏';
});
refreshAudio();
refreshCampaign();
updateHud(titleScene);
mountDetails();
requestAnimationFrame(frame);
