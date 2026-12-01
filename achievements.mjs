const STORAGE_KEY = 'frostberry-achievements:v1';

function clearedStage(world) {
  return world.status === 'clear' || world.status === 'settlement' || world.status === 'won';
}

const achievements = [
  {
    id: 'first-roll',
    name: '雪地初滚',
    icon: '●',
    description: '踢出第一颗滚动雪球。',
    earned: world => Boolean(world.rolled),
  },
  {
    id: 'snow-step',
    name: '踩雪借步',
    icon: '↑',
    description: '成功落在一只冻住的小怪上。',
    earned: world => world.stepped || world.players?.some(player => player.onSnowball),
  },
  {
    id: 'bank-shot',
    name: '借墙掉头',
    icon: '↶',
    description: '让一颗滚动雪球撞墙反弹。',
    earned: world => Boolean(world.rebounded),
  },
  {
    id: 'one-ball',
    name: '一球全清',
    icon: '✹',
    description: '用同一颗雪球清掉一关里的所有敌人。',
    earned: world => clearedStage(world) && world.stageStats?.sweep,
  },
  {
    id: 'boss-clear',
    name: '破阵初捷',
    icon: '▲',
    description: '击败第一位首领。',
    earned: world => clearedStage(world) && world.level?.spawns?.some(enemy => enemy.kind === 'boss'),
  },
  {
    id: 'campaign-clear',
    name: '霜果大满贯',
    icon: '✦',
    description: '完成全部五章、五十关。',
    earned: world => world.status === 'won',
  },
];
const knownIds = new Set(achievements.map(achievement => achievement.id));

function readUnlocked() {
  try {
    const ids = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(ids) ? ids.filter(id => knownIds.has(id)) : [];
  } catch {
    return [];
  }
}

function saveUnlocked(ids) {
  try {
    // Preserve progress recorded from another open copy of the game.
    for (const id of readUnlocked()) ids.add(id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // Continue to show progress earned in this session.
  }
}

function card(achievement, unlocked) {
  const item = document.createElement('li');
  item.className = 'achievement-card';
  item.dataset.unlocked = String(unlocked);

  const icon = document.createElement('span');
  icon.className = 'achievement-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = achievement.icon;

  const details = document.createElement('div');
  const name = document.createElement('h3');
  name.textContent = achievement.name;
  const description = document.createElement('p');
  description.textContent = achievement.description;
  const status = document.createElement('small');
  status.textContent = unlocked ? '已解锁' : '未解锁';
  details.append(name, description, status);

  item.append(icon, details);
  return item;
}

export function mountAchievements({onOpen} = {}) {
  const button = document.getElementById('achievements-button');
  const dialog = document.getElementById('achievements-dialog');
  const list = document.getElementById('achievements-list');
  const progress = document.getElementById('achievements-progress');
  const toast = document.getElementById('achievement-toast');
  const unlocked = new Set(readUnlocked());
  let toastTimer;

  function refresh() {
    progress.textContent = '已解锁 ' + unlocked.size + ' / ' + achievements.length;
    list.replaceChildren(...achievements.map(achievement => card(achievement, unlocked.has(achievement.id))));
  }

  if (toast) toast.hidden = false;
  refresh();
  button.addEventListener('click', () => {
    if (dialog.open) return;
    for (const id of readUnlocked()) unlocked.add(id);
    refresh();
    onOpen?.();
    dialog.showModal();
  });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') event.stopPropagation();
  });

  function observe(world) {
    if (unlocked.size === achievements.length) return;
    const newlyEarned = achievements.filter(achievement => (
      !unlocked.has(achievement.id) && achievement.earned(world)
    ));
    if (newlyEarned.length === 0) return;

    for (const achievement of newlyEarned) unlocked.add(achievement.id);
    saveUnlocked(unlocked);
    refresh();

    if (!toast) return;
    const [first] = newlyEarned;
    toast.textContent = newlyEarned.length === 1
      ? '成就解锁 · ' + first.name
      : '解锁 ' + newlyEarned.length + ' 项成就';
    toast.dataset.visible = 'true';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.dataset.visible = 'false';
      toast.textContent = '';
    }, 3500);
  }

  return {observe};
}
