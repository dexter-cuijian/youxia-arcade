import {chapters, levels} from './levels.mjs';
import {isGameLaunchClick, recordGameLaunch} from './library-history.mjs';

const genreNames = new Map([
  ['arcade', '街机'], ['puzzle', '益智'], ['strategy', '策略'], ['action', '动作'], ['multiplayer', '多人'],
]);

function catalogUrl(value, base, image = false) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url = new URL(value.trim(), base);
    if (image && /^data:image\//i.test(value.trim())) return url.href;
    if (base.protocol === 'file:' && url.protocol === 'file:' && url.host === base.host) return url.href;
    if (['http:', 'https:'].includes(url.protocol) && url.origin === base.origin) return url.href;
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {}
  return '';
}

function readRelatedGames() {
  let catalog;
  try {
    catalog = JSON.parse(document.getElementById('catalog-data')?.textContent ?? '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(catalog)) return [];

  const base = new URL(document.baseURI);
  const related = new Map();
  for (const entry of catalog) {
    if (typeof entry?.id !== 'string' || !entry.id.trim() || entry.id === 'frostberry-duo' || related.has(entry.id)) continue;
    const title = typeof entry.title === 'string' ? entry.title.trim() : '';
    const href = catalogUrl(entry.launch, base);
    if (!title || !href || href.split('#', 1)[0] === base.href.split('#', 1)[0]) continue;
    const genre = typeof entry.genre === 'string' ? entry.genre.trim() : '';
    const players = typeof entry.players === 'string' ? entry.players.trim() : '';
    related.set(entry.id, {
      id: entry.id, title, href, meta: [genreNames.get(genre.toLowerCase()) ?? genre, players].filter(Boolean).join(' · '),
      cover: catalogUrl(entry.cover, base, true),
    });
  }
  return [...related.values()];
}

function relatedCard(game) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.className = 'details-game';
  link.href = game.href;
  link.target = '_blank';
  link.rel = 'noopener';
  const recordLaunch = (event) => {
    if (isGameLaunchClick(event)) recordGameLaunch(game.id);
  };
  link.addEventListener('click', recordLaunch);
  link.addEventListener('auxclick', recordLaunch);

  if (game.cover) {
    const cover = document.createElement('img');
    cover.className = 'details-game-cover';
    cover.alt = '';
    cover.loading = 'lazy';
    cover.decoding = 'async';
    cover.src = game.cover;
    link.append(cover);
  }

  const caption = document.createElement('span');
  caption.className = 'details-game-caption';
  const title = document.createElement('strong');
  title.textContent = game.title;
  caption.append(title);
  if (game.meta) {
    const meta = document.createElement('span');
    meta.textContent = game.meta;
    caption.append(meta);
  }
  link.append(caption);
  item.append(link);
  return item;
}

export function mountDetails() {
  const section = document.getElementById('game-details');
  if (!section) return;

  const related = readRelatedGames();
  const bosses = levels.filter((level) => level.spawns.some((enemy) => enemy.kind === 'boss')).length;
  section.innerHTML = `
    <section class="details-story" aria-labelledby="details-story-title">
      <div class="details-story-copy">
        <h2 id="details-story-title" class="details-title">故事背景</h2>
        <p>霜潮一夜封住了雪枝果园，连枝头最后一颗果子也结了冰。小狐狸和雪兔循着冰霜的源头，穿过矿脉、海岸和云廊，把挡路的怪物冻成雪球。他们一路迎战各章首领，直至击败冰冠守卫，让春天重回果园。</p>
      </div>
      <dl class="details-facts">
        <div><dt>冒险规模</dt><dd>${chapters.length} 章 · ${levels.length} 层 · ${bosses} 场首领战</dd></div>
        <div><dt>游玩方式</dt><dd>单人闯关或本地双人同屏</dd></div>
        <div><dt>双人规则</dt><dd>共享关卡进度，各算分数和生命</dd></div>
      </dl>
    </section>
    <section class="details-related" aria-labelledby="details-related-title">
      <header class="details-related-header">
        <h2 id="details-related-title" class="details-title">推荐游戏</h2>
        <a class="details-library" href="platform.html" target="_blank" rel="noopener">前往游戏库</a>
      </header>
      ${related.length ? '<ul class="details-game-grid" role="list"></ul>' : '<p class="details-empty">游戏库暂时没有其他游戏。</p>'}
    </section>`;

  section.querySelector('.details-game-grid')?.append(...related.map(relatedCard));
}
