// 헨버스 카드배틀 화면 (iframe 안에서 동작)
// 부모 스크립트(횡스크롤 엔진에서 갈라져 나옴)가 보내는 메시지: cardfx(카드 그림), state(전투 상태), events(타격·피격), sfx
const $ = selector => document.querySelector(selector);
const app = $('#app');
const foesEl = $('#foes');
const banner = $('#banner');
const result = $('#result');
const BGM = (() => { try { return __HVS_BGM__; } catch { return {}; } })();
const SOUND_PACKS = (() => { try { return __HVS_SOUNDS__; } catch { return {}; } })();
let CARDFX = (() => { try { return __HVS_CARDFX__; } catch { return {}; } })();
const realSrc = v => (typeof v === 'string' && v.length > 8 ? v : '');   // 'x'는 '카드배틀 전용 그림으로 대체'라는 표시
const setText = (el, value) => { const text = String(value); if (el && el.textContent !== text) el.textContent = text; };
const restart = (el, cls, ms) => {
  if (!el) return;
  const timers = el._fxTimers ||= new Map();
  clearTimeout(timers.get(cls));
  if (el.classList.contains(cls)) { el.classList.remove(cls); void el.offsetWidth; }
  el.classList.add(cls);
  timers.set(cls, setTimeout(() => { el.classList.remove(cls); timers.delete(cls); }, ms));
};
/*@FXPLUS@*/
const fmt = v => Number(String(v || 0).replace(/,/g, '')).toLocaleString('ko-KR');
const post = (type, extra = {}) => parent.postMessage({ type: `hv-side-scroll:${type}`, ...extra }, '*');
const ROMAN = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX'];
const roman = n => ROMAN[n - 1] || String(n);
const isNamed = m => m.rarity === 'elite' || m.rarity === 'rare';
const isDead = m => Boolean(m.defeated) || m.hp === 0;

// ── 화면 크기: 1600×900(가로) 또는 430×932(세로) 디자인을 통째로 맞춘다 ──
function fit() {
  const W = innerWidth, H = innerHeight, tall = H > W * 1.05, ml = !tall && W / H > 1.85;
  app.classList.toggle('pv', tall); app.classList.toggle('ml', ml);
  const s = tall ? Math.min(W / 430, H / 932) : ml ? Math.min(W / 1400, H / 640) : Math.min(W / 1600, H / 900);
  app.style.setProperty('--s', s.toFixed(4));
  lastJpxRect = ''; requestAnimationFrame(reportJpxRect); buffSig = '';
}
let lastJpxRect = '';
addEventListener('resize', fit);

/*@AUDIO@*/

// ── 행동 로그 ──
const LOG_MAX = 7;
function log(icon, html, cls = '') {
  const ol = $('#log'), li = document.createElement('li');
  li.className = cls; li.innerHTML = `<i>${icon}</i><span>${html}</span>`;
  ol.prepend(li);
  while (ol.children.length > LOG_MAX) ol.lastChild.remove();
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
// The HUD only shows the most recent line and count. Keep every log and damage event.
let hudFrame = 0, pendingFeed = '', pendingCombo = 0;
function flushHud() {
  hudFrame = 0;
  if (pendingFeed) {
    $('#feed-text').innerHTML = pendingFeed;
    restart($('#feed'), 'pop', 400);
    pendingFeed = '';
  }
  if (pendingCombo) { showCombo(pendingCombo); pendingCombo = 0; }
}
function feed(html) {
  pendingFeed = html;
  if (!hudFrame) hudFrame = requestAnimationFrame(flushHud);
}
function showBanner(text) { banner.textContent = text; restart(banner, 'show', 1450); }

// ── 콤보: 1.6초 안에 연달아 때리면 올라간다 ──
const COMBO_WINDOW = 1600;
let combo = 0, comboAt = 0;
function bumpCombo() { const now = performance.now(); combo = now - comboAt < COMBO_WINDOW ? combo + 1 : 1; comboAt = now; return combo; }

// ── 적 카드 ──
const cards = new Map();   // id → element
let lastRound = 0, sigFoes = '';
function cardArt(m) { return m.card || m.portrait || ''; }
function makeFoe(m) {
  const el = document.createElement('article');
  el.className = 'card foe drawing';
  el.innerHTML = '<div class="frame"><div class="num"></div><div class="art"><img alt=""></div><div class="name"></div><div class="cbar"><u></u></div><i class="holo"></i><i class="glare"></i></div><b class="gem"></b><div class="cback"></div>';
  el.addEventListener('click', () => { if (!el.classList.contains('dead')) { post('target', { id: el.dataset.id }); setTarget(el.dataset.id); } });
  tiltable(el);
  return el;
}
// ── 드로우: 덱에서 뒷면으로 날아와 자리에서 뒤집힌다 ──
let drawQueue = 0, drawResetAt = 0;
const cardTimers = new Set();
function cardLater(fn, ms) {
  const timer = setTimeout(() => { cardTimers.delete(timer); fn(); }, ms);
  cardTimers.add(timer); return timer;
}
function discardCards() {
  for (const timer of cardTimers) clearTimeout(timer);
  cardTimers.clear(); drawQueue = 0; drawResetAt = 0;
  for (const el of [...cards.values(), ...app.querySelectorAll(':scope > .ghost')]) {
    for (const a of el.getAnimations({ subtree: true })) { a.onfinish = null; a.oncancel = null; a.cancel(); }
    el.remove();
  }
  for (const view of cutInViews.values()) { view.timer = null; view.el.remove(); }
  cards.clear(); sigFoes = '';
}
function pileCenter(sel) {
  const p = document.querySelector(sel);
  if (p && p.offsetParent && getComputedStyle(p.closest('.piles')).display !== 'none') return centerOf(p);
  return { x: 60, y: app.offsetHeight - 40, w: 100, h: 140 };   // 세로 화면처럼 덱이 안 보이면 왼쪽 아래 구석에서
}
function drawCard(el) {
  const now = performance.now();
  if (now > drawResetAt) drawQueue = 0;
  const duration = 680, delay = drawQueue++ * 100; drawResetAt = now + duration;
  requestAnimationFrame(() => {
    if (!el.isConnected) return;
    el.classList.remove('drawing');
    if (lowFx() || !el.animate) return;
    const c = centerOf(el), d = pileCenter('.deck .pile-cards');
    const dx = d.x - c.x, dy = d.y - c.y, sc = Math.min(1, d.w / c.w);
    el.classList.add('flying');
    const a = el.animate([
      { transform: `translate(${dx}px,${dy}px) rotateZ(-10deg) rotateY(180deg) scale(${sc})`, offset: 0 },
      { transform: 'translate(0,-18px) rotateZ(2deg) rotateY(180deg) scale(1.05)', offset: .55 },
      { transform: 'translate(0,-10px) rotateY(90deg) scale(1.08)', offset: .78 },
      { transform: 'none', offset: 1 },
    ], { duration, delay, easing: 'cubic-bezier(.25,.8,.25,1)', fill: 'backwards' });
    cardLater(() => { if (soundEnabled) playBuf('swing', .22); restart(foesEl.closest('.app').querySelector('.deck'), 'give', 260); }, delay);
    cardLater(() => { if (soundEnabled) playBuf('gem', .18); }, delay + Math.round(duration * .78));
    a.onfinish = () => { el.classList.remove('flying'); FXP.bounce(el.querySelector('.frame') || el); };
    a.oncancel = () => el.classList.remove('flying');
  });
  return delay + duration;
}
// 처치한 카드의 그림자가 처치 더미로 날아간다(원래 카드는 회색으로 자리에 남음)
function toGrave(el) {
  if (lowFx()) return;
  const c = centerOf(el), g = pileCenter('.grave .pile-cards');
  const ghost = el.cloneNode(true); ghost.classList.remove('target', 'hit', 'hitc', 'freeze', 'shatter', 'flying', 'drawing');
  ghost.classList.add('ghost'); ghost.style.cssText = `left:${c.x - c.w / 2}px;top:${c.y - c.h / 2}px;width:${c.w}px;height:${c.h}px;--cw:${c.w}px`;
  app.append(ghost);
  const a = ghost.animate([
    { transform: 'none', opacity: 1 },
    { transform: `translate(${(g.x - c.x) * .4}px,${(g.y - c.y) * .4 - 60}px) rotate(-14deg) scale(.85)`, opacity: 1, offset: .45 },
    { transform: `translate(${g.x - c.x}px,${g.y - c.y}px) rotate(-6deg) scale(${Math.min(1, g.w / c.w)})`, opacity: .9 },
  ], { duration: 650, delay: 380, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'backwards' });
  a.onfinish = () => { ghost.remove(); restart(document.querySelector('.grave'), 'take', 320); };
}
// ── 카드 3D 기울기와 광택(마우스가 있는 기기만) ──
const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;
function tiltable(el) {
  if (!canHover) return;
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
    el.style.rotate = `${-py} ${px} 0 ${(Math.hypot(px, py) * 22).toFixed(1)}deg`;
    el.style.setProperty('--mx', `${((px + .5) * 100).toFixed(1)}%`); el.style.setProperty('--my', `${((py + .5) * 100).toFixed(1)}%`);
    el.classList.add('tilt');
  });
  el.addEventListener('pointerleave', () => { el.style.rotate = ''; el.classList.remove('tilt'); });
}
// ── 네임드 첫 등장: WARNING 컷인(라운드마다 한 번) ──
let warnedRound = -1;
function warnCutIn(m) {
  if (!cutinOn || lowFx() || warnedRound === lastRound) return;
  warnedRound = lastRound; cutinAt = performance.now();
  showCutIn('warn', cardArt(m), 'WARNING', m.name || 'NAMED', '#ffe2a0', '#ff2a48');
  playBuf('named', .7);
}

let targetId = '';
function setTarget(id) { targetId = id; for (const [k, el] of cards) el.classList.toggle('target', k === id && !el.classList.contains('dead')); }
function renderFoes(list) {
  const items = [...list].sort((a, b) => String(a.slot).localeCompare(String(b.slot)));
  const sig = JSON.stringify(items.map(m => [m.id, m.name, m.hp, m.cardKey, isDead(m), Boolean(cardArt(m)), m.rarity, m.slot, m.ownArt]));
  if (sig === sigFoes) return;
  sigFoes = sig;
  const keep = new Set(items.map(m => m.id));
  for (const [id, el] of cards) if (!keep.has(id)) { el.remove(); cards.delete(id); }
  foesEl.classList.toggle('many', items.length > 5);
  items.forEach((m, i) => {
    let el = cards.get(m.id);
    let fresh = false;
    if (!el) { el = makeFoe(m); el.dataset.id = m.id; cards.set(m.id, el); fresh = true; }
    if (foesEl.children[i] !== el) foesEl.insertBefore(el, foesEl.children[i] || null);
    if (fresh) { const t = isDead(m) ? (el.classList.remove('drawing'), 0) : drawCard(el); if (isNamed(m) && !isDead(m)) cardLater(() => warnCutIn(m), t + 120); }
    const src = cardArt(m);
    const prev = el._face;
    if (prev && prev.i===i && prev.src===src && prev.name===m.name && prev.slot===m.slot &&
        prev.hp===m.hp && prev.dead===isDead(m) && prev.rarity===m.rarity && prev.own===m.ownArt && prev.level===FXP.level) return;
    el._face = {i,src,name:m.name,slot:m.slot,hp:m.hp,dead:isDead(m),rarity:m.rarity,own:m.ownArt,level:FXP.level};
    setText(el.querySelector('.num'), roman(i + 1));
    setText(el.querySelector('.name'), m.name || '몬스터');
    el.title = m.name || '';
    setText(el.querySelector('.gem'), m.slot || '');
    const img = el.querySelector('img');
    if (src && img.getAttribute('src') !== src) img.src = src;
    img.style.visibility = src ? '' : 'hidden';
    const hp = Number.isFinite(m.hp) ? Math.max(0, Math.min(100, m.hp)) : (isDead(m) ? 0 : 100);
    el.querySelector('.cbar').style.setProperty('--r', `${hp}%`);
    if (isNamed(m) && !el.querySelector('.prism')) {
      const glow = document.createElement('i');
      glow.className = 'prism';
      el.prepend(glow);
    }
    el.classList.toggle('named', isNamed(m)); el.classList.toggle('own', Boolean(m.ownArt));
    FXP.aura(el, isNamed(m) && !isDead(m));
    const wasDead = el.classList.contains('dead');
    el.classList.toggle('dead', isDead(m));
    if (isDead(m) && !wasDead && el._seen) { log('☠', `<b>${esc(m.name)}</b> 처치`, 'gold'); playSfx('kill'); killFx(el, items.every(isDead)); toGrave(el); }
    el._seen = true;
  });
  // 타깃이 쓰러졌으면 가장 앞의 살아 있는 카드로
  const alive = items.filter(m => !isDead(m));
  if (!alive.some(m => m.id === targetId)) setTarget(alive[0]?.id || '');
  else setTarget(targetId);
  setText($('#grave-n'), items.filter(isDead).length);
}
function damageOn(el, amount, crit, cls = '') {
  if (!el) return;
  const d = document.createElement('div');
  d.className = `dmg${crit ? ' crit' : ''}${cls ? ' ' + cls : ''}`;
  d.innerHTML = `${crit && !cls ? '<small>CRITICAL</small>' : ''}${fmt(amount)}`;
  const box = FXP.hitBox(el, combatActors());
  d.style.left = box.x+'px';
  d.style.top = (box.y-box.h*.27)+'px';
  $('#damage-layer').append(d);
  FXP.stackDamage(el,d);
  setTimeout(() => d.remove(), 1000);
}


let heroJob = '';
// ── 내 카드 · 프로필 ──
let heroSig = '', preparingHero = null;
const JOB_TITLE = { 'shield-knight':'THE KNIGHT', 'two-handed':'THE WARRIOR', 'dagger-rogue':'THE ROGUE', katana:'THE SAMURAI', 'katana-warrior':'THE SAMURAI', mace:'THE PALADIN', 'mace-warrior':'THE PALADIN', saint:'THE SAINT',
  'fire-mage':'THE MAGICIAN', 'ice-mage':'THE MAGICIAN', 'lightning-mage':'THE MAGICIAN', 'wind-mage':'THE MAGICIAN', 'dark-witch':'THE WITCH', mage:'THE MAGICIAN' };
function setHero(p) {
  if (!p) return;
  heroJob = p.char || p.job || 'saint';
  const art = CARDFX['j-' + heroJob];
  $('#hero-card').classList.toggle('wounded', Number.isFinite(p.hp?.ratio) && p.hp.ratio <= .3);
  if (art && art !== heroSig) {
    heroSig = art;
    const hero = $('#hero-art');
    hero.src = art;
    preparingHero = hero.decode ? hero.decode().catch(() => {}) : null;
    preparingHero?.then(() => { if (heroSig === art) preparingHero = null; });
    $('#hero-card').classList.add('own');
    $('#avatar').style.backgroundImage = `url("${art}")`;
    $('#avatar').classList.add('own');
  }
  if (p.name) { setText($('#hero-name'), p.name); setText($('#hero-card-name'), p.name); }
  setText($('#hero-title'), JOB_TITLE[p.char] || JOB_TITLE[p.job] || 'THE HERO');
  const lv = p.level?.value; setText($('#hero-level'), Number.isFinite(lv) ? `Lv.${lv}` : 'Lv.—');
  for (const k of ['hp', 'mp', 'sp']) {
    const v = p[k], r = Number.isFinite(v?.ratio) ? Math.max(0, Math.min(1, v.ratio)) : null;
    const bar = $(`#v-${k}`); bar.style.setProperty('--r', `${r === null ? 0 : r * 100}%`);
    const text = v?.text || (r === null ? '—' : `${Math.round(r * 100)}%`);
    setText(bar.querySelector('b'), text);
    setText($(`#s-${k}`), String(text).split('/')[0].trim());
  }
  const hr = p.hp?.ratio;
  if (Number.isFinite(hr)) { FXP.ghost($('#v-hp span'), hr); FXP.ghost($('#hero-hp').parentElement, hr); }
  FXP.crisis(Number.isFinite(hr) && hr > 0 && hr <= .3);
  $('#hero-hp').style.width = `${Number.isFinite(hr) ? Math.max(0, Math.min(1, hr)) * 100 : 100}%`;
  $('#hero-hp').parentElement.style.setProperty('--r', '100%');
}

// ── 버프 · 퀵바 · 커맨드 ──
let buffSig = '', quickSig = '';
function renderBuffs(list) {
  const box = $('#buffs');
  const sig = JSON.stringify([list, box.clientWidth, app.className]); if (sig === buffSig) return; buffSig = sig;
  // 여러 줄(화면마다 --bmax 줄)까지 채우고, 넘치면 마지막 칸을 "+N"으로. 쓴 줄 수는 --brows로 알려 아래 칸들을 내린다
  const cs = getComputedStyle(box), size = parseFloat(cs.getPropertyValue('--bs')) || 34, gap = parseFloat(cs.columnGap) || 6;
  const maxRows = parseInt(cs.getPropertyValue('--bmax')) || 1;
  const perRow = Math.max(1, Math.floor((box.clientWidth + gap) / (size + gap))), cap = perRow * maxRows;
  const shown = list.length > cap ? list.slice(0, cap - 1) : list;
  const items = shown.map(b => {
    const el = document.createElement('div'); el.className = `buff${String(b.turns).trim() === '1' ? ' fxp-exp' : ''}`; el.title = `${b.name || ''}${b.turns ? ` (${b.turns})` : ''}`;
    const img = document.createElement('img'); img.src = b.src; img.alt = ''; img.referrerPolicy = 'no-referrer';
    const t = document.createElement('span'); t.textContent = b.turns || '';
    el.append(img, t); return el;
  });
  if (list.length > shown.length) {
    const rest = list.slice(shown.length), more = document.createElement('div');
    more.className = 'buff more'; more.textContent = `+${rest.length}`; more.title = rest.map(b => `${b.name || ''}${b.turns ? ` (${b.turns})` : ''}`).join('\n');
    items.push(more);
  }
  box.replaceChildren(...items);
  app.style.setProperty('--brows', String(Math.max(1, Math.ceil(items.length / perRow))));
}
function renderQuick(list) {
  const sig = JSON.stringify(list); if (sig === quickSig) return; quickSig = sig;
  $('#quickbar').replaceChildren(...list.map((q, index) => {
    const b = document.createElement('button'); b.type = 'button'; b.title = q.title || `단축 ${index + 1}`;
    const img = document.createElement('img'); img.alt = ''; img.src = q.src; img.referrerPolicy = 'no-referrer';
    b.append(img); b.addEventListener('click', () => post('quick', { id:q.id, src:q.src })); return b;
  }));
}
let heroOptSig = '';
function renderHeroOptions(options, current) {
  const sig = JSON.stringify([options, current.char]);
  if (sig === heroOptSig) return;
  heroOptSig = sig;
  const ch = $('#hero-char');
  ch.replaceChildren(new Option('자동 (JPX 직업)', 'auto'), ...options.map(c => new Option(c.label, c.id)));
  ch.value = options.some(c => c.id === current.char) ? current.char : 'auto';
}

// ── 맵: 맵 그림을 방 배경으로(흐리게) ──
// ── 에셋 묶음(0.8.0): 맵(홀 배경·음악)·효과음 묶음이 도착하면 바로 끼운다 ──
const HALLS = {};
function onPack(name, data) {
  if (!data || typeof data !== 'object') return;
  if (name.startsWith('map-')) {
    const id = name.slice(4), oldMusic = BGM[id];
    if (data.hall) HALLS[id] = data.hall; if (data.bgm) BGM[id] = data.bgm;
    if (data.bgm && data.bgm !== oldMusic) bgmBufs.delete(id);
    if (id === mapId) { mapId = ''; applyMap(id); }
  } else if (name.startsWith('sfx-')) {
    const id = name.slice(4);
    SOUND_PACKS[id] = { ...(SOUND_PACKS[id] || { label: id, volume: {} }), files: data.files || {} };
    for (const k of [...packBufs.keys()]) if (k.startsWith(id + ':')) packBufs.delete(k);
    for (const k of packLoading.keys()) if (k.startsWith(id + ':')) packLoading.delete(k);
    if (id === soundPack) warmPack();
  }
}
let mapListSig = '', sfxListSig = '';
function renderMapButtons(maps, setting) {
  const sig = JSON.stringify(maps); if (!Array.isArray(maps) || sig === mapListSig) return;
  mapListSig = sig;
  const seg = $('#map-opts'); if (!seg) return;
  const known = new Map([...seg.querySelectorAll('[data-map]')].map(b => [b.dataset.map, b]));
  for (const [id, b] of known) if (id !== 'auto') b.hidden = !maps.some(m => m.id === id);
  for (const m of maps) if (!known.has(m.id)) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.map = m.id; b.textContent = m.label || m.id;
    b.addEventListener('click', () => { seg.querySelectorAll('[data-map]').forEach(x => x.classList.toggle('on', x === b)); unlockAudio(); post('setting', { key: 'map', value: m.id }); });
    seg.append(b);
  }
  if (setting) seg.querySelectorAll('[data-map]').forEach(b => b.classList.toggle('on', b.dataset.map === setting));
}
function renderSfxList(ids, now) {
  const sig = JSON.stringify([ids, now]); if (!Array.isArray(ids) || sig === sfxListSig) return;
  sfxListSig = sig;
  const sel = $('#sound-pack'); if (!sel) return;
  for (const o of [...sel.options]) o.hidden = !ids.includes(o.value);
  if (now && SOUND_PACKS[now]) { setSoundPack(now); sel.value = now; }
}
// ── 리소스 관리: 메인·부·추가 직업 + 맵·효과음 체크(묶음이 늘면 항목도 저절로) ──
// Keep the settings panel accessible even when the battle canvas is scaled down.
const settingsHeader = $('#settings-panel h3');
settingsHeader.id = 'settings-heading';
$('#settings-panel').setAttribute('aria-labelledby', settingsHeader.id);
const hideSettings = document.createElement('button');
hideSettings.type = 'button';
hideSettings.textContent = '×';
hideSettings.setAttribute('aria-label', $('#close-button')?.getAttribute('aria-label') || $('#settings-close')?.textContent || '×');
hideSettings.addEventListener('click', () => {
  $('#settings-panel').hidden = true;
  $('#settings-button').setAttribute('aria-expanded', 'false');
  $('#settings-button').focus({preventScroll:true});
});
settingsHeader.append(hideSettings);
const resourceHeading = $('#res-box summary');
resourceHeading.id = 'resource-heading';
$('#res-list').setAttribute('aria-labelledby', resourceHeading.id);
resourceHeading.parentElement.addEventListener('toggle', () => {
  if (resourceHeading.parentElement.open) resourceHeading.scrollIntoView({block:'start'});
});
const resText = __HVS_RESOURCE_TEXT__;
// Keep the original button nodes and handlers. The dock uses viewport coordinates
// so the native JPX control can cover the same rectangle on every screen.
const actionDock = $('#actions');
const commandList = document.createElement('div');
commandList.id = 'command-list';
const commandToggle = document.createElement('button');
commandToggle.id = 'command-toggle';
commandToggle.type = 'button';
commandToggle.textContent = resText.actions;
commandToggle.setAttribute('aria-controls', commandList.id);
const modeButton = $('#jpx-main'), panelButton = $('#jpx-panel');
const buttons = [...actionDock.querySelectorAll('[data-cmd]')];
for (const key of ['attack','skill','items','defend','focus','spirit']) {
  const button = buttons.find(b => b.dataset.cmd === key);
  if (button) commandList.append(button);
}
actionDock.className = 'battle-controls';
modeButton.className = 'mode-switch';
modeButton.querySelector('i')?.remove();
panelButton.className = 'panel-switch';
const mark = document.createElement('span');
mark.className = 'mode-mark';
mark.textContent = 'JPX';
modeButton.prepend(mark);
actionDock.append(commandList, modeButton, commandToggle, panelButton);
document.body.append(actionDock);
function showCommands(open) {
  commandList.hidden = !open;
  commandToggle.setAttribute('aria-expanded', String(open));
}
let previousJpx;
function updateActions(jpx, panel) {
  if (previousJpx !== !!jpx) {
    previousJpx = !!jpx;
    showCommands(!jpx);
    lastJpxRect = '';
  }
  actionDock.classList.toggle('with-panel', !!panel);
  modeButton.setAttribute('aria-pressed', String(jpx?.mode === 'AUTO'));
  panelButton.setAttribute('aria-expanded', String(panel?.view === 'full'));
}
commandToggle.addEventListener('click', () => showCommands(commandList.hidden));
commandList.addEventListener('click', e => {
  if (previousJpx && e.target.closest('button[data-cmd]')) showCommands(false);
});
document.addEventListener('pointerdown', e => {
  if (previousJpx && !actionDock.contains(e.target)) showCommands(false);
});
panelButton.addEventListener('click', () => showCommands(false));
actionDock.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !commandList.hidden) {
    e.stopPropagation();
    showCommands(false);
    commandToggle.focus();
  }
});
// An invisible native click target must not cover the settings or result dialog.
const covers = [$('#settings-panel'), $('#result'), $('#deco')].filter(Boolean);
let dockCovered;
function updateDockCover() {
  const covered = covers.some(p => !p.hidden);
  if (covered === dockCovered) return;
  dockCovered = covered;
  actionDock.hidden = covered;
  parent.postMessage({type:'hv-side-scroll:jpx-covered', covered}, '*');
  if (!covered) { lastJpxRect = ''; requestAnimationFrame(reportJpxRect); }
}
const coverObserver = new MutationObserver(updateDockCover);
for (const p of covers) coverObserver.observe(p, {attributes:true,attributeFilter:['hidden']});
updateDockCover();

const restoreFiles = document.createElement('button');
restoreFiles.id = 'res-resume';
restoreFiles.type = 'button';
restoreFiles.hidden = true;
restoreFiles.addEventListener('click', () => parent.postMessage({type:'hv-side-scroll:res-resume'}, '*'));
document.body.append(restoreFiles);
$('#res-clear').addEventListener('click', e => resArm(e.currentTarget, resText.clear, () =>
  parent.postMessage({type:'hv-side-scroll:res-clear'}, '*')));
let resSig = '', resArmed = '', resArmTimer;
function checkRow(box, id, label, on, note = '') {
  const l = document.createElement('label'); l.dataset.id = id;
  const c = document.createElement('input'); c.type = 'checkbox'; c.value = id; c.checked = on;
  c.addEventListener('change', () => l.classList.toggle('is-off', !c.checked));
  l.append(c, document.createTextNode(' ' + label)); if (note) { const e = document.createElement('em'); e.textContent = note; l.append(e); }
  l.classList.toggle('is-off', !on); box.append(l);
}
function renderRes(r) {
  if (!r) return;
  const box = $('#res-box'); if (!box) return;
  const sig = JSON.stringify((r.packs || []).map(p => [p.name, p.keep]));
  if (sig !== resSig) {
    resSig = sig;
    const mp = $('#res-maps'), sf = $('#res-sfx');
    mp.replaceChildren(); sf.replaceChildren();
    for (const p of r.packs || []) checkRow(p.cat === 'map' ? mp : sf, p.name, p.label, p.keep, ` ${p.kb >= 1024 ? (p.kb / 1024).toFixed(1) + 'MB' : p.kb + 'KB'}`);
  }
  const summary = `${resText.saved} ${r.count}/${r.total} (${r.mb} MB)`;
  setText($('#res-status'), r.busy || [r.notice, summary].filter(Boolean).join(' · '));
  for (const btn of document.querySelectorAll('#res-box button')) {
    btn.disabled = !!r.busy || (!!r.paused && btn.id === 'res-keep');
  }
  restoreFiles.hidden = !!r.busy || !(r.paused || r.notice);
  restoreFiles.textContent = `${r.notice} · ${resText.resume}`;
  box.classList.toggle('is-busy', !!r.busy);
}
function resArm(btn, label, run) {
  if (resArmed === btn.id) { clearTimeout(resArmTimer); resArmed = ''; btn.textContent = label; run(); return; }
  if (resArmed) {
    const previous = document.getElementById(resArmed);
    previous.textContent = previous.dataset.label;
  }
  btn.dataset.label = label;
  resArmed = btn.id; btn.textContent = '한 번 더 누르면 실행';
  clearTimeout(resArmTimer); resArmTimer = setTimeout(() => { resArmed = ''; btn.textContent = label; }, 3000);
}
const uncheckedIn = sel => [...document.querySelectorAll(`${sel} input:not(:checked)`)].map(c => c.value);

function applyMap(id, setting) {
  if (setting) document.querySelectorAll('#map-opts [data-map]').forEach(b => b.classList.toggle('on', b.dataset.map === setting));
  id = typeof id === 'string' && /^[\w-]+$/.test(id) ? id : 'cave';
  if (id === mapId) return;
  mapId = id;
  // 장식 홀 그림이 있으면 그걸 깔고 맵마다 색만 바꾼다(동굴=보라, 숲=초록, 신전=금빛)
  const ra = $('#room-art');
  // 맵마다 전용 TCG 배경(hall-<맵>)이 있으면 그걸, 없으면 공용 홀을 색만 바꿔 쓴다. 배경음악도 같은 맵으로(playBgm)
  const own = realSrc(HALLS[id]), hall = own || realSrc(CARDFX.hall);
  if (hall) { ra.style.backgroundImage = `url("${hall}")`; ra.classList.add('hall'); ra.dataset.map = own ? '' : id; ra.classList.toggle('own', Boolean(own)); app.classList.toggle('ownbg', Boolean(own)); }
  else ra.style.backgroundImage = '';
  app.dataset.map = id; FXP.setEnv(id);
  playBgm();
}

// ── 상태 적용 ──
let resultDismissedFor = '', lastCompletion = '';
function resolveAssets(state) {
  for (const m of state.monsters || []) {
    const [kind, key] = String(m.cardKey || '').split(':');
    const art = kind === 'card-normal' ? CARDFX['o-' + key] : CARDFX['n-' + key];
    // Spike has no dedicated TCG card yet. Keep its elite identity.
    m.card = art || (key === 'elite-spike' ? CARDFX['o-dragonkin'] : CARDFX.cardback) || '';
    m.ownArt = !!m.card;
  }
}
let lastState = null;
function applyState(state) {
  lastState = state;
  resolveAssets(state);
  setText($('#battle-type'), state.battleType || '');
  const round = Number(state.round) || 0, total = Number(state.total) || 0;
  setText($('#round-roman'), round ? `ROUND ${roman(round)}` : (state.battleActive ? 'BATTLE' : 'READY'));
  setText($('#round-num'), round ? `${round}${total ? ` / ${total}` : ''}` : '—');
  setText($('#deck-n'), total ? Math.max(0, total - round) : 0);
  const enc = state.encounter || '';
  setText($('#encounter-time'), enc ? enc.replace(/^ready/i, '준비') : '—');
  $('#encounter').classList.toggle('ready', /^ready/i.test(enc));
  setText($('#stamina'), state.stamina || '—');
  for (const cmd of state.commands || []) {
    const b = document.querySelector(`.act[data-cmd="${cmd.key}"]`); if (!b) continue;
    b.disabled = !cmd.available; b.classList.toggle('is-active', Boolean(cmd.active));
  }
  renderQuick(state.quick || []);
  renderBuffs(state.buffs || []);
  setHero(state.player);
  warmElements(state.player);
  if (state.heroOptions) renderHeroOptions(state.heroOptions, state.heroSetting || {});
  saintMode = state.player?.char === 'saint';
  if (!effectsLoaded && 'fxLevel' in state) {
    effectsLoaded = true;
    if (state.fxLevel !== null) FXP.setLevel(state.fxLevel);
    markFxLevel();
    cutinOn = state.cutin !== false;
    $('#cutin-toggle').checked = cutinOn;
  }
  hitVoiceOn = state.hitVoice !== false;
  { const hv = $('#hit-voice'); if (hv && hv.checked !== hitVoiceOn) hv.checked = hitVoiceOn; }
  renderJpx(state);
  // 소리
  soundEnabled = state.soundEnabled !== false;
  $('#sound-toggle').classList.toggle('is-off', !soundEnabled);
  applyMap(state.map, state.mapSetting);
  if (performance.now() > bgmLocalUntil) setBgmVol(state.bgm);
  if (state.soundPack) setSoundPack(state.soundPack);
  renderMapButtons(state.maps, state.mapSetting); renderSfxList(state.sfxPacks, state.soundPackNow); renderRes(state.res);
  updateSoundHint();
  // 라운드
  if (round && round !== lastRound) {
    cancelSpell();
    if (lastRound) { showBanner(`ROUND ${roman(round)}`); playSfx('round'); }
    log('✧', `ROUND ${roman(round)} 시작`, 'gold');
    lastRound = round; combo = 0; roundLoot = []; FXP.clearTransient(); FXP.clearDecals(); $('#loot')?.replaceChildren();
    cancelAnimationFrame(hudFrame); hudFrame = 0; pendingFeed = ''; pendingCombo = 0;
    hideCombo();
    $('#damage-layer').replaceChildren();
    discardCards();
    // 지난 라운드에 남은 연출 조각(불꽃·고리·그림자 카드·컷인)을 비운다: 라운드가 쌓여도 화면이 무거워지지 않게
    fxLayer.replaceChildren(); app.querySelectorAll(':scope > .drop').forEach(n => n.remove());
  }
  if (pendingSpell && (state.completion || pendingSpell.hits.some(hit =>
    !(state.monsters || []).some(m => m.id === hit.id && !isDead(m))))) releaseSpell(pendingSpell);
  renderFoes(state.monsters || []);
  // 결과창
  const ckey = state.completion ? `${round}|${state.completion}` : '';
  if (ckey && ckey !== resultDismissedFor) {
    if (ckey !== lastCompletion) {
      lastCompletion = ckey;
      setText($('#result-title'), /defeat|lose|fled|패배/i.test(state.completion) ? 'DEFEAT' : 'VICTORY');
      setText($('#result-text'), state.completion); renderLootInResult();
    }
    setText($('#result-close'), state.completionAction === 'next' ? '다음 라운드' : '전투 마치기');
    result.hidden = false;
  } else if (!ckey) { result.hidden = true; resultDismissedFor = ''; }
  if (!state.battleActive && !state.completion && !(state.monsters || []).length) setText($('#feed-text'), '전투를 기다리는 중');
}


// 타격점에 그림과 파편을 겹치고, 맞은 카드에만 히트스톱을 적용한다.
const fxLayer = document.createElement('div'); fxLayer.id = 'fx'; app.append(fxLayer);
// 연출 강화 모듈(fxplus.js): 강도는 설정의 '연출'(낮음·보통·높음)
FXP.init({ root: app, host: fxLayer, art: CARDFX, ambientHost: $('#room'), decalAfter: app.querySelector('.table'), zoomEls: () => [foesEl] });
FXP.setLevel(matchMedia('(pointer: coarse)').matches ? 1 : 2);
const ELEM_COLOR = { phys:['#fff6d8','#ffd36a'], fire:['#fff1a8','#ff6a2a'], cold:['#e9fbff','#6fd3ff'], elec:['#f6eaff','#a77bff'], wind:['#eaffef','#4fe38f'], holy:['#fffbe6','#ffd45a'], dark:['#f0d9ff','#8a3cff'], heal:['#eafff2','#4fe38f'], blood:['#ffd9d9','#ff3b4e'] };
const ELEM_FX = { phys:'slash', fire:'fire', cold:'cold', elec:'elec', wind:'wind', holy:'holy', dark:'dark' };
const lowFx = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// app 좌표(디자인 px)로 요소의 가운데
function* combatActors() {
  yield $('#hero-card');
  yield* cards.values();
}
function centerOf(el) {
  const a = app.getBoundingClientRect(), r = el.getBoundingClientRect(), s = a.width / app.offsetWidth || 1;
  return { x: (r.left + r.width / 2 - a.left) / s, y: (r.top + r.height / 2 - a.top) / s, w: r.width / s, h: r.height / s };
}
const { sparks, sprite } = FXP;
function ring(at, size, color, dur = 420) {
  return FXP.ring(at, size * .1, size * .5, color, dur / 1000, 3);
}
function shake(power = 1) {
  if (lowFx()) return;
  const now = performance.now(); if (now - (shake.last ?? -Infinity) < 280) return; shake.last = now;
  app.style.setProperty('--sk', `${Math.min(4, Math.max(0, 2 * power))}px`);
  restart(app, 'shake', 190);
}

// 히트스톱: 맞은 카드를 잠깐 멈춘 뒤 튕겨 나가게
function hitstop(el, ms, crit) {
  // Never postpone the release of an active hit-stop or let an old timer clear a later hit.
  if (el.classList.contains('freeze')) { el._freezeCrit ||= crit; return; }
  clearTimeout(el._hitRelease);
  el._freezeCrit = crit;
  el.classList.remove('hit', 'hitc');
  el.style.setProperty('--kx', `${(Math.random() * 2 - 1) * (crit ? 16 : 9)}px`);
  el.style.setProperty('--kr', `${(Math.random() * 2 - 1) * (crit ? 7 : 4)}deg`);
  el.classList.add('freeze');
  setTimeout(() => {
    if (!el.isConnected) return;
    el.classList.remove('freeze'); el.classList.add(el._freezeCrit ? 'hitc' : 'hit');
    el._hitRelease = setTimeout(() => el.classList.remove('hit', 'hitc'), 420);
  }, ms);
}
function hitFx(el, event) {
  const c = FXP.hitBox(el, combatActors()), elem = Object.prototype.hasOwnProperty.call(ELEM_FX, event.element) ? event.element : 'phys', col = ELEM_COLOR[elem];
  const crit = Boolean(event.critical), big = c.w * 1.38;
  // Only merge duplicate artwork on the same card within a short burst.
  const now = performance.now();
  if (el._elem === elem && now - el._paintAt < 65 && (!crit || el._paintCrit)) return;
  el._paintAt = now; el._paintCrit = crit;
  const accent = FXP.detail('accent', c);
  hitstop(el, crit ? 90 : 45, crit);
  el._elem = elem;
  FXP.hit({ el: el.querySelector('.frame') || el, at: { ...c, floor: c.y + c.h * .52 }, elem, crit, amount: event.amount });
  const at = { x: c.x, y: c.y - c.h * .06 };
  if (elem === 'phys') sprite(Math.random() < .5 || !CARDFX.cross ? 'slash' : 'cross', at, big, { rot: (Math.random() * 40 - 20) | 0, dur: 380, cls: 'cut' });
  else if (elem === 'holy' && !lowFx()) {
    // 원화의 십자 중심은 높이의 1/3 지점에 있다.
    const size = big * (crit ? 1.35 : 1.19);
    sprite('holy', { x: at.x, y: at.y + size / 6 }, size, { dur: crit ? 660 : 580 });
  }
  else sprite(ELEM_FX[elem], at, big * 1.05, { rot: (Math.random() * 30 - 15) | 0, dur: 560 });
  if (accent) sprite('spark', at, big * .8, { rot: (Math.random() * 90) | 0, dur: 300, cls: 'pop' });
  sparks(at, accent ? (crit ? 19 : 10) : 2, col, { speed: crit ? 260 : 170, size: crit ? 9 : 7, gravity: 40 });
  ring(at, c.w * (crit ? 1.9 : 1.3), col[1], crit ? 520 : 380);
  if (crit) {
    cutIn('crit', elem);
    if (accent) sprite('crit', at, big * 1.36, { dur: 580, cls: 'boom' });
    shake(2.2);
  } else shake(event.amount > 5000 ? 1.2 : .6);
}
function killFx(el, last = false) {
  const c = FXP.hitBox(el, combatActors());
  FXP.kill({ el: el.querySelector('.frame') || el, at: { ...c, floor: c.y + c.h * .52 }, elem: el._elem || 'phys', last });
  sprite('shatter', c, c.w * 2.1, { dur: 800, cls: 'boom' });
  sparks(c, FXP.detail('accent', c) ? 18 : 2, ['#fff4c8', '#d9a441'], { speed: 230, size: 10, life: 900, gravity: 120, shard: true });
  ring(c, c.w * 2.2, '#ffd36a', 600); shake(1.6);
  el.classList.add('shatter'); setTimeout(() => el.classList.remove('shatter'), 700);
}
function hurtFx(att, amount, crit) {
  const hc = $('#hero-card'), c = FXP.hitBox(hc, combatActors());
  if (att) {
    const a = FXP.hitBox(att, combatActors());
    att.style.setProperty('--lx', `${(c.x - a.x) * .18}px`); att.style.setProperty('--ly', `${(c.y - a.y) * .18}px`);
    restart(att, 'strike', 380);
  }
  cardLater(() => {
    restart(hc, 'hurt', 380);
    damageOn(hc, amount, crit, 'taken');
    playBuf('monsterHit', .7); hitVoice03();
    sprite('slash', c, c.w * 1.7, { rot: 150, dur: 380, cls: 'cut', hue: 330 });
    sparks(c, crit ? 22 : 12, ELEM_COLOR.blood, { speed: 190, size: 7, gravity: 60 });
    shake(crit ? 2 : 1);   // 0.8.4: 맞을 때 화면 전체가 붉게 번쩍이던 것 제거
  }, att ? 150 : 0);
}
function castFx(element) {
  const hc = $('#hero-card'), c = FXP.hitBox(hc, combatActors()), col = ELEM_COLOR[element] || ELEM_COLOR.phys;
  if (!FXP.detail('cast', c)) return;
  FXP.castRing(c,col[1]);
  sparks({ x: c.x, y: c.y + c.h * .3 }, 12, col, { speed: 90, size: 5, life: 800, gravity: -160 });
}
function healFx() {
  const hc = $('#hero-card'), c = FXP.hitBox(hc, combatActors());
  sprite('heal', c, c.w * 1.8, { dur: 900, cls: 'rise' });
  sparks(c, 14, ELEM_COLOR.heal, { speed: 70, size: 6, life: 1000, gravity: -140 });
}

// ── 컷인: 스킬·치명타 때 직업 카드를 크게 표시 ──
let cutinOn = true;
let cutinAt = 0;
const ELEM_NAME = { fire:'FIRE', cold:'FROST', elec:'THUNDER', wind:'GALE', holy:'HOLY', dark:'DARK', phys:'SKILL' };
// 경고는 공격 중에도 겹칠 수 있어 따로 보관한다. 화면에서 떼면 CSS 애니메이션도 끝난다.
const cutInViews = new Map();
function cutInView(warn) {
  if (cutInViews.has(warn)) return cutInViews.get(warn);
  const el = document.createElement('div');
  el.innerHTML = `<div class="ci-band"><canvas width="256" height="1"></canvas><i class="ci-lines"></i>${warn ? '<i class="ci-tape"></i>' : ''}<img class="${warn ? 'ci-mon' : 'ci-card'}" alt=""><b class="ci-word"></b><span class="ci-name"></span></div>`;
  const view = { el, image: el.querySelector('img'), word: el.querySelector('b'), name: el.querySelector('span'),
    ctx: el.querySelector('canvas').getContext('2d', { willReadFrequently: true }) };
  if (!view.ctx) el.querySelector('.ci-band').style.backgroundColor = warn ? '#780a1e' : '#31194a';
  cutInViews.set(warn, view);
  return view;
}
// 긴 띠 전체에 그라데이션을 다시 칠하지 않고 색상이 바뀔 때만 한 줄을 갱신한다.
function shadeCutIn(view, warn, color) {
  if (view.color === color || !view.ctx) return;
  view.color = color;
  const ctx = view.ctx, gradient = ctx.createLinearGradient(0, 0, 256, 0);
  const edge = warn ? 'rgba(40,4,10,.97)' : 'rgba(20,10,40,.96)';
  // 기존 color-mix와 같은 비율로 속성색 55%와 #1a0f2e를 섞는다.
  const rgb = [26, 15, 46].map((v, i) => Math.round(v * .45 + parseInt(color.slice(i * 2 + 1, i * 2 + 3), 16) * .55));
  gradient.addColorStop(0, edge);
  gradient.addColorStop(warn ? .5 : .55, warn ? 'rgba(120,10,30,.95)' : 'rgb(' + rgb.join(',') + ')');
  gradient.addColorStop(1, edge);
  ctx.clearRect(0, 0, 256, 1);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 1);
}
function showCutIn(kind, src, word, name, light, color) {
  const warn = kind === 'warn', view = cutInView(warn);
  const { el, image } = view;
  shadeCutIn(view, warn, color);
  el.className = 'cutin ' + kind;
  el.style.setProperty('--c1', light);
  el.style.setProperty('--c2', color);
  if (image.getAttribute('src') !== src) image.src = src;
  setText(view.word, word);
  setText(view.name, name);
  app.append(el);
  if (view.timer) {
    clearTimeout(view.timer);
    cardTimers.delete(view.timer);
  }
  view.timer = cardLater(() => { view.timer = null; el.remove(); }, warn ? 1000 : 700);
}
function cutIn(kind, element = 'phys') {
  const now = performance.now();
  const jobArt = realSrc(CARDFX[`j-${heroJob}`]);
  if (!cutinOn || lowFx() || now - cutinAt < 3500 || !jobArt) return;
  cutinAt = now;
  const col = ELEM_COLOR[element] || ELEM_COLOR.phys;
  const critical = kind === 'crit';
  showCutIn(kind, jobArt, critical ? 'CRITICAL!' : (ELEM_NAME[element] || 'SKILL') + '!',
    $('#hero-name').textContent, col[0], critical ? '#ffb02e' : col[1]);
}

// 내 카드가 대상으로 짧게 돌진(가로는 반쯤만)
function lungeTo(el) {
  const hc = $('#hero-card'); if (!el) return restart(hc, 'lunge', 340);
  const a = FXP.hitBox(hc, combatActors()), b = FXP.hitBox(el, combatActors());
  hc.style.setProperty('--lx', `${(b.x - a.x) * .12}px`); hc.style.setProperty('--ly', `${(b.y - a.y) * .16}px`);
  restart(hc, 'lunge', 340);
}
// 한 프레임의 마지막 타수만 표시하고, 실제 타격 시간에 맞춰 게이지를 갱신한다.
const comboBox = $('#combo'), comboCount = comboBox.querySelector('b'), comboBar = comboBox.querySelector('i');
let comboHide = 0, comboPulse, comboDrain;
function hideCombo() {
  clearTimeout(comboHide);
  comboPulse?.cancel(); comboDrain?.cancel();
  comboBox.hidden = true;
  comboBox.className = '';
}
function showCombo(n) {
  const remaining = COMBO_WINDOW - (performance.now() - comboAt);
  if (n < 2 || remaining <= 0) return hideCombo();
  clearTimeout(comboHide);
  comboPulse?.cancel(); comboDrain?.cancel();
  comboBox.hidden = false;
  comboBox.className = n >= 10 ? 'on hot' : n >= 5 ? 'on warm' : 'on';
  if (n >= 100) comboBox.classList.add(n >= 1000 ? 'wide' : 'triple');
  setText(comboCount, n);
  if (!lowFx() && comboBar.animate) {
    comboPulse = comboCount.animate([{transform:'scale(1.1)'},{transform:'scale(1)'}], {duration:150,easing:'ease-out'});
    comboDrain = comboBar.animate([{transform:'scaleX(' + remaining / COMBO_WINDOW + ')'},{transform:'scaleX(0)'}], {duration:remaining,fill:'forwards'});
  }
  comboHide = setTimeout(hideCombo, remaining);
}

// ── 보상 카드: 드랍·경험치·크레딧을 등급별 카드로 ──
let roundLoot = [];
function rewardOf(e) {
  const name = String(e.item || ''), gain = e.gain || '';
  const tier = gain === 'credit' ? 'credit' : gain === 'exp' ? 'exp'
    : /\bPeerless\b/i.test(name) ? 'peerless' : /\bLegendary\b/i.test(name) ? 'legendary'
    : /\b(?:Magnificent|Exquisite)\b/i.test(name) ? 'epic' : /\bSuperior\b/i.test(name) ? 'rare' : 'common';
  const icon = gain === 'credit' ? '💰' : gain === 'exp' ? '✨'
    : /potion|draught|elixir|drink/i.test(name) ? '⚗' : /scroll/i.test(name) ? '📜' : /infusion/i.test(name) ? '🧪'
    : /crystal|shard|gem/i.test(name) ? '💎' : /token|artifact|figurine|trophy/i.test(name) ? '🏆'
    : /\b(?:Average|Fair|Superior|Exquisite|Magnificent|Legendary|Peerless|Crude)\b/i.test(name) ? '⚔' : '✦';
  return { name, tier, icon, color: e.color || '' };
}
const TIER_LABEL = { peerless:'PEERLESS', legendary:'LEGENDARY', epic:'EPIC', rare:'RARE', common:'ITEM', credit:'CREDIT', exp:'EXP' };
function rewardCard(r) {
  const el = document.createElement('div'); el.className = `reward t-${r.tier}`; el.title = r.name;
  el.innerHTML = `<i class="holo"></i><b class="rw-icon">${r.icon}</b><span class="rw-name">${esc(r.name)}</span><em class="rw-tier">${TIER_LABEL[r.tier]}</em>`;
  if (r.color && r.tier !== 'credit' && r.tier !== 'exp') el.style.setProperty('--ic', r.color);
  return el;
}
function showReward(r) {
  const tray = $('#loot');
  if (!tray || getComputedStyle(tray).display === 'none') {   // 좁은 화면은 예전처럼 글자 알림
    const d = document.createElement('div'); d.className = 'drop'; d.textContent = `${r.icon} ${r.name}`;
    d.style.top = `${560 - (document.querySelectorAll('.drop').length * 40)}px`;
    if (r.color) d.style.color = r.color;
    app.append(d); setTimeout(() => d.remove(), 2300); return;
  }
  const el = rewardCard(r); el.classList.add('in');
  tray.prepend(el);
  while (tray.children.length > 6) tray.lastChild.remove();
  if (/peerless|legendary/.test(r.tier)) { showBanner(TIER_LABEL[r.tier] + '!'); }
}
function renderLootInResult() {
  const box = $('#result-loot'); if (!box) return;
  const order = ['peerless','legendary','epic','rare','common','credit','exp'];
  const list = [...roundLoot].sort((a, b) => order.indexOf(a.tier) - order.indexOf(b.tier)).slice(0, 12);
  box.replaceChildren(...list.map((r, i) => { const el = rewardCard(r); el.style.animationDelay = `${i * 90}ms`; el.classList.add('deal'); return el; }));
  box.hidden = !list.length;
}

// ── 이벤트(타격·피격·아이템·드랍) ──
function nameOf(id) { return cards.get(id)?.querySelector('.name')?.textContent || '몬스터'; }
// Only presentation waits. JPX, commands and incoming state keep running.
const CUE_AFTER = 35, SPELL_LIMIT = 150;
let pendingSpell = null, warmSignature = '';
const spellArt = new Map();
function prepareElement(element) {
  if (!Object.hasOwn(ELEM_FX,element)) return Promise.resolve();
  if (!spellArt.has(element)) {
    const keys = element === 'phys' ? ['slash','cross'] : [element];
    const work = FXP.prepareSpell([...keys,'spark','crit'], ELEM_COLOR[element]);
    spellArt.set(element, work);
    work.then(() => spellArt.set(element,null));
  }
  return spellArt.get(element);
}
function warmElements(player) {
  const elements = player?.warmElements || [];
  const signature = elements.join(',');
  if (!signature || signature === warmSignature) return;
  warmSignature = signature;
  const idle = window.requestIdleCallback || (fn => setTimeout(fn, 40));
  const queue = [...elements];
  function next() {
    if (signature !== warmSignature || !queue.length) return;
    prepareElement(queue.shift());
    if (queue.length) idle(next);
  }
  idle(next);
}
function cancelSpell() {
  if (!pendingSpell) return;
  clearTimeout(pendingSpell.timer);
  clearTimeout(pendingSpell.cue);
  pendingSpell = null;
}
function releaseSpell(spell) {
  if (!spell || pendingSpell !== spell) return;
  cancelSpell();
  if (spell.round !== lastRound || document.hidden) return;
  if (spell.hits.length) FXP.hitBox($('#hero-card'), combatActors());
  cutIn('skill',spell.element);
  for (const event of spell.hits) presentHit(event);
}
function beginSpell(element) {
  const waiting = [prepareElement(element)];
  if (cutinOn && !lowFx() && performance.now() - cutinAt >= 3500) waiting.push(preparingHero);
  if (soundEnabled && audio?.state === 'running') waiting.push(loadPackSound(element),loadPackSound('crit'));
  if (!waiting.some(Boolean)) { cutIn('skill', element); return; }
  const spell = pendingSpell = {element, round:lastRound, hits:[], start:performance.now()};
  const stillWaiting = () => pendingSpell === spell && performance.now()-spell.start < SPELL_LIMIT;
  spell.cue = setTimeout(() => { if (stillWaiting()) castSound(element, stillWaiting); }, CUE_AFTER);
  spell.timer = setTimeout(() => releaseSpell(spell), SPELL_LIMIT);
  Promise.allSettled(waiting).then(() => releaseSpell(spell));
}
document.addEventListener('visibilitychange', () => { if (document.hidden) cancelSpell(); });
addEventListener('pagehide', cancelSpell);

function presentHit(event) {
  const el = cards.get(event.id); if (!el) return;
  hitFx(el, event);
  damageOn(el, event.amount, event.critical);
  hitSound(event.element, event.critical, event.action === 'normal');
  const c = bumpCombo(), nm = esc(nameOf(event.id)); pendingCombo = c;
  feed(`<em>${nm}</em>에게 ${fmt(event.amount)} 피해${event.critical ? ' (치명타)' : ''}`);
  log(event.critical ? '✸' : '⚔', `${nm}에게 <b>${fmt(event.amount)}</b> 피해`);
  if (c > 2 && c % 3 === 0) log('✦', `${c} COMBO!`, 'gold');
}
function onEvent(event) {
  if (event.kind === 'player-action') {
    releaseSpell(pendingSpell);
    if (saintMode) saintSkill03();
    if (event.action === 'skill') {
      // 컷인을 붙이기 전에 이 프레임의 카드 위치를 한 번만 측정한다.
      castFx(event.element);
      if (event.element && event.element !== 'phys' && Object.hasOwn(ELEM_FX,event.element) && !document.hidden) beginSpell(event.element);
      else { castSound(event.element); cutIn('skill', event.element); }
    } else playSfx('swing');
    lungeTo(cards.get(targetId));
    return;
  }
  if (event.kind === 'monster-hit') {
    if (pendingSpell && event.action !== 'normal' && (!event.element || event.element === pendingSpell.element) &&
        performance.now() - pendingSpell.start < SPELL_LIMIT) {
      pendingSpell.hits.push(event);
      if (pendingSpell.hits.length >= 32) releaseSpell(pendingSpell);
    } else {
      releaseSpell(pendingSpell);
      presentHit(event);
    }
    return;
  }
  if (event.kind === 'player-hit') {
    const att = cards.get(event.attackerId);
    hurtFx(att, event.amount, event.critical);
    feed(`${att ? `<em>${esc(nameOf(event.attackerId))}</em>의 공격 · ` : ''}${fmt(event.amount)} 피해를 받음`);
    log('🛡', `${att ? esc(nameOf(event.attackerId)) + '에게 ' : ''}<b>${fmt(event.amount)}</b> 피격`);
    return;
  }
  if (event.kind === 'item') {
    playBuf(event.item === 'scroll' ? 'scroll' : 'potion', .7); healFx();
    log(event.item === 'scroll' ? '📜' : '⚗', `${esc(event.name || (event.item === 'scroll' ? '스크롤' : '포션'))} 사용`, 'heal');
    return;
  }
  if (event.kind === 'drop') {
    const r = rewardOf(event);
    playSfx('gem', { heavy: r.tier !== 'exp' && r.tier !== 'credit' && r.tier !== 'common' });
    log(r.icon, esc(event.item), 'gold');
    roundLoot.push(r); if (roundLoot.length > 40) roundLoot.shift();
    showReward(r, event);
  }
}
// ── 버튼 연결(횡스크롤과 같은 메시지) ──
document.querySelectorAll('.act[data-cmd]').forEach(b => b.addEventListener('click', () => post('command', { key: b.dataset.cmd })));
$('#jpx-main').addEventListener('click', () => post('jpx-toggle'));
$('#jpx-panel').addEventListener('click', () => post('jpx-panel'));
const stopNotice = document.createElement('div');
stopNotice.id = 'jpx-reason';
stopNotice.setAttribute('role','status');
stopNotice.hidden = true;
$('#actions').append(stopNotice);
function renderJpx(state) {
  // JPX
  const jpx = state.jpx, jb = $('#jpx-main');
  updateActions(jpx, state.jpxPanel);
  jb.hidden = !jpx; $('#jpx-panel').hidden = !state.jpxPanel;
  setText($('#jpx-panel'), state.jpxPanel?.view === 'full' ? 'JPX 창 닫기' : 'JPX 창');
  stopNotice.hidden = !jpx?.stop;
  if (!jpx?.stop) setText(stopNotice,'');
  if (jpx) {
    const mode = /AUTO/.test(jpx.mode) ? 'AUTO' : /MANUAL/.test(jpx.mode) ? 'MANUAL' : 'JPX';
    setText($('#jpx-mode'), mode); setText($('#jpx-delay'), jpx.delay ? `${jpx.delay}ms` : '—');
    jb.classList.toggle('mode-auto', mode === 'AUTO');
    const stop = String(jpx.stop || '').trim(); jb.classList.toggle('jpx-stop', !!stop);
    if (stop) {
      setText($('#jpx-delay'), '멈춤');
      setText(stopNotice, stop);
    }
    jb.title = stop ? `JPX 멈춤: ${stop}` : 'JPX 수동/자동 전환';
  }
  reportJpxRect();
}
let pressTimer;
function reportJpxRect() {
  const jb = $('#jpx-main');
  if (jb.hidden || actionDock.hidden) return;
  const r = jb.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const rect = {x:r.left,y:r.top,w:r.width,h:r.height};
  const sig = JSON.stringify(rect); if (sig === lastJpxRect) return; lastJpxRect = sig;
  post('jpx-rect', rect);
}
$('#sound-toggle').addEventListener('click', () => post('sound-toggle'));
$('#refresh-button').addEventListener('click', () => post('refresh'));
$('#settings-refresh').addEventListener('click', () => post('refresh'));
$('#close-button').addEventListener('click', () => { leaveMusic(); parent.postMessage({ type: 'hv-side-scroll-test:close' }, '*'); });
const toggleSheet = (id, other) => { const p = $(id); p.hidden = !p.hidden; $(other).hidden = true; };
$('#settings-button').addEventListener('click', () => toggleSheet('#settings-panel', '#deco'));
$('#deco-button').addEventListener('click', () => toggleSheet('#deco', '#settings-panel'));
$('#settings-close').addEventListener('click', () => { $('#settings-panel').hidden = true; });
$('#hero-char').addEventListener('change', e => post('setting', { key: 'heroChar', value: e.target.value }));
document.querySelectorAll('#map-opts [data-map]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('#map-opts [data-map]').forEach(x => x.classList.toggle('on', x === b));
  unlockAudio(); post('setting', { key: 'map', value: b.dataset.map });
}));
var settingsDragging = false, bgmLastOn = .5, bgmLocalUntil = 0;
{ const r = $('#bgm-vol');
  r.addEventListener('input', () => { settingsDragging = true; bgmLocalUntil = performance.now() + 4000; const v = +r.value / 100; setText($('#bgm-text'), v ? `${r.value}%` : '끔'); bgmVol = v; if (bgmNode && audio) bgmNode.g.gain.setTargetAtTime(bgmLevel(), audio.currentTime, .1); unlockAudio(); playBgm(); });
  r.addEventListener('change', () => { settingsDragging = false; post('setting', { key: 'bgm', value: +r.value / 100 }); }); }
function syncBgmToggle() { const t = $('#bgm-toggle'); const on = bgmVol > 0; t.classList.toggle('is-off', !on); t.setAttribute('aria-pressed', String(on)); if (on) bgmLastOn = bgmVol; }
$('#bgm-toggle').addEventListener('click', () => {
  const v = bgmVol > 0 ? 0 : (bgmLastOn || .5);
  bgmLocalUntil = performance.now() + 4000; unlockAudio(); bgmVol = v; syncBgmToggle(); setBgmVol(v); playBgm();
  post('setting', { key: 'bgm', value: v });
});
setInterval(syncBgmToggle, 500);
(function soundPackSelect() {
  const sel = $('#sound-pack');
  for (const [id, p] of Object.entries(SOUND_PACKS)) sel.append(new Option(p.label || id, id));
  sel.value = soundPack;
  sel.addEventListener('change', () => { setSoundPack(sel.value); unlockAudio(); post('setting', { key: 'soundPack', value: sel.value }); setTimeout(() => playBuf('hit', .7), 150); });
})();
$('#sound-hint').addEventListener('click', unlockAudio);
$('#res-keep').addEventListener('click', e => resArm(e.currentTarget, '선택한 것만 남기기', () => post('res-keep', { skip: [...uncheckedIn('#res-maps'), ...uncheckedIn('#res-sfx')] })));
$('#res-reset').addEventListener('click', e => resArm(e.currentTarget, '초기화(전부 다시 받기)', () => post('res-reset')));
// 연출 강도: 낮음(가독성 연출만) · 보통 · 높음(굴절·배경 깊이·환경 입자 많이)
// The sandboxed frame has no persistent storage. Use the parent settings store.
let effectsLoaded = false;
function markFxLevel() {
  $('#fx-level').querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.l === FXP.level));
}
markFxLevel();
$('#fx-level').addEventListener('click', e => {
  const b = e.target.closest('button[data-l]');
  if (!b) return;
  FXP.setLevel(+b.dataset.l);
  markFxLevel();
  post('setting', { key: 'fxLevel', value: +b.dataset.l });
});
$('#cutin-toggle').addEventListener('change', e => {
  cutinOn = e.target.checked;
  post('setting', { key: 'cutin', value: cutinOn });
  if (cutinOn) { cutinAt = 0; cutIn('skill', 'holy'); }
});
// 결과창
const showNative = () => { leaveMusic(); result.hidden = true; resultDismissedFor = lastCompletion; post('show-native'); };
$('#result-native').addEventListener('click', showNative);
$('#result-text').addEventListener('click', showNative);
$('#result-close').addEventListener('click', () => { result.hidden = true; resultDismissedFor = lastCompletion; post('continue'); });
document.addEventListener('keydown', e => {
  if (!result.hidden && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); $('#result-close').click(); }
  if (e.key === 'Escape') { leaveMusic(); parent.postMessage({ type: 'hv-side-scroll-test:close' }, '*'); }
});
// 키 입력은 핸버스 페이지로 넘긴다(JPX·jpx-plus 단축키)
for (const kind of ['keydown', 'keypress', 'keyup']) addEventListener(kind, e => {
  if (e.defaultPrevented || e.key === 'Escape' || e.isComposing) return;
  const t = e.target; if (t?.closest?.('#settings-panel, #actions') || (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName))) return;
  post('key', { kind, key: e.key, code: e.code, keyCode: e.keyCode, which: e.which, charCode: e.charCode, shift: e.shiftKey, ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey, repeat: e.repeat });
});

addEventListener('message', event => {
  if (event.source !== parent || !event.data || typeof event.data !== 'object') return;
  const { type } = event.data;
  // Some Chromium resizes deliver a bottom-edge click to the iframe element only.
  if (type === 'hv-side-scroll:frame-click') {
    const {x,y}=event.data;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const target=document.elementFromPoint(x,y);
    const control=target?.closest('#actions button, #settings-panel button, #settings-panel summary, #settings-panel label, #settings-button, #quickbar button, #roster .roster-card, #foes .foe, .enemy');
    if (control && !control.disabled) control.click();
    return;
  }
  if (type === 'hv-side-scroll:resource-progress') {
    setText($('#res-status'), event.data.busy);
    return;
  }
  if (type === 'hv-side-scroll:pack' && typeof event.data.name === 'string') onPack(event.data.name, event.data.data);
  if (type === 'hv-side-scroll:cardfx' && event.data.fx && typeof event.data.fx === 'object') {
    // 카드 그림 묶음이 도착: 합치고 지금 화면을 다시 그린다
    CARDFX = { ...CARDFX, ...event.data.fx };
    if (CARDFX.cardback) document.documentElement.style.setProperty('--cardback', `url("${CARDFX.cardback}")`);
    heroSig = ''; sigFoes = ''; const mid = mapId; mapId = ''; if (lastState) applyState(lastState); else if (mid) applyMap(mid);
  }
  if (type === 'hv-side-scroll:state') applyState(event.data);
  if (type === 'hv-side-scroll:sfx') playSfx(String(event.data.name), event.data);
  if (type === 'hv-side-scroll:jpx-status') {
    if (lastState) { lastState.jpx = event.data.jpx; lastState.jpxPanel = event.data.jpxPanel; }
    renderJpx(event.data);
  }
  if (type === 'hv-side-scroll:jpx-press') {
    clearTimeout(pressTimer);
    modeButton.classList.add('pressed');
    pressTimer=setTimeout(()=>modeButton.classList.remove('pressed'),130);
  }
  if (type === 'hv-side-scroll:gesture' && audio?.state !== 'running') unlockAudio('relay');
  if (type === 'hv-side-scroll:events' && Array.isArray(event.data.events)) event.data.events.forEach(onEvent);
});
fit();
post('ready');
