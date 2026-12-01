import {isGameLaunchClick, isGameLaunchStorageKey, libraryProgressKey, readGameLaunch, recordGameLaunch} from './library-history.mjs';

const get = (id) => document.getElementById(id);
const search = get('library-search');
const list = get('game-list');
const empty = get('empty-games');
const reset = get('empty-reset');
const favorite = get('favorite-game');
const play = get('play-game');
const launchLinks = [play, ...document.querySelectorAll('a[data-launch="same"]')];
const tabs = [...document.querySelectorAll('[data-view]')];
const filters = [...document.querySelectorAll('[data-filter]')];
const viewTitles = {all: '全部游戏', favorites: '我的收藏', recent: '最近游玩'};
const genres = {arcade: '街机', puzzle: '益智', strategy: '策略', action: '动作', multiplayer: '多人'};
const recentTimes = new Intl.DateTimeFormat('zh-CN', {
  month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
});

const normalized = (value) => value.normalize('NFKC').toLowerCase();
const stringList = (value) => Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.trim()) : [];

function catalogUrl(value, image = false) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url = new URL(value, document.baseURI);
    if (['http:', 'https:', 'file:'].includes(url.protocol)) return url.href;
    if (image && /^data:image\//i.test(value)) return url.href;
  } catch {}
  return '';
}

function readCatalog() {
  try {
    const source = JSON.parse(get('catalog-data').textContent);
    if (!Array.isArray(source)) return [];
    return source.filter((row) => typeof row?.id === 'string' && row.id && typeof row.title === 'string' && row.title)
      .map(({id, title, subtitle, description, genre, tags, players, cover, launch, controls}) => ({
        id, title, subtitle: typeof subtitle === 'string' ? subtitle : '',
        description: typeof description === 'string' ? description : '',
        genre: typeof genre === 'string' ? genre : '', players: typeof players === 'string' ? players : '',
        tags: stringList(tags), controls: stringList(controls), cover: catalogUrl(cover, true), launch: catalogUrl(launch),
      }));
  } catch {
    return [];
  }
}

const catalog = new Map(readCatalog().map((entry) => [entry.id, entry]));

function readStoredProgress() {
  try { return JSON.parse(localStorage.getItem(libraryProgressKey)); } catch { return null; }
}

function loadProgress() {
  const saved = readStoredProgress();
  const favorites = new Set(stringList(saved?.favorites).filter((id) => catalog.has(id)));
  const recent = new Map();
  if (Array.isArray(saved?.recent)) {
    for (const item of saved.recent) {
      if (!catalog.has(item?.id) || !Number.isFinite(item.at) || !Number.isFinite(new Date(item.at).getTime())) continue;
      if (item.at > (recent.get(item.id) ?? -Infinity)) recent.set(item.id, item.at);
    }
  }
  for (const id of catalog.keys()) {
    const at = readGameLaunch(id);
    if (at !== undefined && at > (recent.get(id) ?? -Infinity)) recent.set(id, at);
  }
  return {selected: catalog.get(saved?.selected), favorites, recent};
}

let {selected, favorites, recent} = loadProgress();
selected ??= catalog.values().next().value;
let view = 'all';
let filter = 'all';

function saveProgress(changes) {
  try {
    localStorage.setItem(libraryProgressKey, JSON.stringify({...readStoredProgress(), ...changes}));
  } catch {}
}

let emptyMessage = empty.querySelector('[data-empty-message], p');
if (!emptyMessage) {
  for (const child of [...empty.childNodes]) {
    if (child.nodeType === Node.TEXT_NODE) child.remove();
  }
  emptyMessage = document.createElement('p');
  empty.prepend(emptyMessage);
}

function genreName(genre) {
  const key = normalized(genre);
  return Object.hasOwn(genres, key) ? genres[key] : genre;
}

function spanList(values) {
  return values.map((value) => {
    const span = document.createElement('span');
    span.textContent = value;
    return span;
  });
}

function renderFeatured() {
  get('featured-title').textContent = selected?.title || '游戏库';
  get('featured-subtitle').textContent = selected?.subtitle || '';
  get('featured-description').textContent = selected?.description || '';
  get('featured-tags').replaceChildren(...spanList(selected?.tags || []));
  get('featured-controls').replaceChildren(...spanList(selected?.controls || []));
  get('selected-genre').textContent = selected ? genreName(selected.genre) : '';
  get('selected-players').textContent = selected?.players || '';

  const cover = get('cover');
  if (selected?.cover) cover.style.setProperty('--cover', 'url(' + JSON.stringify(selected.cover) + ')');
  else cover.style.removeProperty('--cover');
  for (const link of launchLinks) {
    if (selected?.launch) {
      link.href = selected.launch;
      link.removeAttribute('aria-disabled');
    } else {
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
    }
  }

  const saved = favorites.has(selected?.id);
  favorite.disabled = !selected;
  favorite.setAttribute('aria-pressed', String(saved));
  favorite.textContent = saved ? '取消收藏' : '收藏游戏';
}

function matchesFilter(entry) {
  if (filter === 'all') return true;
  const terms = [entry.genre, ...entry.tags].map(normalized);
  if (terms.includes(filter)) return true;
  if (filter === 'arcade') return terms.includes('街机');
  if (filter === 'multiplayer') {
    return /multiplayer|co[-‑ ]?op|联机|双人|双打|多人|[2-9]\s*(?:位\s*)?(?:人|人玩家|玩家|players?)/iu
      .test([...terms, normalized(entry.players)].join(' '));
  }
  return false;
}

function createTile(entry) {
  const tile = document.createElement('button');
  tile.className = 'game-tile';
  tile.type = 'button';
  tile.dataset.game = entry.id;
  if (entry === selected) tile.setAttribute('aria-current', 'true');

  const image = document.createElement('img');
  image.className = 'tile-cover';
  image.alt = '';
  if (entry.cover) image.src = entry.cover;

  const copy = document.createElement('span');
  copy.className = 'tile-copy';
  const title = document.createElement('strong');
  title.textContent = entry.title;
  const subtitle = document.createElement('span');
  subtitle.textContent = entry.subtitle;
  copy.append(title, subtitle);
  if (view === 'recent') {
    const at = new Date(recent.get(entry.id));
    const time = document.createElement('time');
    time.className = 'tile-recent';
    time.dateTime = at.toISOString();
    time.textContent = recentTimes.format(at);
    copy.append(time);
  }
  const genre = document.createElement('span');
  genre.className = 'tile-genre';
  genre.textContent = genreName(entry.genre);
  tile.append(image, copy, genre);
  return tile;
}

function renderLibrary() {
  const terms = normalized(search.value).trim().split(/\s+/u).filter(Boolean);
  let entries = [...catalog.values()];
  if (view === 'favorites') entries = entries.filter((entry) => favorites.has(entry.id));
  if (view === 'recent') {
    entries = [...recent].sort((a, b) => b[1] - a[1]).map(([id]) => catalog.get(id));
  }
  entries = entries.filter((entry) => {
    const haystack = normalized([entry.title, entry.subtitle, entry.description, ...entry.tags].join(' '));
    return matchesFilter(entry) && terms.every((term) => haystack.includes(term));
  });
  if (entries.length && !entries.includes(selected)) selected = entries[0];

  for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.view === view));
  for (const button of filters) button.setAttribute('aria-pressed', String(normalized(button.dataset.filter) === filter));
  get('list-title').textContent = viewTitles[view];
  get('list-count').textContent = String(entries.length);
  get('game-total').textContent = String(catalog.size);
  get('favorite-count').textContent = String(favorites.size);
  get('recent-count').textContent = String(recent.size);
  list.replaceChildren(...entries.map(createTile));
  list.hidden = !entries.length;
  empty.hidden = Boolean(entries.length);
  if (!entries.length) {
    if (!catalog.size) emptyMessage.textContent = '游戏库暂时为空。';
    else if (view === 'favorites' && !favorites.size) emptyMessage.textContent = '还没有收藏游戏。';
    else if (view === 'recent' && !recent.size) emptyMessage.textContent = '还没有游玩记录。';
    else if (terms.length) emptyMessage.textContent = '没有搜到匹配的游戏。';
    else emptyMessage.textContent = '这个分类暂时没有游戏。';
  }
  renderFeatured();
}

search.addEventListener('input', renderLibrary);
for (const tab of tabs) {
  tab.addEventListener('click', (event) => {
    if (!Object.hasOwn(viewTitles, tab.dataset.view)) return;
    event.preventDefault();
    view = tab.dataset.view;
    renderLibrary();
  });
}
for (const button of filters) {
  button.addEventListener('click', (event) => {
    event.preventDefault();
    filter = normalized(button.dataset.filter);
    renderLibrary();
  });
}
list.addEventListener('click', (event) => {
  const card = event.target.closest('button.game-tile');
  const entry = catalog.get(card?.dataset.game);
  if (!entry || entry === selected) return;
  list.querySelector('[aria-current="true"]')?.removeAttribute('aria-current');
  card.setAttribute('aria-current', 'true');
  selected = entry;
  saveProgress({selected: selected.id});
  renderFeatured();
});
favorite.addEventListener('click', () => {
  if (!selected) return;
  if (!favorites.delete(selected.id)) favorites.add(selected.id);
  renderLibrary();
  saveProgress({selected: selected.id, favorites: [...favorites]});
});
reset?.addEventListener('click', () => {
  view = 'all';
  filter = 'all';
  search.value = '';
  renderLibrary();
  search.focus();
});

function recordLaunch(event) {
  if (!selected?.launch || !isGameLaunchClick(event)) return;
  const at = recordGameLaunch(selected.id);
  recent.set(selected.id, Math.max(at, recent.get(selected.id) ?? -Infinity));
  saveProgress({selected: selected.id});
  renderLibrary();
}

for (const link of launchLinks) {
  link.target = link.dataset.launch === 'same' ? '_self' : '_blank';
  if (link.target === '_blank') link.relList.add('noopener');
  link.addEventListener('click', recordLaunch);
  link.addEventListener('auxclick', recordLaunch);
}

const guide = get('catalog-guide');
get('catalog-help')?.addEventListener('click', () => { if (guide && !guide.open) guide.showModal(); });

window.addEventListener('storage', (event) => {
  if (event.key !== libraryProgressKey && event.key !== null && !isGameLaunchStorageKey(event.key)) return;
  ({favorites, recent} = loadProgress());
  renderLibrary();
});

renderLibrary();
