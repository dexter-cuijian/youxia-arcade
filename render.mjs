const WIDTH = 960;
const HEIGHT = 600;
const FLOOR = 550;
const INK = '#171830';

const THEMES = [
  { sky: '#14142e', horizon: '#473565', aurora: '#9f8be7', moon: '#ffe1aa', ridge: '#3d3a65', middle: '#302c54', near: '#231f43', snow: '#bdb9ff', ice: '#5b559d', dark: '#373568', deep: '#211e40', landmark: 'orchard' },
  { sky: '#10203c', horizon: '#2b5267', aurora: '#8effd5', moon: '#d8ffef', ridge: '#314f70', middle: '#26405f', near: '#1e2e4e', snow: '#bbf4ec', ice: '#3f8599', dark: '#2d5274', deep: '#162c4b', landmark: 'valley' },
  { sky: '#23182d', horizon: '#643956', aurora: '#ffadac', moon: '#ffc298', ridge: '#604365', middle: '#493551', near: '#322540', snow: '#f5c1d9', ice: '#8c537d', dark: '#613960', deep: '#3c2749', landmark: 'mine' },
  { sky: '#171532', horizon: '#51426d', aurora: '#b1e2f3', moon: '#f9edca', ridge: '#484777', middle: '#383963', near: '#292849', snow: '#c9ddff', ice: '#5c6fb0', dark: '#3a467f', deep: '#252b55', landmark: 'tower' },
  { sky: '#0d243b', horizon: '#2b5c70', aurora: '#79eed4', moon: '#e2fff0', ridge: '#325b76', middle: '#274658', near: '#1b344b', snow: '#b8f7ec', ice: '#4c8fa7', dark: '#2f577b', deep: '#1d3656', landmark: 'gallery' },
  { sky: '#20162f', horizon: '#62435f', aurora: '#dda9ed', moon: '#ffd8a8', ridge: '#5f4973', middle: '#493657', near: '#342744', snow: '#f4cdef', ice: '#8e619c', dark: '#5e3f76', deep: '#352748', landmark: 'crown' }
];

const WEATHER = {
  orchard: { count: 45, wind: 7, fall: 7, length: 0 },
  valley: { count: 39, wind: 4, fall: 6, length: 0 },
  mine: { count: 33, wind: 13, fall: 5, length: 0, color: '#f0bda0' },
  tower: { count: 49, wind: 23, fall: 10, length: 1 },
  gallery: { count: 47, wind: 31, fall: 7, length: 2 },
  crown: { count: 56, wind: 14, fall: 15, length: 0 }
};

const SCOUT = {
  1: { o: INK, s: '#813f62', c: '#ec695c', h: '#ff9a6a', l: '#ffcc91', f: '#fff0ca', e: '#a75355', n: '#38263f', p: '#82f5d6', b: '#396791' },
  2: { o: INK, s: '#266269', c: '#44bea9', h: '#75e3bd', l: '#baf1d3', f: '#fff0ca', e: '#bc796e', n: '#31263f', p: '#ffaf91', b: '#596b9f' }
};

const CORAL_SCOUT = [
  '..oo........oo..',
  '.ohco......ocoo.',
  '.olhco....occho.',
  '.oclhcooooohlco.',
  '..occhhhhhccco..',
  '..oschhhhhhcso..',
  '.osccllllllccso.',
  '.osclfllflfcso.',
  '.osclfnffnflcso.',
  '.osclffffeflcso.',
  '..osclffnflcso..',
  '...oschffhcso...',
  '..ooppcccppoo...',
  '.oosppppppcsoo..',
  '.oschbccchchso..',
  '.oschbpcccccso..',
  '.ooccbccccccoo..',
  '..oscccccccso...',
  '..oossssccsoo...',
  '..oboo...oobo...',
  '..oloo...ooolo..',
  '..oooo...ooooo..'
];

const MINT_SCOUT = [
  '....oo...oo.....',
  '...ohco.ohco....',
  '...olco.ohco....',
  '...olco.ocso....',
  '...ohcooocco....',
  '..oschhhhchso...',
  '..oscclllccso...',
  '.osclfffflccso..',
  '.osclnffnflcso..',
  '.osclefffflcso..',
  '..osclfnflcso...',
  '...osffffcso....',
  '..ooppcpcppoo...',
  '.ooscpppccssoo..',
  '.oschbcccchhso..',
  '.oschbpccchcso..',
  '.ooccbccccccoo..',
  '..oscccccccso...',
  '..oossccssooo...',
  '..oboo...oobo...',
  '..oloo...ooolo..',
  '..oooo...ooooo..'
];

const CREATURES = {
  moss: {
    palette: { o: '#191b33', s: '#473c66', c: '#786589', h: '#a187a2', m: '#5b9e86', l: '#9fd3a1', f: '#fff0b2', p: '#dd7c91' },
    art: [
      '......oo......', '..oo.omlo.oo..', '.ommoomloomlo.', '.omlomllomlo..',
      '..ommmlmmmo...', '..osshhhhso...', '.oschhhhhhso..', 'oschfhhfhhcso.',
      'oschfhhfhccsso', 'osccphhphcssso', '.oscccccscsso.', '.oosssssssooo.',
      '.osoo...oosso.', '.oooo...ooooo.'
    ]
  },
  bat: {
    palette: { o: '#1e1a34', s: '#5d3c78', c: '#a16ca8', h: '#c999c6', l: '#f9b1c7', f: '#fff3a9' },
    art: [
      'oo................oo', 'oso....oo..oo....oso', 'ocso..ohco.oco..osco',
      '.ocso.ohccocso.osco.', '.osccoohhhhcsoocso..', '..oscochhhhcoccso...',
      '...osccfhfcccso.....', '...ooschlhcosoo.....', '.....oscccoo........',
      '......oooo..........', '.......oo...........'
    ]
  },
  ram: {
    palette: { o: '#301f37', s: '#81516a', c: '#b16b70', h: '#db8b80', d: '#985949', m: '#d58a52', l: '#f6b979', f: '#fff3a9', p: '#f3a5a3' },
    art: [
      '..oooo.........', '.omlmdo........', 'omloolmo.ooo...', 'olo.oodooocho..',
      'omo.odohchchso.', '.olmdohhccccho.', '..ooohhhhfchcso', '..occhhchfchcso',
      '.oscccccpccccso', '.oscccccccccsso', '..ossscccsssso.', '..oossoooosoo..',
      '..odoo...oodo..', '..oooo...oooo..'
    ]
  },
  shell: {
    palette: { o: '#24182f', s: '#583650', c: '#94607a', h: '#c88c98', l: '#f6b8a1', b: '#635788', t: '#a59bc1', f: '#fff3ab' },
    art: [
      '......oooo........', '....oohhhhoo......', '...ohllllchho...oo',
      '..ohlhssschcho.ofo', '.ohlhshhhcchco.ofo', '.ohchshlscccco.oto',
      '.occhsscscccso.obo', '.oscccsscccsoootoo', '.oscccccccssoottoo',
      '..oscccsssoottfooo', '.oossssssootttooto', 'obbbbbbbttttttttoo',
      'oobtttttttttbbbbo.', '.ooooooooooooooo..'
    ]
  },
  spring: {
    palette: { o: '#251a37', s: '#63416d', c: '#ad72a1', h: '#d695b7', b: '#7b536e', f: '#ffcb77', l: '#fff1a5', t: '#efa76f' },
    art: [
      '...oo......oo...', '..olfo....oflo..', '...ooo....ooo...',
      '....obo..obo....', '....oocoooco....', '..ooschhhhcsoo..',
      '.oschhchhchhcso.', '.oschfchhcfhcso.', 'osccchhhhhcccso.',
      'osccohllllhocsso', '.oscotfffftocso.', '..ossottttosso..',
      '...oboobboobo...', '..oboo....oobo..', '..oooo....oooo..'
    ],
    leap: [
      '..oooo....oooo..', '.olfto....otflo.', '..ooboo..ooboo..',
      '....obo..obo....', '....oocoooco....', '..ooschhhhcsoo..',
      '.oschhchhchhcso.', '.oschfchhcfhcso.', 'osccchhhhhcccso.',
      'osccohllllhocsso', '.oscotfffftocso.', '..ossottttosso..',
      '..oboo....oobo..', '.oboo......oobo.', '..oo........oo..'
    ]
  },
  boss: {
    palette: { o: '#291d37', s: '#593864', c: '#99567c', h: '#c27296', d: '#936c86', m: '#d99570', l: '#ffe2a4', f: '#fff8b4', p: '#f4adc1' },
    art: [
      '..oo.....oo.....oo..', '.omlo...omlo...olmo.', '.omlo.omommoo..olmo.',
      '..ommoomooolooommo..', '..odmmddmmmdmmmdo...', '.odmdhhhhhhddmmdo...',
      '.osschhhhhhchsso....', 'osscchfhhfhcccsso...', 'osccchfhhfhccccsso..',
      'osccchhhhhhhhcccsso.', 'ochccchphphcccchcsso', 'ohhcccchhhcccccchcso',
      '.ohcccssscccscchcso.', '.osccssssscccccsso..', '..occssoossccccso...',
      '...ossso.ossccso....', '...odmso.osdomo.....', '...ooooo.oooooo.....'
    ]
  }
};

const FROST_WRAITH = {
  palette: {
    o: '#27264b', s: '#3e3d6b', c: '#718fbc', h: '#a9d5eb',
    l: '#ecfbff', f: '#ffb3cf', m: '#c77ba9',
  },
  art: [
    '..........oo......', '........oohho.....', '......ooohllhoo...',
    '.....ochhllllhco..', '...oocchhhllhhcco.', '..ochhhhccccchhho.',
    '.ochhccossssohhho.', '.ohhcossssssoocho.', '.ohhcosfssfsoocoo.',
    '.ohhcossssssooco..', '..occhosmsoooco...', '..oocchhhhcccoo...',
    '.occcchhhhccoo....', 'ochcchcccoooo.....', 'ohhcoocoo.........',
    'ocoo...oo.........', '.o......o.........',
  ],
};

const BOSSES = {
  root: {
    accent: '#ffbf89', glow: '#e99d73',
    palette: { o: '#202237', s: '#514455', b: '#796051', c: '#a88364', h: '#c8a97d', m: '#658776', f: '#a2b899', i: '#e5f2c7', l: '#fff1ab', k: '#da8863' },
    art: [
      '.......oo...oo......oo........', '......ofo...oo.....oifo...oo..',
      '..oo..ofmooofmoo..oiifoo..ofo.', '..ofo..ofmmmfmfo.oiifmmo.ofo..',
      '...ofmoofmmfffoooifmmmfoofo...', '....ofoofffifmmfoffmfmmofoo...',
      '.....omfffiifmmmffmmffmfoo....', '.....obmmmmhccmffmmmmmcbo.....',
      '....obbhhcccccmmccchcccbso....', '....obchbccssccccsccchccboso..',
      '...obsbcbsbklcccklbccccccbsso.', '..obsbcsbsbhccchhccbccbcccbso.',
      '.obsbsbbcccchhhcccbbcbbccbbso.', 'obbsbcccbccbhhccbbccbbbcbbbsso',
      'obshcccbbccbccbbccccbbbbbbsso.', '.osbbbbbssbchhcbbsbbssssbsso..',
      '..oosssoosbbcbbssooosbbsso....', '....osboosbbcbsso...obsso.....',
      '...obsboobbsbbso....obsbo.....', '..obsbo.osbsbsso...obbsso.....',
      '..oooo...oooooo....oooooo.....'
    ]
  },
  ore: {
    accent: '#f4b97a', glow: '#ec955f',
    palette: { o: '#242039', s: '#614255', b: '#815467', c: '#aa705e', h: '#d6936e', k: '#ecaf80', t: '#718c86', m: '#45717b', l: '#ffe7a0', f: '#fff4c5' },
    art: [
      '.......ooooooo.......', '......ohkkhhcso......',
      '......ohkkhhcso......', '.....ooockhboooo.....',
      '....ochkhhcccbcbo....', '...ochhhhhhccccbso...',
      '...ochhkcckchhccso...', '...ochflcclfhcccso...',
      '...occhhcchhcbbcso...', '..oochcccccccccbso...',
      '.otocchhkcccbccbsoo..', 'ocmocchkkhcccksotmo..',
      'ocmochhkbobkhcsoctmo.', 'ocmobhkbofokccsoccmo.',
      'ommoohhbofohcssoommo.', 'ommoohhboboocssoommo.',
      'ommsohckhcccbssommmso', 'ottooohhkkhccbsootmso',
      '.oo...obsbssso...ooo.', '......obsoooso.......',
      '.....otmo..otmo......', '....octmo..octmo.....',
      '....ocmmo..ocmmo.....', '...ochmmo..ochmmo....',
      '...oooooo..oooooo....'
    ]
  },
  beacon: {
    accent: '#aef4df', glow: '#7ddcca',
    palette: { o: '#192640', s: '#424568', b: '#6c6695', c: '#9993b6', h: '#bcd0d8', t: '#526f88', k: '#549d9e', m: '#79d7c0', l: '#c5fae2', f: '#fff8c9' },
    art: [
      '.........oo.........', '........omlo........',
      '.........oo.........', '........otto........',
      '......oooccooo......', '.....ochcccccso.....',
      '....ochhhhchccso....', '...occcccccccccso...',
      '..ooooottttooooooo..', '..ocokmmmmmmmocso...',
      '...ookmmmmmmmoo.....', '...ookmlmlmlloo.....',
      '...ooklflflfmoo.....', '..ocokmmllmllocso...',
      '..ocokmmmmmmhocso...', '..ocookkmmmkoocso...',
      '...oocchhhcccooo....', '....ooccchccsoo.....',
      '.....occccco........', '......ockko.........',
      '....ooomkmooo.......', '...otcomkmocto......',
      '..otmoommmoooho.....', '..ooo..omo..ooo.....',
      '........oo..........'
    ]
  },
  aurora: {
    accent: '#e7adff', glow: '#bda6ff',
    palette: { o: '#242142', s: '#55507d', b: '#81669e', c: '#9a83bb', h: '#c6a7dc', t: '#57858d', m: '#75b6b1', l: '#a9e5d8', f: '#fff4cd' },
    art: [
      '..oooo.......................oooo..', '.ohhboo.....................oobhco.',
      'ohhhbboo...................oobbhhco', 'ohchcbcoo.................oocbchcco',
      'ochcccbcoo...............oocbccccso', 'ostcchcbcoo.....oo......oocbcchctso',
      'osttcchcbcooo..obco...ooocbcchcttso', '.osmtcchccbcbooocboooocbcchcctmso.',
      '..oslmtcchcccbbbbobbbccchcctmlso..', '...oslmtcccchhhhhhchhcccctmlso....',
      '....osmmtcchchhhhhhchccctmmsso....', '.....oossmccccfhchfcccmmsssso.....',
      '.......ooosccchhhhcccssooo........', '.........ooscccllcccssoo..........',
      '....oo.....oosmmmmmsoo............', '...osto..oosstmmmmtso.............',
      '...osooosmmtssoooooo..............', '....oosssoooo.....................',
      '......ooo.........................'
    ]
  },
  crown: { ...CREATURES.boss, accent: '#ffd3a2', glow: '#f695a7' }
};

const MIRROR_SHIELD = [
  '.ooo....', 'oohhoo..', 'othhhoo.', 'otlhlho.',
  'otcllwho', 'otsclwho', 'ocscclho', 'ocssclho',
  'ocssclho', 'ocsclhho', 'otsclho.', 'otclho..',
  'otlho...', 'ooo.....'
];
const SHIELD_PALETTE = { o: '#291d39', s: '#825380', c: '#ae7094', t: '#cb8aa5', h: '#ffcf8d', l: '#ffe2a5', w: '#fff8ca' };
const POTION_GLASS = { o: '#221b35', h: '#f0bc86', c: '#a97b7e', s: '#49476f' };

const POTIONS = {
  swift: {
    palette: { ...POTION_GLASS, m: '#3d8f77', g: '#9affc5', l: '#ecffd3' },
    art: [
      '...oooo...', '..ohhco...', '..ooooo...', '...omo....',
      '..oomoo...', '.ommmmo...', '.ommmsso..', 'omggggmso.',
      'omglggmso.', 'omllllmso.', 'omgglgmso.', '.omggmso..',
      '..ossso...', '...ooo....'
    ]
  },
  frost: {
    palette: { ...POTION_GLASS, m: '#437ca6', g: '#9beaff', l: '#f0ffff' },
    art: [
      '...oooo...', '..ohhco...', '..ooooo...', '...omo....',
      '..oomoo...', '.ommmmmo..', 'ommmmmsoo.', 'omggggmso.',
      'omgglgmso.', 'omglllmso.', 'omgglgmso.', '.omggmso..',
      '..ossso...', '...ooo....'
    ]
  },
  reach: {
    palette: { ...POTION_GLASS, m: '#945292', g: '#ffaaef', l: '#fff0fe' },
    art: [
      '...oooo...', '..ohhco...', '..ooooo...', '...omo....',
      '..oomoo...', '..ommso...', '.ommmmsso.', 'omggggmso.',
      'omglglmsso', 'omglllmso.', 'omglglmso.', '.omggmso..',
      '..ossso...', '...ooo....'
    ]
  }
};

const DUO_REWARDS = {
  'coop-crystal': {
    palette: { o: INK, l: '#aaf7d1', m: '#57d1b4', d: '#47969b',
      a: '#fff1b1', p: '#ffad76', c: '#ffca93', s: '#c57278', t: '#d4a989', f: '#fff6dc' },
    art: [
      '...oo..........', '..olmo....oo...', '.ollmdo..oapo..',
      '.olmmdo.oapcso.', 'olmmddoooappso.', '.ommdotfopppso.',
      '.oddotfooppsso.', '..oootfo.opso..', '.....oo..osso..',
      '..........oo...'
    ],
    width: 30, height: 20, gleam: '#d9ffeb'
  },
  'assist-heart': {
    palette: { o: INK, h: '#ff8aa0', l: '#ffd4bc', c: '#e46380',
      s: '#b75079', n: '#2e8888', g: '#5ce4c7', f: '#effff5' },
    art: [
      '..........ooooo.', '..ooo..ooongggno', '.olhhoohhongfgno',
      'ohllhhchhonfffno', 'ohhhhhcshongfgno', 'ohhhhcshhongggno',
      '.ohhhcshhhooooo.', '..ohhhhhsso.....',
      '...ohhhcso......', '....ohcso.......', '.....ohso.......',
      '......oo........'
    ],
    width: 32, height: 24, gleam: '#effff5'
  }
};

const sceneCache = new WeakMap();
const spriteCache = new WeakMap();

function canvasLayer(ctx, width, height) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(width, height);
  const layer = ctx.canvas.ownerDocument?.createElement('canvas');
  if (layer) {
    layer.width = width;
    layer.height = height;
  }
  return layer;
}

function box(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function shape(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}

function texture(index) {
  return ((Math.imul(index + 113, 1597334677) ^ Math.imul(index + 389, 3812015801)) >>> 0) / 4294967296;
}

function pixels(ctx, art, palette, width, height) {
  const columns = Math.max(...art.map(row => row.length));
  for (const [y, row] of art.entries()) {
    for (let x = 0; x < row.length; x++) {
      const color = palette[row[x]];
      if (color) {
        const left = Math.round(x * width / columns);
        const top = Math.round(y * height / art.length);
        box(ctx, color, left, top, Math.round((x + 1) * width / columns) - left, Math.round((y + 1) * height / art.length) - top);
      }
    }
  }
}

function sprite(ctx, art, palette, width, height) {
  let sizes = spriteCache.get(art);
  if (!sizes) {
    sizes = new Map();
    spriteCache.set(art, sizes);
  }
  const key = width * 1024 + height;
  if (!sizes.has(key)) {
    const layer = canvasLayer(ctx, width, height);
    if (layer) {
      pixels(layer.getContext('2d'), art, palette, width, height);
      sizes.set(key, layer);
    }
  }
  const layer = sizes.get(key);
  if (layer) ctx.drawImage(layer, 0, 0);
  else pixels(ctx, art, palette, width, height);
}

function circlePixels(ctx, x, y, radius, step, color) {
  for (let row = -radius; row <= radius; row += step) {
    const halfWidth = Math.max(step, Math.round(Math.sqrt(Math.max(0, radius * radius - row * row)) / step) * step);
    box(ctx, color, x - halfWidth, y + row, halfWidth * 2, step);
  }
}

function backdrop(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR);
  sky.addColorStop(0, t.sky);
  sky.addColorStop(0.79, t.horizon);
  sky.addColorStop(1, t.near);
  box(ctx, sky, 0, 0, WIDTH, HEIGHT);

  for (let i = 0; i < 122; i++) {
    const x = Math.round(texture(i * 37) * 478) * 2 + 2;
    const y = Math.round(texture(i * 59 + 8) * 158) * 2 + 2;
    ctx.globalAlpha = 0.15 + texture(i * 21) * 0.45;
    box(ctx, i % 5 === 0 ? t.moon : t.snow, x, y, i % 7 === 0 ? 3 : 2, 2);
  }
  ctx.globalAlpha = 0.45;
  for (const [x, y] of [[156, 84], [482, 67], [642, 151], [823, 79], [365, 132], [69, 159]]) {
    box(ctx, t.snow, x - 4, y, 10, 2);
    box(ctx, t.snow, x, y - 4, 2, 10);
  }

  const moonX = { orchard: 698, valley: 243, mine: 732, tower: 670, gallery: 283, crown: 505 }[t.landmark];
  const moonY = 117;
  const moonGlow = ctx.createRadialGradient(moonX, moonY, 14, moonX, moonY, 122);
  moonGlow.addColorStop(0, t.moon);
  moonGlow.addColorStop(1, t.moon + '00');
  ctx.globalAlpha = 0.19;
  box(ctx, moonGlow, moonX - 125, moonY - 125, 250, 250);
  ctx.globalAlpha = 0.76;
  circlePixels(ctx, moonX, moonY, 42, 3, t.moon);
  ctx.globalAlpha = 0.23;
  circlePixels(ctx, moonX - 11, moonY - 10, 9, 3, t.horizon);
  circlePixels(ctx, moonX + 13, moonY + 12, 12, 3, t.horizon);
  box(ctx, t.horizon, moonX - 25, moonY + 10, 8, 3);
  box(ctx, t.horizon, moonX - 17, moonY + 13, 10, 3);
  box(ctx, t.horizon, moonX + 19, moonY - 20, 8, 3);
  if (t.landmark === 'crown') {
    ctx.globalAlpha = 0.88;
    circlePixels(ctx, moonX + 8, moonY - 4, 38, 3, t.sky);
  }
  ctx.globalAlpha = 1;

  for (let x = 0; x < WIDTH; x += 4) {
    const base = 148 + Math.sin(x * 0.006 + 1.7) * 41 + Math.sin(x * 0.011) * 16;
    const height = 18 + (0.5 + Math.sin(x * 0.019 + 1.2) * 0.5) * 33;
    const veil = ctx.createLinearGradient(0, base, 0, base + height);
    veil.addColorStop(0, t.aurora + '00');
    veil.addColorStop(0.77, t.aurora + '29');
    veil.addColorStop(1, t.aurora + '00');
    box(ctx, veil, x, base, 4, height);
  }

  mountainRange(ctx, t, [[0, 333], [76, 289], [138, 306], [270, 221], [304, 260], [333, 254], [442, 324], [517, 314], [640, 250], [677, 264], [745, 230], [781, 265], [860, 308], [960, 276]], t.ridge, true);
  mountainRange(ctx, t, [[0, 366], [115, 332], [219, 384], [317, 343], [367, 353], [440, 304], [533, 369], [629, 329], [734, 388], [845, 322], [960, 353]], t.middle, false);
  landmarks(ctx, t);
  mountainRange(ctx, t, [[0, 436], [108, 457], [193, 443], [295, 480], [372, 455], [514, 475], [602, 442], [675, 463], [762, 435], [875, 458], [960, 420]], t.near, false);

  for (let i = 0; i < 57; i++) {
    const x = texture(i * 99 + 4) * WIDTH;
    const y = 478 + texture(i * 44) * 66;
    ctx.globalAlpha = 0.12 + texture(i * 51 + 2) * 0.2;
    const length = 4 + texture(i * 79) * 22;
    box(ctx, t.ridge, x, y, length, 2);
  }
  ctx.globalAlpha = 1;
  belowGround(ctx, t);
}

function mountainRange(ctx, t, points, color, snow) {
  for (let i = 0; i < points.length - 1; i++) {
    const [leftX, leftY] = points[i];
    const [rightX, rightY] = points[i + 1];
    for (let x = leftX; x < rightX; x += 3) {
      const progress = (x - leftX) / (rightX - leftX);
      const y = Math.round((leftY + (rightY - leftY) * progress + 4 * Math.sin(progress * Math.PI * 2)) / 3) * 3;
      box(ctx, color, x, y, Math.min(3, rightX - x), FLOOR - y);
      if (snow && y < 300) {
        ctx.globalAlpha = 0.1 + (300 - y) * 0.002;
        const depth = y < 280 ? 5 + 11 * Math.sin(progress * Math.PI) ** 2 : 2;
        box(ctx, t.snow, x, y, 3, depth);
        ctx.globalAlpha = 1;
      }
    }
  }
}

function landmarks(ctx, t) {
  const grove = [32, 81, 146, 216, 307, 363, 479, 535, 611, 715, 793, 862, 907, 946];
  for (const [i, x] of grove.entries()) {
    const base = 471 + (i % 3) * 12;
    const height = 34 + texture(i * 39 + 12) * 91;
    switch (t.landmark) {
      case 'orchard':
        orchardTree(ctx, t, x, base, height, i);
        break;
      case 'gallery':
        crystal(ctx, t, x, base, height, i);
        break;
      case 'valley':
        if (i % 3 === 0) valleyLantern(ctx, t, x, base, height);
        else pine(ctx, t, x, base, height * 0.75);
        break;
      default:
        pine(ctx, t, x, base, height * 0.54);
    }
  }

  if (t.landmark === 'mine') mine(ctx, t);
  if (t.landmark === 'tower') lighthouse(ctx, t);
  if (t.landmark === 'crown') fortress(ctx, t);
}

function orchardTree(ctx, t, x, bottom, height, index) {
  const trunk = Math.max(5, Math.round(height * 0.07));
  box(ctx, t.near, x - 3, bottom - height * 0.92, trunk, height * 0.92);
  for (const [side, tier] of [[-1, 0], [1, 1], [-1, 2], [1, 3], [1, 4]]) {
    const start = bottom - height * (0.3 + tier * 0.12);
    const length = height * (0.33 - tier * 0.026);
    for (let i = 0; i < length; i += 3) {
      const rise = Math.round(i * (0.48 + tier * 0.04) / 3) * 3;
      box(ctx, t.near, x + side * i - 2, start - rise, 5, Math.max(3, 8 - i * 0.14));
      if (i > length / 2) box(ctx, t.near, x + side * i, start - rise - 6, 3, 7);
      if (i % 9 === 0 && (tier + index) % 2 === 0) {
        ctx.globalAlpha = 0.42;
        box(ctx, '#ff997e', x + side * i + 1, start - rise + 6, 3, 3);
        ctx.globalAlpha = 1;
      }
    }
  }
}

function pine(ctx, t, x, bottom, height) {
  box(ctx, t.near, x - 3, bottom - height + 7, 6, height);
  for (let row = 0; row < 4; row++) {
    const top = bottom - height + row * height * 0.18;
    const length = height * (0.4 + row * 0.03);
    for (let y = 0; y < length; y += 3) {
      const halfWidth = Math.max(2, Math.round(y * 0.45 / 2) * 2);
      box(ctx, t.near, x - halfWidth, top + y, halfWidth * 2, 3);
      if (y % 9 === 0) {
        ctx.globalAlpha = 0.17;
        box(ctx, t.snow, x - halfWidth, top + y, 4, 2);
        ctx.globalAlpha = 1;
      }
    }
  }
}

function crystal(ctx, t, x, bottom, height, index) {
  const width = Math.max(9, Math.round(height * 0.2));
  const slope = index % 2 === 0 ? -1 : 1;
  for (const [offset, scale] of [[-width, 0.56], [width * 0.75, 0.66], [0, 1]]) {
    const left = x + offset;
    const tipX = left + slope * width * scale * 0.65;
    const tipY = bottom - height * scale;
    shape(ctx, t.near, [[left - width * scale, bottom], [left - width * scale, tipY + 23 * scale], [tipX, tipY], [left + width * scale, tipY + 29 * scale], [left + width * scale, bottom]]);
    shape(ctx, t.middle, [[left + 1, bottom], [tipX, tipY], [left + width * scale, tipY + 29 * scale], [left + width * scale, bottom]]);
    ctx.globalAlpha = 0.25;
    box(ctx, t.snow, tipX, tipY + 1, 3, 11 * scale);
    ctx.globalAlpha = 1;
  }
}

function valleyLantern(ctx, t, x, bottom, height) {
  const top = bottom - height;
  box(ctx, t.near, x, top + 3, 5, height);
  box(ctx, t.near, x - 3, top, 29, 5);
  box(ctx, t.near, x + 20, top + 4, 3, 11);
  box(ctx, t.near, x + 14, top + 13, 14, 16);
  ctx.globalAlpha = 0.31;
  circlePixels(ctx, x + 21, top + 20, 12, 2, '#4eb7a7');
  ctx.globalAlpha = 0.72;
  box(ctx, '#89c8b3', x + 16, top + 15, 10, 11);
  box(ctx, '#d3e1ba', x + 19, top + 17, 5, 6);
  ctx.globalAlpha = 1;
}

function mine(ctx, t) {
  const horizon = [[72, 407], [229, 395], [394, 431], [568, 413], [739, 395], [914, 435]];
  for (const [i, [x, y]] of horizon.entries()) {
    box(ctx, t.near, x - 4, y, 8, 111);
    box(ctx, t.near, x + 33, y, 8, 111);
    box(ctx, t.near, x - 9, y, 54, 7);
    box(ctx, t.ridge, x - 7, y - 2, 50, 3);
    if (i === horizon.length - 1) break;
    const [nextX, nextY] = horizon[i + 1];
    for (let dx = 0; dx < nextX - x; dx += 4) {
      const rise = (nextY - y) * dx / (nextX - x);
      const sag = Math.sin(dx / (nextX - x) * Math.PI) * 18;
      box(ctx, t.near, x + dx, y + rise + sag + 8, 5, 4);
    }
  }
  box(ctx, t.near, 581, 359, 34, 6);
  box(ctx, t.near, 585, 359, 5, 59);
  box(ctx, t.near, 607, 359, 5, 59);
  box(ctx, t.near, 597, 365, 3, 8);
  box(ctx, '#a46777', 592, 373, 13, 8);
  box(ctx, '#b98982', 590, 380, 17, 3);
}

function lighthouse(ctx, t) {
  const x = 728;
  const y = 290;
  shape(ctx, '#c5e8f519', [[x - 16, y + 21], [0, y - 31], [0, y + 96], [x - 16, y + 30]]);
  shape(ctx, '#d6f0ff16', [[x + 16, y + 21], [960, y + 52], [960, y + 103], [x + 16, y + 30]]);
  shape(ctx, t.near, [[x - 25, y + 207], [x - 13, y + 36], [x + 13, y + 36], [x + 25, y + 207]]);
  for (let stripe = 0; stripe < 3; stripe++) {
    const width = 14 + stripe * 3;
    box(ctx, t.ridge, x - width, y + 65 + stripe * 43, width * 2, 9);
  }
  box(ctx, t.near, x - 22, y + 19, 44, 23);
  box(ctx, t.dark, x - 26, y + 36, 52, 6);
  shape(ctx, t.near, [[x - 26, y + 20], [x, y], [x + 26, y + 20]]);
  box(ctx, '#dfcdf3', x - 14, y + 22, 28, 10);
  for (const dx of [-12, 0, 11]) box(ctx, t.middle, x + dx, y + 22, 2, 10);
  box(ctx, t.near, x - 1, y - 18, 2, 20);
  box(ctx, t.moon, x - 2, y - 18, 4, 3);
}

function fortress(ctx, t) {
  const x = 505;
  const y = 252;
  box(ctx, t.near, x - 79, y + 127, 158, 116);
  box(ctx, t.middle, x - 30, y + 78, 60, 121);
  box(ctx, t.near, x - 6, y + 45, 12, 62);
  box(ctx, t.near, x - 3, y + 4, 6, 65);
  shape(ctx, t.near, [[x - 36, y + 84], [x, y + 44], [x + 36, y + 84]]);
  for (const side of [-1, 1]) {
    const sideX = x + side * 59;
    box(ctx, t.middle, sideX - 13, y + 126, 26, 102);
    shape(ctx, t.near, [[sideX - 18, y + 127], [sideX, y + 99], [sideX + 18, y + 127]]);
    ctx.globalAlpha = 0.38;
    box(ctx, t.moon, sideX - 2, y + 144, 4, 13);
    ctx.globalAlpha = 1;
  }
  ctx.globalAlpha = 0.63;
  shape(ctx, t.moon, [[x, y + 87], [x + 6, y + 96], [x, y + 105], [x - 6, y + 96]]);
  for (let z = 0; z < 3; z++) box(ctx, t.moon, x - 3, y + 120 + z * 20, 6, 11);
  ctx.globalAlpha = 1;
}

function belowGround(ctx, t) {
  box(ctx, t.deep, 0, FLOOR, WIDTH, HEIGHT - FLOOR);
  for (let x = 0; x < WIDTH; x += 31) {
    const seed = x * 3;
    const bottom = 581 + texture(seed + 73) * 22;
    shape(ctx, t.dark, [[x + 1, FLOOR + 6], [x + 27, FLOOR + 5], [x + 22, bottom - 13], [x + 13, bottom], [x + 7, bottom - 5]]);
    ctx.globalAlpha = 0.54;
    shape(ctx, t.ice, [[x + 4, FLOOR + 6], [x + 15, FLOOR + 11], [x + 13, bottom - 4], [x + 7, bottom - 5]]);
    ctx.globalAlpha = 1;
  }
  box(ctx, t.deep, 0, 594, WIDTH, 6);
}

function solidShelf(ctx, x1, x2, y, t) {
  shape(ctx, INK, [[x1 - 2, y + 8], [x2 + 2, y + 8], [x2, y + 21], [x2 - 12, y + 32],
    [x1 + 15, y + 32], [x1 + 5, y + 28], [x1 - 2, y + 19]]);
  shape(ctx, t.dark, [[x1, y + 9], [x2, y + 9], [x2 - 3, y + 20], [x2 - 13, y + 29],
    [x1 + 16, y + 29], [x1 + 7, y + 25], [x1, y + 17]]);
  for (let x = x1 + 7; x < x2 - 22; x += 27) {
    const faceWidth = Math.min(24, x2 - x - 10);
    const cut = 19 + Math.floor(texture(x + y) * 8);
    ctx.globalAlpha = 0.7;
    shape(ctx, t.ice, [[x, y + 11], [x + faceWidth, y + 11], [x + faceWidth - 7, y + cut],
      [x + 6, y + cut + 2], [x + 2, y + 21]]);
    box(ctx, t.snow, x + 3, y + 15, Math.min(7, faceWidth - 4), 2);
    ctx.globalAlpha = 1;
  }
}

function platform(ctx, { x1, x2, y, thick }, t) {
  const width = x2 - x1;
  const isFloor = y === FLOOR && width > 700;
  const isShelf = thick && !isFloor;
  if (isShelf) solidShelf(ctx, x1, x2, y, t);
  box(ctx, INK, x1 - 3, y - 3, width + 6, 17);
  box(ctx, t.dark, x1 - 2, y + 1, width + 4, 13);
  box(ctx, t.ice, x1, y + 3, width, 6);
  box(ctx, t.snow, x1, y - 2, width, 4);
  box(ctx, '#edf3ff', x1 + 3, y - 2, width - 6, 2);
  for (let dx = 5; dx < width - 3; dx += 13) {
    const seed = x1 * 9 + y * 10 + dx;
    const length = Math.min(width - dx, 4 + texture(seed) * 7);
    box(ctx, t.snow, x1 + dx, y + 2, length, 2);
    if (!isShelf && texture(seed + 66) > 0.27) {
      const stem = 2 + Math.floor(texture(seed + 50) * 6) * 2;
      const stemX = x1 + dx + 3;
      box(ctx, t.dark, stemX, y + 13, 5, stem);
      box(ctx, t.ice, stemX, y + 12, 3, stem);
      box(ctx, t.snow, stemX, y + 12, 2, 2);
    }
    if (texture(seed + 222) > 0.53) box(ctx, t.dark, x1 + dx, y + 7, length, 2);
  }
  for (const x of [x1 + 2, x2 - 5]) {
    box(ctx, t.snow, x, y + 2, 3, 3);
    box(ctx, t.dark, x, y + 11, 3, 2);
  }
  if (isFloor) {
    for (let x = 40; x < 930; x += 54) {
      box(ctx, t.dark, x, y + 21, 28, 8);
      box(ctx, t.ice, x + 2, y + 19, 24, 2);
      box(ctx, t.deep, x + 5, y + 23, 18, 4);
    }
  }
}

function arena(ctx, level) {
  const theme = ((level.theme ?? 0) % THEMES.length + THEMES.length) % THEMES.length;
  const t = THEMES[theme];
  if (!sceneCache.has(level)) {
    const layer = canvasLayer(ctx, WIDTH, HEIGHT);
    if (layer) {
      const surface = layer.getContext('2d');
      backdrop(surface, t);
      for (const slab of level.platforms) platform(surface, slab, t);
      sceneCache.set(level, layer);
    }
  }
  const background = sceneCache.get(level);
  if (background) {
    ctx.drawImage(background, 0, 0, WIDTH, HEIGHT);
  } else {
    backdrop(ctx, t);
    for (const slab of level.platforms) platform(ctx, slab, t);
  }
  return t;
}

function snowfall(ctx, t, time) {
  const { count, wind, fall, length, color = t.snow } = WEATHER[t.landmark];
  for (let i = 0; i < count; i++) {
    const x = (texture(i * 123) * WIDTH + 70 + i * 4 - time * (wind + i % 13)) % WIDTH;
    const y = (texture(i * 75 + 2) * HEIGHT + time * (fall + i % 11)) % HEIGHT;
    const size = i % 9 === 0 ? 3 : 2;
    ctx.globalAlpha = 0.12 + texture(i * 456 + 9) * 0.28;
    box(ctx, color, (x + WIDTH) % WIDTH, y, size + length, size);
  }
  ctx.globalAlpha = 1;
}

function scout(ctx, x, y, scale, id, time, face, moving, jumping, attack) {
  const palette = SCOUT[id] ?? SCOUT[1];
  const art = id === 2 ? MINT_SCOUT : CORAL_SCOUT;
  const stride = Math.floor(time * 12) % 2 === 0;
  const step = moving && stride ? -2 : 0;
  const lift = jumping ? -2 : step;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale * face, scale);
  const flutter = Math.round(Math.sin(time * 8) * 2);
  box(ctx, INK, -21, -20 + lift + flutter, 14, 7);
  box(ctx, palette.p, -19, -18 + lift + flutter, 12, 3);
  box(ctx, palette.p, -23, -16 + lift + flutter, 4, 2);
  ctx.translate(-16, -44 + lift);
  sprite(ctx, art, palette, 32, 44);
  if (step && !jumping) {
    box(ctx, INK, 1, 41, 9, 5);
    box(ctx, palette.b, 3, 41, 5, 3);
  }
  if (attack) {
    box(ctx, INK, 24, 25, 11, 9);
    box(ctx, palette.h, 25, 26, 8, 6);
    box(ctx, palette.f, 32, 27, 4, 4);
  }
  ctx.restore();
}

export function drawMascot(ctx, x, y, scale = 1, playerNumber = 1, time = 0) {
  scout(ctx, x, y, scale, playerNumber, time, playerNumber === 2 ? -1 : 1, false, false, false);
}

function glint(ctx, x, y, color) {
  box(ctx, color, x - 2, y, 5, 1);
  box(ctx, color, x, y - 2, 1, 5);
}

function potionEffects(ctx, p, time, x = p.x, y = p.y) {
  const facing = p.face || 1;
  if (p.effects.swift > 0 && Math.abs(p.vx) > 10) {
    const offset = Math.floor(time * 24) % 5;
    box(ctx, POTIONS.swift.palette.g, x - facing * (30 + offset) - 5, y - 12, 10, 2);
    box(ctx, '#9affc58c', x - facing * (25 + offset) - 4, y - 7, 7, 2);
  }
  if (p.effects.frost > 0) {
    const offset = Math.floor(time * 9) % 6;
    glint(ctx, x + facing * 17, y - 26 - offset, POTIONS.frost.palette.g);
  }
  if (p.effects.reach > 0) {
    const offset = Math.floor(time * 10) % 4;
    glint(ctx, x + facing * (20 + offset), y - 18, POTIONS.reach.palette.g);
  }
  if (p.effects.guard > 0) {
    const arc = '#9ef3ca';
    box(ctx, '#498a87', x - 22, y - 32, 2, 22);
    box(ctx, '#498a87', x + 20, y - 32, 2, 22);
    for (const side of [-1, 1]) {
      const edge = x + side * 21;
      box(ctx, arc, edge - 1, y - 29, 2, 7);
      box(ctx, arc, edge - 1, y - 15, 2, 4);
      box(ctx, arc, edge - 2 * side - 1, y - 34, 2, 5);
    }
    const side = Math.floor(time * 4) % 2 === 0 ? -1 : 1;
    glint(ctx, x + side * 22, y - 31, '#f5ffcf');
  }
}

function player(ctx, p, time) {
  if (p.invuln > 0 && Math.floor(time * 19) % 2) ctx.globalAlpha = 0.42;
  if (p.grounded) box(ctx, '#16182a88', p.x - 12, p.y + 2, 24, 3);
  if (p.effects) potionEffects(ctx, p, time);
  scout(ctx, p.x, p.y, 1, p.id, time, p.face || 1, Math.abs(p.vx) > 10, !p.grounded, p.attackPose > 0);
  ctx.globalAlpha = 1;
}

function ballRider(ctx, p, ball, time, side) {
  const x = ball.x + side * ball.r * 0.56;
  const y = ball.y - ball.r * (side ? 1.72 : 1.9);
  const direction = Math.sign(ball.vx) || p.face || 1;
  ctx.save();
  if (p.invuln > 0 && Math.floor(time * 19) % 2) ctx.globalAlpha = 0.72;
  if (p.effects) potionEffects(ctx, p, time, x, y);
  ctx.translate(Math.round(x), Math.round(y));
  ctx.transform(1, 0, -direction * 0.13, 0.89, 0, 0);
  scout(ctx, 0, 0, side ? 0.67 : 0.85, p.id, time, direction, false, false, p.attackPose > 0);
  ctx.restore();
}

function mirrorShield(ctx, w, h, flash) {
  const left = Math.round(w * 0.64);
  const top = Math.round(h * 0.14);
  const width = Math.round(w * 0.41);
  const height = Math.round(h * 0.83);
  ctx.save();
  ctx.translate(left, top);
  sprite(ctx, MIRROR_SHIELD, SHIELD_PALETTE, width, height);
  if (flash > 0) {
    box(ctx, '#fffbe1', width - 3, height * 0.30, 2, height * 0.39);
    glint(ctx, width + 1, height * 0.41, '#fffbe1');
  }
  ctx.restore();
}

function bossAction(ctx, e, creature, x, y, w, h, time) {
  const moving = e.charge > 0 || e.bossMove === 'attack';
  const rage = e.variant === 'crown' && e.maxHp > 0 && e.hp <= e.maxHp / 2;
  const color = rage ? '#ff9b9f' : creature.accent;
  const flicker = Math.floor(time * 12) % 3;
  if (e.windup > 0 || e.bossMove === 'windup') {
    const spread = 8 + flicker * 3;
    box(ctx, '#231e38', x - 9, y - h - 21, 18, 18);
    box(ctx, color, x - 1, y - h - 19, 3, 8);
    box(ctx, color, x - 1, y - h - 9, 3, 3);
    box(ctx, color, x - spread - 14, y - h - 13, 7, 2);
    box(ctx, color, x + spread + 7, y - h - 13, 7, 2);
  }
  if (moving) {
    const direction = e.face || 1;
    const trailX = x - direction * (w / 2 - 13);
    for (let i = 0; i < 3; i++) {
      box(ctx, creature.glow + '94', trailX - direction * (i * 6 + flicker * 2) - 5,
        y - (e.variant === 'aurora' ? h * 0.55 : h * 0.37) + i * 7, 10 - i, 2);
    }
  }
  if (e.bossMove === 'recover') {
    const signal = y - h - 14;
    box(ctx, '#202438', x - 10, signal - 7, 20, 14);
    box(ctx, '#bdf4d4', x - 6, signal - 4, 3, 7);
    box(ctx, '#bdf4d4', x + 3, signal - 4, 3, 7);
    box(ctx, '#eeffd5', x - 3, signal + 1, 6, 3);
    glint(ctx, x - w * .33, y - h * .54 + flicker * 2, '#caffe1');
    glint(ctx, x + w * .31, y - h * .52 - flicker * 2, '#caffe1');
  }
  if (rage) {
    glint(ctx, x - w * 0.36, y - h + 9 + flicker * 2, '#fb8ba2');
    glint(ctx, x + w * 0.29, y - h + 12 - flicker * 2, '#ffd0b2');
  }
}

function rangedTell(ctx, e, x, y, w, h, time) {
  const direction = e.rangedAim || e.face || 1;
  const muzzle = x + direction * (w / 2 - 1);
  const level = y - h * .56;
  box(ctx, '#3d284b', muzzle - 3, level - 4, 6, 7);
  box(ctx, '#f2a6c7', muzzle - 2, level - 3, 4, 4);
  if (e.rangedWindup > 0) {
    glint(ctx, muzzle + direction * 6, level - 1, '#ffdfeb');
    const gap = (1 + Math.floor(time * 14) % 4) * 2;
    box(ctx, '#f6bbd780', muzzle + direction * (9 + gap) - 2, level - 1, 5, 2);
    box(ctx, '#f6bbd74d', muzzle + direction * (19 + gap) - 2, level - 1, 5, 2);
  }
}

function enemy(ctx, e, time) {
  const boss = e.kind === 'boss';
  const creature = boss ? BOSSES[e.variant] ?? BOSSES.crown : CREATURES[e.kind] ?? CREATURES.moss;
  const frozen = !boss && (e.frozen === undefined
    ? e.chill >= e.maxChill && e.maxChill > 0
    : e.frozen > 0);
  if (frozen) {
    snowStep(ctx, e, time);
    return;
  }

  const airborne = Boolean(e.airborne);
  const walking = Math.abs(e.vx) > 10 && !airborne;
  const foot = walking && Math.floor(time * 8) % 2 === 0 ? 2 : 0;
  const y = Math.round(e.y) + (e.kind === 'bat' ? Math.round(Math.sin(time * 11) * 2) : -foot);
  const x = Math.round(e.x);
  const w = Math.round(e.w + (e.kind === 'bat' ? 4 : 0));
  const h = Math.round(e.h);
  if (airborne && e.kind === 'spring') {
    if (Number.isFinite(e.homeY)) box(ctx, '#16182a6b', x - w * 0.26, e.homeY + 2, w * 0.52, 3);
    box(ctx, '#ffca7980', x - 5, y + 1, 2, 5);
    box(ctx, '#ffdf9180', x + 4, y + 3, 2, 3);
  } else if (!airborne && e.kind !== 'bat') {
    box(ctx, '#16182a88', x - w * 0.42, e.y + 2, w * 0.84, 3);
  }

  ctx.save();
  ctx.translate(x, y - h);
  ctx.scale(e.face || 1, 1);
  ctx.translate(-Math.round(w / 2), 0);
  sprite(ctx, (airborne && creature.leap) || creature.art, creature.palette, w, h);
  if (e.kind === 'shell' && e.shield) mirrorShield(ctx, w, h, e.shieldFlash);
  ctx.restore();

  if (e.chill > 0) {
    const height = Math.max(5, h * e.chill / e.maxChill);
    const left = x - w * 0.37;
    const right = x + w * 0.35;
    shape(ctx, '#65d7e993', [[left, y], [left, y - height * 0.65],
      [x - w * 0.16, y - height], [x + w * 0.08, y - height * 0.45],
      [x + w * 0.24, y - height * 0.82], [right, y - height * 0.6], [right, y]]);
    box(ctx, '#c6fcff', x - w * 0.15 - 2, y - height, 5, 2);
    box(ctx, '#a0edff', x + w * 0.24 - 2, y - height * 0.78, 4, 2);
  }

  if (e.flash > 0) {
    ctx.globalAlpha = Math.min(0.72, e.flash * 4);
    box(ctx, '#f7eeff', x - w * 0.3, y - h * 0.72, w * 0.53, 4);
    ctx.globalAlpha = 1;
  }
  if (boss) bossAction(ctx, e, creature, x, y, w, h, time);
  if (!boss && e.ranged) rangedTell(ctx, e, x, y, w, h, time);
  if (!boss && e.windup > 0) {
    const signal = y - h - 18;
    box(ctx, '#362540', x - 7, signal - 2, 14, 15);
    box(ctx, '#ffc67f', x - 1, signal, 3, 7);
    box(ctx, '#ffc67f', x - 1, signal + 9, 3, 3);
  }
  if (e.chill > 0 && !(e.windup > 0) && !boss) {
    const pipsX = x - Math.floor((e.maxChill * 5 - 2) / 2);
    for (let i = 0; i < e.maxChill; i++) {
      box(ctx, INK, pipsX + i * 5 - 1, y - h - 6, 5, 5);
      box(ctx, i < e.chill ? '#b4faff' : '#565477', pipsX + i * 5, y - h - 5, 3, 3);
    }
  }
}

function snowStep(ctx, e, time) {
  const radius = Math.round((e.standHeight ?? 48) / 2);
  const x = Math.round(e.x);
  const y = Math.round(e.y) - radius;
  if (!e.frozenFall) box(ctx, '#16182a88', x - radius * 0.7, e.y + 1, radius * 1.4, 3);
  snowSphere(ctx, x, y, radius, 0);

  if (e.climbHelper) {
    glint(ctx, x + radius * 0.43, y - radius * 0.55, '#e1aa61');
  } else if (Math.floor(time * 3 + x) % 4 === 0) {
    glint(ctx, x - radius * 0.46, y - radius * 0.58, '#ffffff');
  }
}

function frostWraith(ctx, e, time) {
  const x = Math.round(e.x);
  const y = Math.round(e.y + Math.sin(time * 9) * 2);
  const direction = e.face || 1;
  const frame = Math.floor(time * 9) % 5;
  const drift = Math.sign(e.vy) * frame || 0;
  box(ctx, '#b4e8f983', x - direction * (17 + frame * 3) - 5, y - 10 - drift, 10, 3);
  box(ctx, '#9bb8ef80', x - direction * (24 + frame * 3) - 4, y - 17 - drift, 8, 2);
  box(ctx, '#e7f9ffb3', x - direction * (21 + frame * 2) - 1, y - 5 - drift, 3, 2);
  glint(ctx, x + direction * (e.w / 2 + 4), y - e.h * 0.58 + frame, '#c9f7ffbc');

  ctx.save();
  ctx.translate(x, y - e.h);
  ctx.scale(direction, 1);
  ctx.translate(-Math.round(e.w / 2), 0);
  sprite(ctx, FROST_WRAITH.art, FROST_WRAITH.palette, e.w, e.h);
  ctx.restore();
}

function shot(ctx, s) {
  const fall = s.vy ?? 0;
  const speed = Math.hypot(s.vx, fall) || 1;
  const dx = s.vx / speed;
  const dy = fall / speed;
  const tint = s.owner === 2 ? '#82f5cb' : '#ffb599';
  box(ctx, tint, s.x - dx * 22 - 4, s.y - dy * 22, 8, 2);
  box(ctx, '#86d9ed90', s.x - dx * 16 - 4, s.y - dy * 16 - 2, 8, 4);
  box(ctx, '#eef9ffb8', s.x - dx * 10 - 5, s.y - dy * 10 - 3, 10, 6);
  box(ctx, '#9ce8ff', s.x - 7, s.y - 5, 14, 10);
  box(ctx, '#fbfbff', s.x - 5, s.y - 3, 10, 6);
}

const HAZARD_COLORS = {
  'snow-shot': ['#954971', '#e18ab4', '#ffdee8'],
  'root-wave': ['#936075', '#d49a83', '#ffe3a3'],
  'ore-crack': ['#8d4e61', '#d27b68', '#ffcc8b'],
  'beacon-ray': ['#926698', '#ecc0ad', '#fff1dd'],
  'aurora-shard': ['#7b5cb0', '#b899f0', '#f1d4ff'],
  'crown-wave': ['#a33f78', '#ef8da6', '#ffd9c9'],
};

function hazardTell(ctx, h, time, color) {
  const pulse = 2 * (Math.floor(time * 10) % 3);
  const x = h.x;
  const y = h.y;
  const left = x - h.w / 2;
  const right = x + h.w / 2;
  if (h.kind === 'aurora-shard') {
    for (let i = 0; i < 6; i++) box(ctx, color + '80', x - 1, y - 15 - i * 11 - pulse, 2, 5);
    box(ctx, color, x - 10 - pulse, y - 9, 5, 6);
    box(ctx, color, x + 5 + pulse, y - 9, 5, 6);
    box(ctx, color, x - 9, y - 3, 18, 2);
  } else if (h.kind === 'beacon-ray' || h.kind === 'snow-shot') {
    const direction = Math.sign(h.vx) || 1;
    const line = y - h.h / 2;
    glint(ctx, x, line, color);
    for (let i = 0; i < 5; i++) {
      box(ctx, color + 'a0', x + direction * (8 + i * 11 + pulse) - 3, line, 6, 2);
    }
  } else {
    for (let segment = left; segment < right - 3; segment += 12) box(ctx, color, segment, y - 4, 7, 2);
    box(ctx, color, left + 2, y - 10 - pulse, 2, 7);
    box(ctx, color, right - 4, y - 10 - pulse, 2, 7);
  }
}

function hazard(ctx, h, time) {
  const colors = HAZARD_COLORS[h.kind];
  if (!colors) return;
  const [shade, color, light] = colors;
  if (!h.active) {
    hazardTell(ctx, h, time, color);
    return;
  }
  const x = h.x;
  const y = h.y;
  const w = h.w;
  const height = h.h;
  const half = w / 2;
  const top = y - height;
  const direction = Math.sign(h.vx) || 1;
  if (h.kind === 'aurora-shard') {
    shape(ctx, '#342845', [[x - half + 1, top + 8], [x - 4, top], [x + half, top + 4], [x + half - 4, y - 7], [x, y]]);
    shape(ctx, color, [[x - half + 4, top + 9], [x - 3, top + 3], [x + half - 3, top + 7], [x + 4, y - 8], [x, y - 3]]);
    shape(ctx, light, [[x - 3, top + 4], [x + half - 4, top + 8], [x + 1, y - 5]]);
    box(ctx, shade, x - 4, top - 9, 2, 8);
  } else if (h.kind === 'beacon-ray' || h.kind === 'snow-shot') {
    const middle = y - height / 2;
    box(ctx, '#372642', x - half, top + 2, w, height - 4);
    box(ctx, shade, x - half + 3, top + 1, w - 6, height - 2);
    box(ctx, color, x - half + 2, middle - 4, w - 4, 8);
    box(ctx, light, x - half + 5, middle - 2, w - 10, 4);
    box(ctx, color + '9c', x - direction * (half + 6) - 3, middle - 1, 6, 3);
  } else {
    const left = x - half;
    const right = x + half;
    shape(ctx, shade, [[left, y], [left + 3, y - height * .48], [left + w * .25, y - height * .58],
      [left + w * .43, top], [left + w * .58, y - height * .62], [left + w * .76, top + 3], [right, y]]);
    shape(ctx, color, [[left + 4, y - 2], [left + w * .43, top + 3], [left + w * .58, y - height * .44],
      [left + w * .76, top + 5], [right - 4, y - 2]]);
    box(ctx, light, left + w * .34, y - 4, w * .48, 2);
    box(ctx, light, left + w * .41, top + 4, 3, 5);
  }
}

function snowSphere(ctx, x, y, radius, turn) {
  circlePixels(ctx, x, y - 1, radius, 2, '#353b69');
  circlePixels(ctx, x, y - 1, radius - 2, 2, '#9ab9eb');
  circlePixels(ctx, x - 1, y - 3, radius - 4, 2, '#edf7ff');
  box(ctx, '#ffffff', x - radius * 0.43, y - radius * 0.58, radius * 0.42, 3);
  box(ctx, '#ffffff', x - radius * 0.55, y - radius * 0.43, 3, 3);
  for (const [angle, fraction] of [[0, 0.46], [1.63, 0.63], [3.9, 0.53]]) {
    const markX = x + Math.cos(turn + angle) * radius * fraction;
    const markY = y + Math.sin(turn + angle) * radius * fraction - 2;
    box(ctx, '#b6c8ef', markX - 3, markY, 6, 2);
    box(ctx, '#cfdef7', markX - 2, markY + 2, 4, 2);
  }
}

function snowball(ctx, b, time, ridden) {
  const radius = Math.round(b.r);
  const x = Math.round(b.x);
  const y = Math.round(b.y) - radius;
  const glow = b.owner === 2 ? '#8ff6d6' : '#ffb490';
  const turn = Math.floor((b.vx < 0 ? -1 : 1) * time * 15) * Math.PI / 8;
  box(ctx, '#16182a88', x - radius * 0.8, b.y + 1, radius * 1.6, 4);
  snowSphere(ctx, x, y, radius, turn);
  const direction = Math.sign(b.vx) || 1;
  const markX = ridden ? x - direction * (radius + 7) : x;
  const markY = ridden ? y - 1 : y - radius - 5;
  box(ctx, glow, markX - 3, markY - 1, 6, 2);
  box(ctx, glow, markX - 1, markY - 4, 2, 8);
  for (let i = 0; i < b.bounces; i++) {
    const back = x - direction * (radius + 5 + i * 5);
    box(ctx, '#c2e2f7a6', back - 1, y - 2 + i * 3, 3, 2);
  }
}

function portalSeed(ctx, x, y, time) {
  const pulse = Math.floor(time * 6) % 4;
  const gate = [[x - 19, y - 2], [x - 19, y - 29], [x - 10, y - 42], [x, y - 47],
    [x + 10, y - 42], [x + 19, y - 29], [x + 19, y - 2]];
  shape(ctx, '#30234f', gate);
  shape(ctx, '#ab95dd', [[x - 17, y - 4], [x - 17, y - 28], [x - 9, y - 40], [x, y - 44],
    [x + 9, y - 40], [x + 17, y - 28], [x + 17, y - 4]]);
  shape(ctx, '#543f80', [[x - 12, y - 5], [x - 12, y - 28], [x - 6, y - 37], [x, y - 40],
    [x + 6, y - 37], [x + 12, y - 28], [x + 12, y - 5]]);
  for (let i = 0; i < 4; i++) {
    const width = 8 + i * 4;
    box(ctx, '#cbace58c', x - width / 2, y - 12 - i * 5 - pulse, width, 2);
  }
  box(ctx, '#dbcaef', x - 21, y - 3, 42, 3);
  glint(ctx, x, y - 26 + pulse, '#fff0d4');
  glint(ctx, x + (pulse % 2 ? -18 : 18), y - 33 + pulse, '#d1f8f6');
}

function markPickup(ctx, x, y, time) {
  shape(ctx, '#371f44', [[x, y - 25], [x + 12, y - 16], [x + 10, y - 7],
    [x, y - 1], [x - 10, y - 7], [x - 12, y - 16]]);
  shape(ctx, '#c98fba', [[x, y - 23], [x + 9, y - 15], [x + 8, y - 8],
    [x, y - 4], [x - 8, y - 8], [x - 9, y - 15]]);
  box(ctx, '#815a94', x - 5, y - 17, 10, 11);
  box(ctx, '#ffe4c0', x - 1, y - 19, 2, 11);
  box(ctx, '#ffe4c0', x - 4, y - 14, 8, 2);
  if (Math.floor(time * 5 + x) % 3 === 0) glint(ctx, x + 10, y - 20, '#fff0d5');
}

function guardPickup(ctx, x, y, time) {
  shape(ctx, '#292744', [[x - 12, y - 24], [x + 12, y - 24], [x + 10, y - 10],
    [x, y - 2], [x - 10, y - 10]]);
  shape(ctx, '#b5e7be', [[x - 9, y - 21], [x + 9, y - 21], [x + 7, y - 11],
    [x, y - 5], [x - 7, y - 11]]);
  shape(ctx, '#569b98', [[x - 6, y - 18], [x + 6, y - 18], [x + 5, y - 12],
    [x, y - 8], [x - 5, y - 12]]);
  box(ctx, '#e6f7b8', x - 2, y - 17, 4, 7);
  if (Math.floor(time * 7 + x) % 3 === 0) glint(ctx, x - 8, y - 22, '#f1ffd8');
}

function pickup(ctx, item, time) {
  const x = Math.round(item.x);
  const y = Math.round(item.y + Math.sin(time * 7 + x * 0.1) * 2);
  if (item.kind === 'portal-seed') {
    portalSeed(ctx, x, Math.round(item.y), time);
    return;
  }
  if (item.kind === 'mark') {
    markPickup(ctx, x, y, time);
    return;
  }
  if (item.kind === 'guard') {
    guardPickup(ctx, x, y, time);
    return;
  }
  const reward = DUO_REWARDS[item.kind];
  if (reward) {
    ctx.save();
    ctx.translate(x - reward.width / 2, y - reward.height);
    sprite(ctx, reward.art, reward.palette, reward.width, reward.height);
    ctx.restore();
    if (Math.floor(time * 7 + x) % 4 < 2) glint(ctx, x + 14, y - reward.height, reward.gleam);
    return;
  }
  const potion = POTIONS[item.kind];
  if (potion) {
    ctx.save();
    ctx.translate(x - 9, y - 24);
    sprite(ctx, potion.art, potion.palette, 20, 26);
    const side = Math.floor(time * 4 + x) % 2 === 0 ? 1 : -1;
    glint(ctx, 9 + side * 11, side === 1 ? 9 : 13, potion.palette.l);
    ctx.restore();
    return;
  }
  if (item.kind === 'bonus') {
    box(ctx, '#2b233e', x - 5, y - 20, 10, 20);
    box(ctx, '#2b233e', x - 8, y - 16, 16, 11);
    box(ctx, '#a46f62', x - 6, y - 15, 12, 9);
    box(ctx, '#ebb078', x - 4, y - 17, 8, 14);
    box(ctx, '#ffce82', x - 3, y - 18, 6, 10);
    box(ctx, '#fff0b0', x - 4, y - 15, 5, 5);
    box(ctx, '#ffe1a1', x - 2, y - 12, 7, 2);
    if (Math.floor(time * 8 + x) % 4 === 0) glint(ctx, x + 8, y - 18, '#fff3ba');
    return;
  }
  if (item.kind === 'heart') {
    box(ctx, INK, x - 9, y - 13, 18, 9);
    box(ctx, '#ff6e93', x - 8, y - 12, 6, 7);
    box(ctx, '#ff6e93', x + 2, y - 12, 6, 7);
    box(ctx, '#ff7897', x - 7, y - 9, 14, 5);
    box(ctx, '#ff7897', x - 4, y - 4, 8, 3);
    box(ctx, '#ffb4b8', x - 6, y - 11, 3, 2);
    box(ctx, '#ff7897', x - 2, y - 1, 4, 2);
    return;
  }
  box(ctx, INK, x - 7, y - 11, 14, 11);
  box(ctx, '#80c3a6', x, y - 14, 6, 4);
  box(ctx, '#92517e', x - 6, y - 9, 12, 8);
  box(ctx, '#fa86ab', x - 5, y - 10, 9, 7);
  box(ctx, '#ffd2cb', x - 4, y - 9, 3, 2);
  box(ctx, '#ffd89b', x + 6, y - 13, 2, 4);
}

export function render(ctx, world, time = 0) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const theme = arena(ctx, world.level);
  snowfall(ctx, theme, time);
  for (const danger of world.hazards ?? []) if (!danger.active) hazard(ctx, danger, time);
  for (const item of world.pickups) pickup(ctx, item, time);
  for (const e of world.enemies) enemy(ctx, e, time);
  if (world.pursuer) frostWraith(ctx, world.pursuer, time);
  for (const p of world.players) {
    if (p.lives > 0 && !world.balls.includes(p.ride)) player(ctx, p, time);
  }
  for (const s of world.shots) shot(ctx, s);
  for (const b of world.balls) {
    const riders = world.players.filter(p => p.lives > 0 && p.ride === b);
    snowball(ctx, b, time, riders.length > 0);
    riders.forEach((p, index) => ballRider(ctx, p, b, time, riders.length > 1 ? index * 2 - 1 : 0));
  }
  for (const danger of world.hazards ?? []) if (danger.active) hazard(ctx, danger, time);
  for (const p of world.particles) {
    ctx.globalAlpha = Math.min(1, Math.max(0, p.life * 3));
    box(ctx, p.color, p.x, p.y, p.size, p.size);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 18px ui-monospace, monospace';
  for (const label of world.labels) {
    ctx.globalAlpha = Math.min(1, Math.max(0, label.life * 3));
    ctx.fillStyle = INK;
    ctx.fillText(label.text, Math.round(label.x), Math.round(label.y) + 2);
    ctx.fillStyle = label.color;
    ctx.fillText(label.text, Math.round(label.x), Math.round(label.y));
  }
  ctx.restore();
}
