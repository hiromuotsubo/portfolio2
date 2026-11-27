(() => {
  'use strict';
  const profiles = {
    trail: {
      name: 'Trail',
      description: '動いた道筋に細い影が残り、古い端から紙に溶けます。',
      sliders: [
        ['width', '線の太さ', 2, 8, 0.5, 4.5, 'px'],
        ['life', '消えるまで', 90, 360, 10, 200, 'ms'],
        ['opacity', '基本濃度', 10, 55, 1, 32, '%']
      ]
    },
    follower: {
      name: 'Follower',
      description: '一枚の葉に似た小さな影が、少し遅れてマウスに追いつきます。',
      sliders: [
        ['lag', '追従の遅れ', 25, 180, 5, 75, 'ms'],
        ['size', '影の長さ', 10, 36, 1, 20, 'px'],
        ['opacity', '基本濃度', 10, 55, 1, 32, '%']
      ]
    },
    elastic: {
      name: 'Elastic Shadow',
      description: '速度が上がると、進行方向の後ろへ影が伸び、減速すると短く戻ります。',
      sliders: [
        ['stretch', '最大伸長率', 1, 3.5, 0.1, 2.4, '倍'],
        ['response', '反応時間', 25, 150, 5, 60, 'ms'],
        ['opacity', '基本濃度', 10, 55, 1, 32, '%']
      ]
    }
  };
  const strength = ['strength', '強度', 0, 100, 1, 80, '%'];
  function defaults(mode) {
    return Object.fromEntries([strength, ...profiles[mode].sliders].map(row => [row[0], row[5]]));
  }
  const settings = Object.fromEntries(Object.keys(profiles).map(key => [key, defaults(key)]));
  const stage = document.querySelector('#stage');
  const svg = document.querySelector('#shadow');
  const mark = document.querySelector('#mark');
  const ns = svg.namespaceURI;

  // A shared, viewport-aligned drawing surface keeps the stroke under the mouse during scroll.
  const drawing = document.createElementNS(ns, 'g');
  svg.append(drawing);
  drawing.append(mark);
  const gradient = document.createElementNS(ns, 'linearGradient');
  gradient.id = 'trail-wash';
  gradient.setAttribute('gradientUnits', 'userSpaceOnUse');
  const defs = document.createElementNS(ns, 'defs');
  svg.prepend(defs);
  defs.append(gradient);
  for (const [at, alpha] of [[0, 0.08], [0.45, 0.58], [1, 1]]) {
    const stop = document.createElementNS(ns, 'stop');
    stop.setAttribute('offset', at);
    stop.setAttribute('stop-color', '#394738');
    stop.setAttribute('stop-opacity', alpha);
    gradient.append(stop);
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mouseCapable = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const power = document.querySelector('#power');
  const controls = document.querySelector('#sliders');
  const note = document.querySelector('#stage-note');
  const instruction = document.querySelector('#instruction');
  let mode = 'trail', enabled = true;
  let frame = 0, previousTime = 0, lastMove = 0, bounds;
  let target = null, position = null, previousInput = null;
  let velocityX = 0, velocityY = 0;
  const history = [];
  const ink = '#394738';
  const leaf = 'M-.5 .12C-.32-.23 .03-.33 .5-.16C.36 .16-.02 .36-.5 .12Z';
  const clamp01 = x => Math.min(1, Math.max(0, x));
  const canDraw = () => enabled && !reduced.matches && mouseCapable.matches &&
    settings[mode].strength > 0 && !document.hidden;

  function clear() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    target = position = previousInput = null;
    velocityX = velocityY = previousTime = 0;
    history.length = 0;
    mark.removeAttribute('d');
    mark.removeAttribute('transform');
    mark.removeAttribute('opacity');
  }
  function requestDraw() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function updateBounds() {
    bounds = svg.getBoundingClientRect();
    drawing.setAttribute('transform', 'translate(' + -bounds.left + ' ' + -bounds.top + ')');
    if (target && (target.x < bounds.left || target.x >= bounds.right ||
        target.y < bounds.top || target.y >= bounds.bottom)) clear();
  }

  // Use a single tapered ribbon. Bound both its age and arc length on a fast sweep.
  function trail(now, config) {
    const head = history[history.length - 1];
    if (!head || Math.hypot(target.x - head.x, target.y - head.y) >= 0.7) {
      history.push({x: target.x, y: target.y, time: lastMove});
      if (history.length > 48) history.shift();
    }
    const cutoff = now - config.life;
    while (history.length > 1 && history[1].time <= cutoff) history.shift();
    if (history.length < 2 || history[history.length - 1].time <= cutoff) return 0;
    const newest = history[history.length - 1];
    const points = [newest];
    let arc = 0;
    const limit = 84;
    for (let i = history.length - 2; i >= 0; i--) {
      const from = history[i + 1], to = history[i];
      const span = Math.hypot(to.x - from.x, to.y - from.y);
      if (span < 0.01) continue;
      const timeFraction = (from.time - cutoff) / Math.max(0.01, from.time - to.time);
      const fraction = clamp01(Math.min(timeFraction, (limit - arc) / span));
      if (fraction <= 0) break;
      points.push({x: from.x + fraction * (to.x - from.x), y: from.y + fraction * (to.y - from.y)});
      arc += span * fraction;
      if (fraction < 1 || arc >= limit) break;
    }
    if (points.length < 2 || arc < 0.5) return 0;
    const sideA = [], sideB = [];
    let traveled = 0;
    points.forEach((point, i) => {
      const before = points[Math.max(0, i - 1)], after = points[Math.min(points.length - 1, i + 1)];
      if (i) traveled += Math.hypot(point.x - before.x, point.y - before.y);
      const dx = after.x - before.x, dy = after.y - before.y;
      const half = config.width * 0.5 * Math.pow(Math.max(0, 1 - traveled / arc), 0.65);
      const scale = half / Math.max(0.1, Math.hypot(dx, dy));
      sideA.push([point.x - dy * scale, point.y + dx * scale]);
      sideB.push([point.x + dy * scale, point.y - dx * scale]);
    });
    const tail = points[points.length - 1];
    const fadeAlongPath = Math.hypot(newest.x - tail.x, newest.y - tail.y) > arc * 0.3;
    if (fadeAlongPath) {
      gradient.setAttribute('x1', tail.x); gradient.setAttribute('y1', tail.y);
      gradient.setAttribute('x2', newest.x); gradient.setAttribute('y2', newest.y);
    }
    mark.setAttribute('fill', fadeAlongPath ? 'url(#trail-wash)' : ink);
    const dx = newest.x - points[1].x, dy = newest.y - points[1].y;
    const cap = config.width * 0.5 / Math.max(0.1, Math.hypot(dx, dy));
    const tip = [newest.x + dx * cap, newest.y + dy * cap];
    const coords = pt => pt.map(n => n.toFixed(2)).join(' ');
    const edges = sideA.concat(sideB.reverse()).map(coords).join('L');
    mark.setAttribute('d', 'M' + edges + 'Q' + coords(tip) + ' ' + coords(sideA[0]) + 'Z');
    return clamp01(1 - (now - lastMove) / config.life);
  }

  function follower(dt, config) {
    const blend = -Math.expm1(-dt / config.lag);
    position.x += (target.x - position.x) * blend;
    position.y += (target.y - position.y) * blend;
    mark.setAttribute('d', leaf);
    mark.setAttribute('transform', 'translate(' + position.x + ' ' + position.y +
      ') scale(' + config.size + ')');
  }

  function elastic(dt, config) {
    const dx = target.x - previousInput.x, dy = target.y - previousInput.y;
    const sample = Math.max(dt, Math.hypot(dx, dy) / 2.4);
    const blend = -Math.expm1(-dt / config.response);
    velocityX += (dx / sample - velocityX) * blend;
    velocityY += (dy / sample - velocityY) * blend;
    previousInput = {...target};
    const speed = clamp01(Math.hypot(velocityX, velocityY) / 1.25);
    const length = 14 * (1 + (config.stretch - 1) * speed);
    const back = Math.max(7, length - 7);
    const radius = 7 - 2.5 * speed;
    // Round at rest. As speed increases, only the trailing half develops a soft point.
    const k = 0.5523;
    const handle = radius * k;
    const tailHandle = handle * (1 - 0.85 * speed);
    mark.setAttribute('d', [
      'M7 0', 'C7', handle, 7*k, radius, 0, radius,
      'C', -back*k, radius, -back, tailHandle, -back, 0,
      'C', -back, -tailHandle, -back*k, -radius, 0, -radius,
      'C', 7*k, -radius, 7, -handle, 7, 0, 'Z'
    ].join(' '));
    const angle = Math.atan2(velocityY, velocityX) * 180 / Math.PI;
    mark.setAttribute('transform', 'translate(' + target.x + ' ' + target.y + ') rotate(' + angle + ')');
  }

  function paint(now) {
    frame = 0;
    if (!canDraw() || !target) { clear(); return; }
    const dt = Math.min(64, Math.max(1, now - previousTime));
    previousTime = now;
    const config = settings[mode];
    const idle = Math.max(0, now - lastMove);
    const fadeEnd = mode === 'trail' ? config.life : 340;
    if (idle >= fadeEnd) { clear(); return; }
    let alpha;
    if (mode === 'trail') {
      alpha = trail(now, config);
    } else {
      mark.setAttribute('fill', ink);
      if (mode === 'follower') follower(dt, config);
      else elastic(dt, config);
      alpha = 1 - clamp01((idle - 70) / (fadeEnd - 70));
    }
    mark.setAttribute('opacity', (alpha * config.opacity * config.strength / 10000).toFixed(3));
    requestDraw();
  }

  function move(event) {
    if (event.pointerType !== 'mouse' || !canDraw()) { if (target) clear(); return; }
    const next = {x: event.clientX, y: event.clientY};
    if (target && next.x === target.x && next.y === target.y) return;
    const now = performance.now();
    if (!target) {
      updateBounds();
      position = {...next};
      previousInput = {...next};
      previousTime = now - 16;
      history.push({...next, time: now});
    }
    target = next;
    lastMove = now;
    requestDraw();
  }

  function syncStatus() {
    const blocked = reduced.matches || !mouseCapable.matches;
    const on = !blocked && enabled;
    const prompt = blocked ? '背景や設定を選んで比較できます。動きは動画で確認できます。' :
      '影を選び、プレビューの上でマウスを動かしてください。';
    if (instruction.textContent !== prompt) instruction.textContent = prompt;
    power.disabled = blocked;
    power.setAttribute('aria-pressed', String(on));
    power.querySelector('span').textContent = on ? 'ON' : 'OFF';
    let message = 'プレビュー内でマウスを動かして、影の動きを確かめられます。';
    if (reduced.matches) message = '「視差効果を減らす」設定に合わせて、描画を停止しています。';
    else if (!mouseCapable.matches) message = 'タッチ操作では影を表示しません。設定の比較はそのまま使えます。';
    else if (!enabled) message = 'エフェクトはOFFです。背景と文字の見え方を比較できます。';
    else if (!settings[mode].strength) message = '強度が0%のため、影を表示していません。';
    if (note.textContent !== message) note.textContent = message;
  }
  function renderControls() {
    const profile = profiles[mode];
    document.querySelector('#mode-title').textContent = profile.name;
    document.querySelector('#description').textContent = profile.description;
    const rows = [strength, ...profile.sliders].map(([key, name, min, max, step, , unit]) => {
      const row = document.createElement('div');
      row.className = 'range-row';
      row.innerHTML = '<label class="range-label"><span></span><output aria-hidden="true"></output></label><input type="range">';
      const label = row.querySelector('label'), range = row.querySelector('input'), value = row.querySelector('output');
      range.id = 'range-' + key;
      range.dataset.key = key; range.dataset.unit = unit;
      Object.assign(range, {min, max, step, value: settings[mode][key]});
      label.htmlFor = range.id;
      label.firstElementChild.textContent = name;
      value.setAttribute('for', range.id);
      value.textContent = range.value + ' ' + unit;
      range.setAttribute('aria-valuetext', value.textContent);
      return row;
    });
    controls.replaceChildren(...rows);
    syncStatus();
  }

  document.querySelector('#modes').addEventListener('change', event => {
    mode = event.target.value;
    clear();
    renderControls();
  });
  document.querySelector('.backgrounds').addEventListener('change', event => {
    stage.dataset.bg = event.target.value;
    document.querySelector('.sample').hidden = event.target.value !== 'text';
    clear();
  });
  controls.addEventListener('input', event => {
    const input = event.target;
    settings[mode][input.dataset.key] = input.valueAsNumber;
    const value = input.value + ' ' + input.dataset.unit;
    input.parentElement.querySelector('output').textContent = value;
    input.setAttribute('aria-valuetext', value);
    if (!canDraw()) clear();
    syncStatus();
  });
  power.addEventListener('click', () => {
    enabled = !enabled;
    clear(); syncStatus();
  });
  document.querySelector('#reset').addEventListener('click', () => {
    settings[mode] = defaults(mode);
    clear(); renderControls();
    document.querySelector('#feedback').textContent = profiles[mode].name + 'の設定を初期値に戻しました。';
  });
  stage.addEventListener('pointermove', move, {passive: true});
  stage.addEventListener('pointerleave', clear);
  stage.addEventListener('pointercancel', clear);
  window.addEventListener('blur', clear);
  window.addEventListener('pagehide', clear);
  document.addEventListener('visibilitychange', clear);
  window.addEventListener('scroll', () => { if (target) updateBounds(); }, {passive: true});
  new ResizeObserver(updateBounds).observe(stage);
  for (const query of [reduced, mouseCapable]) {
    query.addEventListener('change', () => { clear(); syncStatus(); });
  }
  renderControls();
})();
