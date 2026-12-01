import {isGameLaunchClick, recordGameLaunch} from './library-history.mjs';

const genreNames = new Map([
  ['arcade', '街机'], ['puzzle', '益智'], ['strategy', '策略'], ['action', '动作'], ['multiplayer', '多人'],
]);

const notes = {
  move: [[0, 415, .13, .075]],
  shift: [[0, 349, .15, .07], [.035, 523, .17, .045]],
  blocked: [[0, 196, .13, .06]],
  solved: [[0, 392, .28, .065], [.095, 523, .29, .07], [.18, 659, .31, .062], [.26, 784, .4, .052]],
};

function defaultStorage() {
  try { return window.localStorage; } catch { return null; }
}

function element(tag, className, label) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (label !== undefined) node.textContent = label;
  return node;
}

function catalogUrl(value, base, image = false) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url = new URL(value.trim(), base);
    if (url.username || url.password) return '';
    if (base.protocol === 'file:' && url.protocol === 'file:' && url.host === base.host) return url.href;
    if (url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === base.origin)) return url.href;
    if (image && /^data:image\/(?:avif|gif|jpeg|png|webp);base64,/i.test(value.trim())) return url.href;
  } catch {}
  return '';
}

function relatedGames(game, base, catalog) {
  const seen = new Set([game.id]);
  const related = [];
  for (const entry of catalog) {
    if (typeof entry?.id !== 'string' || !entry.id || seen.has(entry.id)) continue;
    const title = typeof entry.title === 'string' ? entry.title.trim() : '';
    const launch = catalogUrl(entry.launch, base);
    if (!title || !launch || launch.split('#', 1)[0] === document.baseURI.split('#', 1)[0]) continue;
    seen.add(entry.id);
    related.push({...entry, title, launch, cover: catalogUrl(entry.cover, base, true)});
  }
  return related.sort((a, b) => Number(b.genre === game.genre) - Number(a.genre === game.genre)).slice(0, 3);
}

function readCatalog() {
  try {
    const value = JSON.parse(document.getElementById('catalog-data')?.textContent ?? '[]');
    if (Array.isArray(value)) return value;
  } catch {}
  return [];
}

function recommendation(game) {
  const item = element('li');
  const link = element('a', 'arcade-card');
  link.href = game.launch;
  link.target = '_blank';
  link.rel = 'noopener';
  const record = event => { if (isGameLaunchClick(event)) recordGameLaunch(game.id); };
  link.addEventListener('click', record);
  link.addEventListener('auxclick', record);
  if (game.cover) {
    const cover = element('img', 'arcade-cover');
    cover.alt = '';
    cover.loading = 'lazy';
    cover.decoding = 'async';
    cover.src = game.cover;
    link.append(cover);
  }
  const caption = element('div', 'arcade-card-copy');
  caption.append(element('strong', '', game.title));
  const meta = [genreNames.get(game.genre) ?? game.genre, game.players].filter(value => typeof value === 'string' && value).join(' · ');
  if (meta) caption.append(element('small', '', meta));
  link.append(caption);
  item.append(link);
  return item;
}

function mountDetails(section, game, homeHref, catalogBase) {
  if (!section) return;
  const story = element('section', 'arcade-story');
  story.setAttribute('aria-labelledby', 'arcade-story-title');
  const copy = element('div');
  const title = element('h2', '', '故事背景');
  title.id = 'arcade-story-title';
  copy.append(title, element('p', '', game.story));
  const facts = element('dl', 'arcade-facts');
  for (const [label, value] of game.facts ?? []) {
    const row = element('div');
    row.append(element('dt', '', label), element('dd', '', value));
    facts.append(row);
  }
  story.append(copy, facts);

  const related = element('section', 'arcade-related');
  related.setAttribute('aria-labelledby', 'arcade-related-title');
  const top = element('div', 'arcade-related-head');
  const heading = element('h2', '', '推荐游戏');
  heading.id = 'arcade-related-title';
  top.append(heading);
  if (homeHref) {
    const library = element('a', 'arcade-library', '打开游戏库');
    library.href = homeHref;
    top.append(library);
  }
  related.append(top);
  const base = catalogBase
    ? new URL(catalogBase, document.baseURI)
    : new URL('.', new URL(homeHref ?? '.', document.baseURI));
  const entries = relatedGames(game, base, readCatalog());
  if (entries.length) {
    const grid = element('ul', 'arcade-card-grid');
    grid.setAttribute('role', 'list');
    grid.append(...entries.map(recommendation));
    related.append(grid);
  } else {
    related.append(element('p', 'arcade-empty', '游戏库暂时没有其他游戏。'));
  }
  section.replaceChildren(story, related);
}

function createCues(initiallyMuted) {
  let context;
  let output;
  let muted = initiallyMuted;
  function play(cue) {
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (muted || !Object.hasOwn(notes, cue) || !Audio) return;
    try {
      if (!context) {
        context = new Audio();
        output = context.createGain();
        output.connect(context.destination);
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
      const now = context.currentTime;
      for (const [delay, frequency, duration, volume] of notes[cue]) {
        const time = now + delay;
        const voice = context.createOscillator();
        const envelope = context.createGain();
        voice.type = cue === 'blocked' ? 'triangle' : 'sine';
        voice.frequency.value = frequency;
        envelope.gain.setValueAtTime(.0001, time);
        envelope.gain.exponentialRampToValueAtTime(volume, time + .012);
        envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
        voice.connect(envelope);
        envelope.connect(output);
        voice.start(time);
        voice.stop(time + duration);
      }
    } catch {}
  }
  function setMuted(value) {
    muted = value;
    if (output) output.gain.value = muted ? 0 : 1;
  }
  return {play, setMuted};
}

export function mountPageChrome({
  game, onPause, achievements = [], fullscreenTarget, storage = defaultStorage(), homeHref, catalogBase,
}) {
  const header = document.getElementById('page-chrome');
  if (!header) throw new Error('Missing #page-chrome');
  header.innerHTML = `
    <div class="arcade-topline">
      <div class="arcade-brand">
        <span class="arcade-mark" aria-hidden="true"></span>
        <div><strong class="arcade-name"></strong><span class="arcade-subtitle"></span></div>
      </div>
      <div class="arcade-toolbar" role="group" aria-label="游戏工具">
        <button type="button" data-page-action="sound" aria-label="声音" aria-keyshortcuts="M"></button>
        <button type="button" data-page-action="pause" aria-keyshortcuts="Escape">暂停</button>
        <button type="button" data-page-action="achievements" aria-haspopup="dialog" aria-controls="arcade-achievements">成就</button>
        <button type="button" data-page-action="fullscreen">全屏</button>
      </div>
    </div>
    <dialog id="arcade-achievements" class="arcade-achievements" aria-labelledby="arcade-achievements-title">
      <div class="arcade-achievements-head">
        <div><h2 id="arcade-achievements-title">成就</h2><p data-page-status="achievements"></p></div>
        <form method="dialog"><button type="submit" autofocus>关闭</button></form>
      </div>
      <ul class="arcade-unlocks" role="list"></ul>
    </dialog>
    <p class="arcade-toast" role="status"></p>`;
  header.querySelector('.arcade-mark').textContent = game.icon ?? '◇';
  header.querySelector('.arcade-name').textContent = game.title;
  header.querySelector('.arcade-subtitle').textContent = game.subtitle;
  if (homeHref) {
    const home = element('a', 'arcade-back', '← 游匣');
    home.href = homeHref;
    home.setAttribute('aria-label', '返回游匣游戏库');
    header.querySelector('.arcade-toolbar').append(home);
  }
  mountDetails(document.getElementById('page-details'), game, homeHref, catalogBase);

  const button = name => header.querySelector('[data-page-action="' + name + '"]');
  const sound = button('sound');
  const pause = button('pause');
  const full = button('fullscreen');
  const dialog = header.querySelector('dialog');
  const progress = header.querySelector('[data-page-status="achievements"]');
  const list = header.querySelector('.arcade-unlocks');
  const toast = header.querySelector('.arcade-toast');
  const prefix = game.id + ':arcade:v1:';
  const muteKey = prefix + 'muted';
  const achievementKey = id => prefix + 'achievement:' + id;
  const read = key => {
    try { return storage?.getItem(key); } catch { return null; }
  };
  const save = (key, value) => {
    try { storage?.setItem(key, value); } catch {}
  };
  const achievementById = new Map(achievements.map(item => [item.id, item]));
  const unlocked = new Set(achievements.filter(item => read(achievementKey(item.id)) === '1').map(item => item.id));
  let muted = read(muteKey) === '1';
  let paused = false;
  let solved = false;
  let toastTimer;
  const audio = createCues(muted);

  function renderSound() {
    sound.textContent = muted ? '声音关' : '声音开';
    sound.title = (muted ? '打开声音' : '关闭声音') + '（M）';
    sound.setAttribute('aria-pressed', String(!muted));
  }

  function toggleSound() {
    muted = !muted;
    save(muteKey, muted ? '1' : '0');
    audio.setMuted(muted);
    renderSound();
    if (!muted) audio.play('move');
  }

  function renderAchievements() {
    progress.textContent = '已解锁 ' + unlocked.size + ' / ' + achievements.length;
    list.replaceChildren(...achievements.map(item => {
      const card = element('li', 'arcade-unlock');
      const earned = unlocked.has(item.id);
      card.dataset.unlocked = String(earned);
      card.append(
        element('h3', '', item.title ?? item.name),
        element('p', '', item.description ?? item.condition),
        element('small', '', earned ? '已解锁' : '未解锁'),
      );
      return card;
    }));
  }

  function trackUnlocks(ids, announce = false) {
    let newest;
    for (const id of ids) {
      const item = achievementById.get(id);
      if (!item || unlocked.has(id)) continue;
      unlocked.add(id);
      save(achievementKey(id), '1');
      newest = item;
    }
    if (!newest) return;
    renderAchievements();
    if (announce) {
      toast.textContent = '成就解锁 · ' + (newest.title ?? newest.name);
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { toast.textContent = ''; }, 3200);
    }
  }

  function update(state = {}) {
    if (typeof state.paused === 'boolean') paused = state.paused;
    if (typeof state.solved === 'boolean') solved = state.solved;
    pause.textContent = paused ? '继续' : '暂停';
    pause.title = paused ? '继续游戏（Esc）' : '暂停游戏（Esc）';
    pause.disabled = !onPause || (solved && !paused);
    if (state.unlocked) trackUnlocks(state.unlocked);
  }

  function requestPause() {
    if (!pause.disabled) onPause();
  }

  const syncFullscreen = () => {
    const active = document.fullscreenElement === fullscreenTarget;
    full.textContent = active ? '退出全屏' : '全屏';
    full.setAttribute('aria-pressed', String(active));
  };
  full.hidden = !document.fullscreenEnabled || !fullscreenTarget?.requestFullscreen;
  fullscreenTarget?.classList.add('arcade-fullscreen-target');
  full.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement === fullscreenTarget) await document.exitFullscreen();
      else await fullscreenTarget.requestFullscreen();
    } catch {}
  });
  document.addEventListener('fullscreenchange', syncFullscreen);
  sound.addEventListener('click', toggleSound);
  pause.addEventListener('click', requestPause);
  button('achievements').addEventListener('click', () => { if (!dialog.open) dialog.showModal(); });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (dialog.open || target.closest?.('dialog,input,select,textarea') || target.isContentEditable) return;
    if (event.code === 'KeyM' || event.key?.toLowerCase() === 'm') {
      event.preventDefault();
      toggleSound();
    }
    if (event.key === 'Escape' && !document.fullscreenElement && !pause.disabled) {
      event.preventDefault();
      requestPause();
    }
  });
  window.addEventListener('storage', event => {
    if (event.storageArea !== storage || event.newValue !== '1' || !event.key?.startsWith(prefix + 'achievement:')) return;
    const id = event.key.slice((prefix + 'achievement:').length);
    if (achievementById.has(id) && !unlocked.has(id)) {
      unlocked.add(id);
      renderAchievements();
    }
  });
  renderSound();
  renderAchievements();
  syncFullscreen();
  update();
  recordGameLaunch(game.id);
  return {play: audio.play, update, unlockAchievement: id => trackUnlocks([id], true)};
}
