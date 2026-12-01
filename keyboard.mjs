const storageKey = 'frostberry-keyboard';
const actions = {left: '向左', right: '向右', jump: '跳跃', down: '下落', attack: '发射／踢球'};
export const defaultBindings = [
  {left: 'KeyA', right: 'KeyD', jump: 'KeyW', down: 'KeyS', attack: 'KeyF'},
  {left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', down: 'ArrowDown', attack: 'Slash'},
];
const names = {
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓',
  Slash: '/', Comma: ',', Period: '.', Semicolon: ';', Quote: "'",
  BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`',
};
const supported = code => typeof code === 'string' && code !== 'KeyM' &&
  (Object.hasOwn(names, code) || /^(Key[A-Z]|Digit[0-9]|Numpad[0-9])$/.test(code));
const keyName = code => names[code] ?? (code.startsWith('Numpad') ? '小键盘 ' + code.at(-1) : code.at(-1));

export function mountKeyboard(storage, pause, clearInputs) {
  const dialog = document.getElementById('keyboard-dialog');
  const testStatus = document.getElementById('keyboard-status');
  const fields = [...dialog.querySelectorAll('fieldset')];
  const pressed = new Map();
  const inputs = [];
  let editing = null;
  let bindings = defaultBindings;
  let controls;

  try {
    const saved = JSON.parse(storage?.getItem(storageKey));
    if (Array.isArray(saved) && saved.length === 2) {
      const keys = saved.flatMap(player => Object.keys(actions).map(action => player?.[action]));
      if (keys.every(supported) && new Set(keys).size === keys.length) bindings = saved;
    }
  } catch {}

  function updateControls() {
    controls = new Map(bindings.flatMap((binding, player) =>
      Object.keys(actions).map(action => [binding[action], {player, action}]),
    ));
    if (bindings[1].attack === 'Slash' && !controls.has('Numpad0')) {
      controls.set('Numpad0', controls.get('Slash'));
    }
    for (const {player, action, button, label, hint} of inputs) {
      const key = keyName(bindings[player][action]);
      button.textContent = key;
      button.setAttribute('aria-label', (player + 1) + 'P ' + label + '，当前 ' + key + '，点击改键');
      hint.textContent = key;
      if (player === 1 && action === 'attack') {
        hint.title = controls.get('Numpad0') === controls.get('Slash') && controls.has('Slash')
          ? '也可用小键盘 0' : '';
      }
    }
    clearInputs();
  }

  function match(event) {
    return controls.get(event.code) ?? (event.key === '/' ? controls.get('Slash') : undefined);
  }

  function showKeys() {
    const held = new Set(pressed.values());
    for (const {player, action, button} of inputs) {
      button.classList.toggle('held', held.has(controls.get(bindings[player][action])));
    }
    testStatus.textContent = pressed.size ? '同时收到 ' + pressed.size + ' 个操作键' : '按住两位玩家各自的移动、跳跃和攻击键，查看是否都亮起。';
  }

  function stopEditing() {
    editing?.button.removeAttribute('aria-pressed');
    editing = null;
  }

  function applyBindings(next) {
    bindings = next;
    pressed.clear();
    stopEditing();
    updateControls();
    showKeys();
    try { storage?.setItem(storageKey, JSON.stringify(bindings)); } catch {}
  }

  for (const [player, field] of fields.entries()) {
    for (const [action, label] of Object.entries(actions)) {
      const button = document.createElement('button');
      button.type = 'button';
      const row = document.createElement('div');
      const caption = document.createElement('span');
      caption.textContent = label;
      row.append(caption, button);
      field.append(row);
      const hint = document.querySelector('[data-key="' + player + '-' + action + '"]');
      const input = {player, action, button, label, hint};
      inputs.push(input);
      button.addEventListener('click', () => {
        stopEditing();
        pressed.clear();
        showKeys();
        editing = input;
        button.setAttribute('aria-pressed', 'true');
        testStatus.textContent = '按下新的' + label + '键。';
      });
    }
  }

  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (editing) {
      if (event.code === 'Escape') {
        event.preventDefault();
        stopEditing();
        showKeys();
      } else if (supported(event.code)) {
        event.preventDefault();
        if (event.repeat) return;
        const used = controls.get(event.code);
        if (used && (used.player !== editing.player || used.action !== editing.action) &&
            bindings[used.player][used.action] === event.code) {
          testStatus.textContent = '这个键已分配。请按另一个键。';
          return;
        }
        applyBindings(bindings.map((binding, player) => player === editing.player
          ? {...binding, [editing.action]: event.code} : binding));
      }
      return;
    }
    const control = match(event);
    if (!control) return;
    event.preventDefault();
    pressed.set(event.code || event.key, control);
    showKeys();
  });
  dialog.addEventListener('keyup', event => {
    if (pressed.delete(event.code || event.key)) showKeys();
  });
  function resetPressed() {
    pressed.clear();
    stopEditing();
    showKeys();
  }
  dialog.addEventListener('close', resetPressed);
  window.addEventListener('blur', resetPressed);
  document.getElementById('keyboard-reset').addEventListener('click', () => applyBindings(defaultBindings));
  document.getElementById('keyboard-button').addEventListener('click', () => {
    dialog.showModal();
    pause();
    showKeys();
  });
  updateControls();
  return match;
}
