const symbols = [
  {face: '7', name: '数字七'},
  {face: '◆', name: '霜晶'},
  {face: '●', name: '果露'},
];
const reelSpeeds = [128, 159, 190];
const pullDistance = 24;
const jackpotPercent = 2;

export function drawBonusReels(random = Math.random) {
  if (random() < jackpotPercent / 100) return [0, 0, 0];
  const base = symbols.length;
  const combination = 1 + Math.floor(random() * (base ** 3 - 1));
  return [Math.floor(combination / (base * base)), Math.floor(combination / base) % base, combination % base];
}

function bonusPoints(indices) {
  if (indices.every(index => index === 0)) return 600;
  return new Set(indices).size < 3 ? 300 : 150;
}

export function mountBonusMachine({trigger, dialog, canOpen, roundKey, award, play, onOpen, onClose, reducedMotion}) {
  const reels = [...dialog.querySelectorAll('[data-reel]')];
  const status = dialog.querySelector('#bonus-status');
  const action = dialog.querySelector('#bonus-action');
  const lever = dialog.querySelector('#bonus-lever');
  const dismiss = dialog.querySelector('#bonus-dismiss');
  let round;
  let outcome = [];
  let reelOffsets = [];
  let locked = 0;
  let phase = 'ready';
  let startedAt = 0;
  let suspendedAt = 0;
  let animation = 0;
  let leverReturn = 0;
  let animateReels = true;
  let drag = null;
  let suppressClick = false;

  function paintReel(reel, index, state) {
    const symbol = symbols[index];
    reel.firstElementChild.textContent = symbol?.face ?? '?';
    reel.dataset.symbol = symbol ? index : '';
    reel.dataset.state = state;
    reel.setAttribute('aria-label', symbol?.name ?? '尚未停下');
  }

  function rotate(now) {
    if (!dialog.open) return;
    const elapsed = now - startedAt;
    for (let i = locked; i < reels.length; i++) {
      const offset = Math.floor(elapsed / reelSpeeds[i]);
      const next = (reelOffsets[i] + offset) % symbols.length;
      if (String(next) !== reels[i].dataset.symbol) paintReel(reels[i], next, 'rolling');
    }
    animation = requestAnimationFrame(rotate);
  }

  function setAction(label, leverLabel = label) {
    action.textContent = label;
    lever.setAttribute('aria-label', leverLabel);
  }

  function clearDrag() {
    drag = null;
    lever.style.removeProperty('--lever-pull');
    lever.classList.remove('is-dragging');
  }

  function bounceLever() {
    clearTimeout(leverReturn);
    lever.classList.remove('is-pulled');
    void lever.offsetWidth;
    lever.classList.add('is-pulled');
    leverReturn = setTimeout(() => lever.classList.remove('is-pulled'), 170);
  }

  trigger.addEventListener('click', () => {
    if (dialog.open || !canOpen()) return;
    if (round !== roundKey()) {
      round = roundKey();
      phase = 'ready';
      dialog.dataset.phase = phase;
      delete dialog.dataset.result;
      locked = 0;
      reels.forEach((reel, index) => paintReel(reel, index, 'ready'));
      status.textContent = '拉杆启动，逐格开奖。777 概率 ' + jackpotPercent + '%，奖 600 分和 1 条备命。重复符号奖 300 分，其余奖 150 分。';
      setAction('启动果台', '拉动摇杆启动果台');
      dismiss.hidden = false;
      lever.disabled = false;
      lever.classList.remove('is-pulled');
    }
    dialog.showModal();
    onOpen();
    if (phase === 'rolling' && animateReels) {
      const now = performance.now();
      startedAt += now - suspendedAt;
      rotate(now);
    }
    action.focus();
  });

  function pullLever() {
    bounceLever();
    if (phase === 'ready') {
      phase = 'rolling';
      dialog.dataset.phase = phase;
      startedAt = performance.now();
      outcome = drawBonusReels();
      animateReels = !reducedMotion.matches;
      reelOffsets = animateReels ? reels.map(() => Math.floor(Math.random() * symbols.length)) : [];
      reels.forEach((reel, index) => paintReel(reel, reelOffsets[index] ?? null, 'rolling'));
      if (animateReels) rotate(startedAt);
      play('roll');
      status.textContent = '果轮转动中。';
      setAction('停下第 1 格', '拉动摇杆停下第 1 格');
      return;
    }

    const index = outcome[locked];
    paintReel(reels[locked], index, 'locked');
    locked++;
    if (locked < reels.length) {
      play('block');
      status.textContent = '停在' + symbols[index].name + '。';
      setAction('停下第 ' + (locked + 1) + ' 格', '拉动摇杆停下第 ' + (locked + 1) + ' 格');
      return;
    }

    cancelAnimationFrame(animation);
    phase = 'done';
    dialog.dataset.phase = phase;
    const points = bonusPoints(outcome);
    const credited = award(points);
    if (credited) {
      dialog.dataset.result = points === 600 ? 'jackpot' : 'prize';
      play(points === 600 ? 'clear' : 'pickup');
      const extraLife = credited.lifePlayer ? '，' + credited.lifePlayer + 'P 备命 +1' : '';
      status.textContent = (points === 600 ? '七星连线！' : '') + '获得 ' + points + ' 分' + extraLife + '。';
    } else {
      status.textContent = '本关奖励已结束。';
    }
    setAction('返回游戏');
    dismiss.hidden = true;
    lever.disabled = true;
    trigger.hidden = true;
    action.focus();
  }

  action.addEventListener('click', () => {
    if (phase === 'done') dialog.close();
    else pullLever();
  });

  lever.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    suppressClick = false;
    drag = {id: event.pointerId, start: event.clientY};
    clearTimeout(leverReturn);
    lever.classList.remove('is-pulled');
    lever.classList.add('is-dragging');
    lever.setPointerCapture(event.pointerId);
  });
  lever.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const travel = Math.min(1, Math.max(0, (event.clientY - drag.start) / pullDistance));
    lever.style.setProperty('--lever-pull', travel);
  });
  lever.addEventListener('pointerup', event => {
    if (event.pointerId !== drag?.id) return;
    const travel = event.clientY - drag.start;
    clearDrag();
    suppressClick = Math.abs(travel) >= 8;
    if (travel >= pullDistance) pullLever();
  });
  lever.addEventListener('lostpointercapture', clearDrag);
  lever.addEventListener('click', event => {
    if (event.detail > 0 && suppressClick) {
      suppressClick = false;
      return;
    }
    if (phase !== 'done') pullLever();
  });

  dismiss.addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', event => {
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    dialog.close();
  });
  dialog.addEventListener('close', () => {
    cancelAnimationFrame(animation);
    clearTimeout(leverReturn);
    lever.classList.remove('is-pulled');
    suspendedAt = performance.now();
    clearDrag();
    onClose();
  });

  return {get open() { return dialog.open; }};
}
