import {mountPageChrome} from '../../arcade-page.mjs';

const achievements = [
  {id: 'first-light', after: 1, title: '第一盏灯', description: '点亮任意一座航站的全部信标。'},
  {id: 'half-route', after: 3, title: '半程灯火', description: '完成六关中的任意三关。'},
  {id: 'full-route', after: 6, title: '群岛复航', description: '完成全部六关。'},
];

const lantern = window.lanternLoop;
const chrome = mountPageChrome({
  game: {
    id: 'lantern-loop',
    title: '灯塔回路',
    subtitle: 'LANTERN LOOP',
    icon: '◇',
    genre: 'puzzle',
    story: '海雾切断了群岛六座航站之间的信号。你从微光栈桥出发，转动导线，让电流绕过断开的支路与礁石，逐一恢复信标。主灯天台亮起后，船只才能沿着灯火重新通航。',
    facts: [
      ['关卡', '6 个手工关卡'],
      ['游玩方式', '单人 · 支持鼠标、触控和键盘'],
      ['解谜规则', '旋转导线，对齐端口并点亮全部信标'],
    ],
  },
  onPause: lantern.togglePause,
  achievements,
  fullscreenTarget: document.getElementById('lantern-console'),
  homeHref: '../../platform.html',
});

let connected = false;
lantern.connect(({paused, solved, completed, cue}) => {
  const unlocked = achievements.filter(item => completed >= item.after).map(item => item.id);
  if (connected) {
    chrome.update({paused, solved});
    for (const id of unlocked) chrome.unlockAchievement(id);
    if (cue) chrome.play(cue);
  } else {
    chrome.update({paused, solved, unlocked});
    connected = true;
  }
});
