// 헨버스 카드배틀 화면 (iframe 안에서 동작)
// 부모 스크립트(횡스크롤 엔진에서 갈라져 나옴)가 보내는 메시지: asset(그림 1회), state(전투 상태), events(타격·피격), sfx
const $ = selector => document.querySelector(selector);
const app = $('#app');
const foesEl = $('#foes');
const banner = $('#banner');
const result = $('#result');
const assets = new Map();
const STAGES = (() => { try { return __HVS_STAGES__; } catch { return {}; } })();
const BGM = (() => { try { return __HVS_BGM__; } catch { return {}; } })();
const SOUND_PACKS = (() => { try { return __HVS_SOUNDS__; } catch { return {}; } })();
const FX = (() => { try { return __HVS_FX__; } catch { return {}; } })();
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
let combo = 0, comboAt = 0;
function bumpCombo() { const now = performance.now(); combo = now - comboAt < 1600 ? combo + 1 : 1; comboAt = now; return combo; }

// ── 적 카드 ──
const cards = new Map();   // id → element
let lastRound = 0, sigFoes = '';
function cardArt(m) { return m.card || m.portrait || ''; }
function makeFoe(m) {
  const el = document.createElement('article');
  el.className = 'card foe drawing';
  el.innerHTML = '<div class="frame"><div class="num"></div><div class="art"><img alt=""></div><div class="name"></div><div class="cbar"><u></u></div><i class="holo"></i><i class="glare"></i></div><b class="gem"></b><div class="cback"></div><div class="fxl"></div>';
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
  for (const el of [...cards.values(), ...app.querySelectorAll(':scope > .ghost, :scope > .cutin')]) {
    for (const a of el.getAnimations({ subtree: true })) { a.onfinish = null; a.oncancel = null; a.cancel(); }
    el.remove();
  }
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
  const delay = drawQueue++ * 110; drawResetAt = now + 700;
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
    ], { duration: 720, delay, easing: 'cubic-bezier(.25,.8,.25,1)', fill: 'backwards' });
    cardLater(() => { if (soundEnabled) playBuf('swing', .22); restart(foesEl.closest('.app').querySelector('.deck'), 'give', 260); }, delay);
    cardLater(() => { if (soundEnabled) playBuf('gem', .18); }, delay + 560);
    a.onfinish = () => { el.classList.remove('flying'); FXP.bounce(el.querySelector('.frame') || el); };
    a.oncancel = () => el.classList.remove('flying');
  });
  return delay + 720;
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
  const el = document.createElement('div'); el.className = 'cutin warn';
  el.style.setProperty('--c1', '#ffe2a0'); el.style.setProperty('--c2', '#ff2a48');
  el.innerHTML = `<div class="ci-band"><i class="ci-lines"></i><i class="ci-tape"></i><img class="ci-mon" alt=""><b class="ci-word">WARNING</b><span class="ci-name">${esc(m.name || 'NAMED')}</span></div>`;
  el.querySelector('img').src = cardArt(m);
  app.append(el); playBuf('named', .7);
  setTimeout(() => el.remove(), 1000);
}

let targetId = '';
function setTarget(id) { targetId = id; for (const [k, el] of cards) el.classList.toggle('target', k === id && !el.classList.contains('dead')); }
function renderFoes(list) {
  const items = [...list].sort((a, b) => String(a.slot).localeCompare(String(b.slot)));
  const sig = JSON.stringify(items.map(m => [m.id, m.name, m.hp, isDead(m), Boolean(cardArt(m)), m.rarity]));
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
    setText(el.querySelector('.num'), roman(i + 1));
    setText(el.querySelector('.name'), m.name || '몬스터');
    el.title = m.name || '';
    setText(el.querySelector('.gem'), m.slot || '');
    const img = el.querySelector('img'), src = cardArt(m);
    if (src && img.getAttribute('src') !== src) img.src = src;
    img.style.visibility = src ? '' : 'hidden';
    const hp = Number.isFinite(m.hp) ? Math.max(0, Math.min(100, m.hp)) : (isDead(m) ? 0 : 100);
    el.querySelector('.cbar').style.setProperty('--r', `${hp}%`);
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
  d.style.left = `${40 + Math.random() * 20}%`;
  el.querySelector('.fxl').append(d);
  setTimeout(() => d.remove(), 1000);
}


// ── 캐릭터 6프레임 공식(횡스크롤과 같음): 0·1 대기, 2 공격·스킬, 3 피격, 4·5 HP 30% 이하 ──
let heroCardArt = (() => { try { return localStorage.getItem('hvcb-herocard') !== '0'; } catch { return true; } })(), heroJob = '', heroHpLow = false;
let heroKeys = [], heroWounded = false, heroMode = 'idle', heroModeUntil = 0, heroTick = 0;
const heroSrc = i => assets.get(heroKeys[Math.min(i, heroKeys.length - 1)] || '') || '';
function drawHero() {
  if (!heroKeys.length) return;
  const six = heroKeys.length >= 6;
  if (heroMode !== 'idle' && performance.now() > heroModeUntil) heroMode = 'idle';
  const i = heroMode === 'skill' ? 2 : heroMode === 'hit' ? (six ? 3 : 1) : heroWounded ? 4 + (heroTick % 2) : heroTick % 2;
  const img = $('#hero-art'), card = heroCardArt && CARDFX[`j-${heroJob}`];
  $('#hero-card').classList.toggle('own', Boolean(card)); $('#hero-card').classList.toggle('wounded', heroWounded || (heroHpLow && Boolean(card)));
  const src = card || heroSrc(i);
  if (src && img.getAttribute('src') !== src) img.src = src;
}
function heroPose(mode, ms) { heroMode = mode; heroModeUntil = performance.now() + ms; drawHero(); setTimeout(drawHero, ms + 20); }
setInterval(() => { heroTick++; drawHero(); }, 480);

// ── 내 카드 · 프로필 ──
let heroSig = '';
const JOB_TITLE = { 'shield-knight':'THE KNIGHT', 'two-handed':'THE WARRIOR', 'dagger-rogue':'THE ROGUE', katana:'THE SAMURAI', 'katana-warrior':'THE SAMURAI', mace:'THE PALADIN', 'mace-warrior':'THE PALADIN', saint:'THE SAINT',
  'fire-mage':'THE MAGICIAN', 'ice-mage':'THE MAGICIAN', 'lightning-mage':'THE MAGICIAN', 'wind-mage':'THE MAGICIAN', 'dark-witch':'THE WITCH', mage:'THE MAGICIAN' };
function setHero(p) {
  if (!p) return;
  heroKeys = p.frameKeys || [];
  heroWounded = Number.isFinite(p.hp?.ratio) && p.hp.ratio <= .3 && heroKeys.length >= 6;
  heroJob = p.char || p.job || ''; heroHpLow = Number.isFinite(p.hp?.ratio) && p.hp.ratio <= .3;
  const src = heroSrc(0);
  const av = (heroCardArt && CARDFX[`j-${heroJob}`]) || src;
  if (av && av !== heroSig) { heroSig = av; const a = $('#avatar'); a.style.backgroundImage = `url("${av}")`; a.classList.toggle('own', av !== src); figureBox(heroSrc(2)); figureBox(src); }
  drawHero();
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
    b.append(img); b.addEventListener('click', () => post('quick', { index })); return b;
  }));
}
let heroOptSig = '';
function renderHeroOptions(options, current) {
  const sig = JSON.stringify([options.map(o => [o.k, o.chars.length]), current.style, current.char]);
  if (sig === heroOptSig) return; heroOptSig = sig;
  const st = $('#hero-style'), ch = $('#hero-char');
  st.replaceChildren(...options.map(o => new Option(o.label, o.k, false, o.k === current.style)));
  const pack = options.find(o => o.k === current.style) || options[0];
  ch.replaceChildren(new Option('자동 (JPX 직업)', 'auto'), ...pack.chars.map(c => new Option(c.label, c.id)));
  ch.value = pack.chars.some(c => c.id === current.char) ? current.char : 'auto';
}

// ── 맵: 맵 그림을 방 배경으로(흐리게) ──
// ── 에셋 묶음(0.8.0): 맵(홀 배경·음악)·효과음 묶음이 도착하면 바로 끼운다 ──
const HALLS = {};
function onPack(name, data) {
  if (!data || typeof data !== 'object') return;
  if (name.startsWith('map-')) {
    const id = name.slice(4);
    if (data.stage) STAGES[id] = data.stage; if (data.hall) HALLS[id] = data.hall; if (data.bgm) BGM[id] = data.bgm;
    bgmBufs.delete(id);
    if (id === mapId) { mapId = ''; applyMap(id); }
  } else if (name.startsWith('sfx-')) {
    const id = name.slice(4);
    SOUND_PACKS[id] = { ...(SOUND_PACKS[id] || { label: id, volume: {} }), files: data.files || {} };
    for (const k of [...packBufs.keys()]) if (k.startsWith(id + ':')) packBufs.delete(k);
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
  const main = $('#res-main'), sub = $('#res-sub');
  if (!main.options.length) {
    for (const j of r.jobs) main.append(new Option(j.label, j.id));
    sub.append(new Option('없음', '')); for (const j of r.jobs) sub.append(new Option(j.label, j.id));
    main.value = r.main || r.jobs[0].id; sub.value = r.sub || '';
  }
  const sig = JSON.stringify([r.main, r.sub, r.extra, (r.packs || []).map(p => [p.name, p.keep])]);
  if (sig !== resSig) {
    resSig = sig;
    if (r.main && document.activeElement !== main) main.value = r.main;
    if (document.activeElement !== sub) sub.value = r.sub || '';
    const ex = $('#res-extra'), mp = $('#res-maps'), sf = $('#res-sfx');
    ex.replaceChildren(); mp.replaceChildren(); sf.replaceChildren();
    for (const j of r.jobs) checkRow(ex, j.id, j.label, (r.extra || []).includes(j.id));
    for (const p of r.packs || []) checkRow(p.cat === 'map' ? mp : sf, p.name, p.label, p.keep, ` ${p.kb >= 1024 ? (p.kb / 1024).toFixed(1) + 'MB' : p.kb + 'KB'}`);
  }
  const extraN = (r.extra || []).length, jl = id => r.jobs.find(j => j.id === id)?.label || id;
  const kept = r.main ? `지금: ${jl(r.main)}${r.sub ? ' + ' + jl(r.sub) : ''}${extraN ? ` + 추가 ${extraN}` : ''}만 남김` : '지금: 전체 직업 사용';
  setText($('#res-status'), r.busy || `${kept} · 저장된 그림 ${r.count}/${r.total}개 (${r.mb}MB)`);
  box.classList.toggle('is-busy', !!r.busy);
}
function resArm(btn, label, run) {
  if (resArmed === btn.id) { clearTimeout(resArmTimer); resArmed = ''; btn.textContent = label; run(); return; }
  resArmed = btn.id; btn.textContent = '한 번 더 누르면 실행';
  clearTimeout(resArmTimer); resArmTimer = setTimeout(() => { resArmed = ''; btn.textContent = label; }, 3000);
}
const checkedIn = sel => [...document.querySelectorAll(`${sel} input:checked`)].map(c => c.value);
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
  else ra.style.backgroundImage = STAGES[id] ? `url("${STAGES[id]}")` : '';
  app.dataset.map = id; FXP.setEnv(id);
  playBgm();
}

// ── 상태 적용 ──
let resultDismissedFor = '', lastCompletion = '';
function resolveAssets(state) {
  (state.monsters || []).forEach(m => { m.portrait = realSrc(m.portraitKey && assets.get(m.portraitKey)); m.card = realSrc(m.cardKey && assets.get(m.cardKey)) || m.portrait;
    // 카드배틀 전용 네임드 카드 그림(assets/cardfx/n-<키>.webp)이 있으면 그걸 쓴다
    const ck = String(m.cardKey || ''), nk = ck.replace(/^(?:named-icon|card-elite):/, ''), ok = ck.replace(/^card-normal:/, '');
    const own = /^card-normal:/.test(ck) ? CARDFX[`o-${ok}`] : CARDFX[`n-${nk}`];
    if (own) { m.card = own; m.ownArt = true; } });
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
  if (state.heroOptions) renderHeroOptions(state.heroOptions, state.heroSetting || {});
  saintMode = state.player?.char === 'saint';
  hitVoiceOn = state.hitVoice !== false; heroStyleNow = state.player?.style || heroStyleNow;
  { const hv = $('#hit-voice'); if (hv && hv.checked !== hitVoiceOn) hv.checked = hitVoiceOn; }
  // JPX
  const jpx = state.jpx, jb = $('#jpx-main');
  jb.hidden = !jpx; $('#jpx-panel').hidden = !state.jpxPanel;
  setText($('#jpx-panel'), state.jpxPanel?.view === 'full' ? 'JPX 창 닫기' : 'JPX 창');
  if (jpx) {
    const mode = /AUTO/.test(jpx.mode) ? 'AUTO' : /MANUAL/.test(jpx.mode) ? 'MANUAL' : 'JPX';
    setText($('#jpx-mode'), mode); setText($('#jpx-delay'), jpx.delay ? `${jpx.delay}ms` : '—');
    jb.classList.toggle('mode-auto', mode === 'AUTO');
    const stop = String(jpx.stop || '').trim(); jb.classList.toggle('jpx-stop', !!stop);
    if (stop) setText($('#jpx-delay'), '멈춤');
    jb.title = stop ? `JPX 멈춤: ${stop}` : 'JPX 수동/자동 전환';
  }
  reportJpxRect();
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
    if (lastRound) { showBanner(`ROUND ${roman(round)}`); playSfx('round'); }
    log('✧', `ROUND ${roman(round)} 시작`, 'gold');
    lastRound = round; combo = 0; roundLoot = []; FXP.clearTransient(); FXP.clearDecals(); $('#loot')?.replaceChildren();
    cancelAnimationFrame(hudFrame); hudFrame = 0; pendingFeed = ''; pendingCombo = 0;
    clearTimeout(comboHide); $('#combo').className = '';
    $('#hero-card').querySelectorAll('.dmg').forEach(n => n.remove());
    discardCards();
    // 지난 라운드에 남은 연출 조각(불꽃·고리·그림자 카드·컷인)을 비운다: 라운드가 쌓여도 화면이 무거워지지 않게
    fxLayer.replaceChildren(); app.querySelectorAll(':scope > .ghost, :scope > .cutin, :scope > .drop').forEach(n => n.remove());
  }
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


// ── 타격감: 이펙트 그림(검정 배경을 screen 합성) · 파편 · 화면 흔들림 · 히트스톱 · 플래시 ──
const fxLayer = document.createElement('div'); fxLayer.id = 'fx'; app.append(fxLayer);
// 연출 강화 모듈(fxplus.js): 강도는 설정의 '연출'(낮음·보통·높음)
FXP.init({ root: app, local: el => centerOf(el), stage: $('#room-art'), ambientHost: $('#room'), decalAfter: app.querySelector('.table'), zoomEls: () => [foesEl] });
FXP.setLevel((() => { try { const v = localStorage.getItem('hvcb-fx'); if (v !== null) return +v; } catch {} return matchMedia('(pointer: coarse)').matches ? 1 : 2; })());
const ELEM_COLOR = { phys:['#fff6d8','#ffd36a'], fire:['#fff1a8','#ff6a2a'], cold:['#e9fbff','#6fd3ff'], elec:['#f6eaff','#a77bff'], wind:['#eaffef','#4fe38f'], holy:['#fffbe6','#ffd45a'], dark:['#f0d9ff','#8a3cff'], heal:['#eafff2','#4fe38f'], blood:['#ffd9d9','#ff3b4e'] };
const ELEM_FX = { phys:'slash', fire:'fire', cold:'cold', elec:'elec', wind:'wind', holy:'holy', dark:'dark' };
const lowFx = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// app 좌표(디자인 px)로 요소의 가운데
function centerOf(el) {
  const a = app.getBoundingClientRect(), r = el.getBoundingClientRect(), s = a.width / app.offsetWidth || 1;
  return { x: (r.left + r.width / 2 - a.left) / s, y: (r.top + r.height / 2 - a.top) / s, w: r.width / s, h: r.height / s };
}
function sprite(name, at, size, { rot = 0, dur = 520, cls = '', hue = 0 } = {}) {
  const src = CARDFX[name]; if (!src) return null;
  const im = document.createElement('img'); im.src = src; im.alt = ''; im.className = `fxs ${cls}`;
  im.style.cssText = `left:${at.x}px;top:${at.y}px;width:${size}px;height:${size}px;--r:${rot}deg;animation-duration:${dur}ms;${hue ? `filter:hue-rotate(${hue}deg)` : ''}`;
  fxLayer.append(im); setTimeout(() => im.remove(), dur + 40); return im;
}
function sparks(at, n, colors, { speed = 160, size = 7, life = 520, gravity = 0, shard = false } = {}) {
  if (lowFx()) n = Math.ceil(n / 3);
  // 한꺼번에 너무 많으면(광역·연타) 새 불꽃을 줄인다: 휴대폰에서 DOM 조각이 쌓여 느려지지 않게
  const busy = fxLayer.childElementCount; if (busy > 160) return; if (busy > 90) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i'); p.className = shard ? 'shard' : 'spark';
    const a = Math.random() * Math.PI * 2, v = speed * (.45 + Math.random() * .75);
    const dx = Math.cos(a) * v, dy = Math.sin(a) * v + gravity;
    const sz = size * (.5 + Math.random());
    p.style.cssText = `left:${at.x}px;top:${at.y}px;width:${shard ? sz * 1.6 : sz}px;height:${shard ? sz * 2.2 : sz}px;--dx:${dx}px;--dy:${dy}px;--rot:${(Math.random() * 720 - 360) | 0}deg;--c1:${colors[0]};--c2:${colors[1]};animation-duration:${life * (.7 + Math.random() * .5)}ms`;
    fxLayer.append(p); setTimeout(() => p.remove(), life * 1.25);
  }
}
function ring(at, size, color, dur = 420) {
  return FXP.ring(at, size * .1, size * .5, color, dur / 1000, 3);
}
function shake(power = 1) {
  if (lowFx() || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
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
  const c = FXP.hitBox(el, cards.values()), elem = ELEM_FX[event.element] ? event.element : 'phys', col = ELEM_COLOR[elem];
  const crit = Boolean(event.critical), big = c.w * 1.55;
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
  else sprite(ELEM_FX[elem], at, big * 1.05, { rot: (Math.random() * 30 - 15) | 0, dur: 560 });
  if (accent) sprite('spark', at, big * .8, { rot: (Math.random() * 90) | 0, dur: 300, cls: 'pop' });
  sparks(at, accent ? (crit ? 26 : 14) : 2, col, { speed: crit ? 260 : 170, size: crit ? 9 : 7, gravity: 40 });
  ring(at, c.w * (crit ? 1.9 : 1.3), col[1], crit ? 520 : 380);
  if (crit) {
    cutIn('crit', elem);
    if (accent) sprite('crit', at, big * 1.5, { dur: 700, cls: 'boom' });
    shake(2.2);
  } else shake(event.amount > 5000 ? 1.2 : .6);
}
function killFx(el, last = false) {
  const c = centerOf(el);
  FXP.kill({ el: el.querySelector('.frame') || el, at: { ...c, floor: c.y + c.h * .52 }, elem: el._elem || 'phys', last });
  sprite('shatter', c, c.w * 2.1, { dur: 800, cls: 'boom' });
  sparks(c, FXP.detail('accent', c) ? 18 : 2, ['#fff4c8', '#d9a441'], { speed: 230, size: 10, life: 900, gravity: 120, shard: true });
  ring(c, c.w * 2.2, '#ffd36a', 600); shake(1.6);
  el.classList.add('shatter'); setTimeout(() => el.classList.remove('shatter'), 700);
}
function hurtFx(att, amount, crit) {
  const hc = $('#hero-card'), c = centerOf(hc);
  if (att) {
    const a = centerOf(att);
    att.style.setProperty('--lx', `${(c.x - a.x) * .18}px`); att.style.setProperty('--ly', `${(c.y - a.y) * .18}px`);
    restart(att, 'strike', 380);
  }
  cardLater(() => {
    restart(hc, 'hurt', 380); heroPose('hit', 380);
    sprite('slash', c, c.w * 1.7, { rot: 150, dur: 380, cls: 'cut', hue: 330 });
    sparks(c, crit ? 22 : 12, ELEM_COLOR.blood, { speed: 190, size: 7, gravity: 60 });
    shake(crit ? 2 : 1);   // 0.8.4: 맞을 때 화면 전체가 붉게 번쩍이던 것 제거
  }, att ? 150 : 0);
}
function castFx(element) {
  const hc = $('#hero-card'), c = centerOf(hc), col = ELEM_COLOR[element] || ELEM_COLOR.phys;
  if (!FXP.detail('cast', c)) return;
  const mc = document.createElement('i'); mc.className = 'circle';
  mc.style.cssText = `left:${c.x}px;top:${c.y + c.h * .38}px;width:${c.w * 1.8}px;height:${c.w * .7}px;--c:${col[1]}`;
  fxLayer.append(mc); setTimeout(() => mc.remove(), 900);
  sparks({ x: c.x, y: c.y + c.h * .3 }, 12, col, { speed: 90, size: 5, life: 800, gravity: -160 });
}
function healFx() {
  const hc = $('#hero-card'), c = centerOf(hc);
  sprite('heal', c, c.w * 1.8, { dur: 900, cls: 'rise' });
  sparks(c, 14, ELEM_COLOR.heal, { speed: 70, size: 6, life: 1000, gravity: -140 });
}

// ── 컷인: 스킬·치명타 때 내 캐릭터 상반신을 크게(6프레임 중 2번 공격 프레임 → 0번 대기로) ──
let cutinOn = (() => { try { return localStorage.getItem('hvcb-cutin') !== '0'; } catch { return true; } })();
let cutinAt = 0;
const ELEM_NAME = { fire:'FIRE', cold:'FROST', elec:'THUNDER', wind:'GALE', holy:'HOLY', dark:'DARK', phys:'SKILL' };
function cutIn(kind, element = 'phys') {
  const now = performance.now();
  const jobArt = heroCardArt && realSrc(CARDFX[`j-${heroJob}`]);
  if (!cutinOn || lowFx() || now - cutinAt < 3500 || (!heroKeys.length && !jobArt)) return;
  cutinAt = now;
  const col = ELEM_COLOR[element] || ELEM_COLOR.phys, f2 = heroSrc(2), f0 = heroSrc(0);
  const el = document.createElement('div'); el.className = `cutin ${kind}`;
  el.style.setProperty('--c1', col[0]); el.style.setProperty('--c2', kind === 'crit' ? '#ffb02e' : col[1]);
  el.innerHTML = `<div class="ci-band"><i class="ci-lines"></i><img class="ci-hero" alt=""><img class="ci-hero idle" alt=""><b class="ci-word">${kind === 'crit' ? 'CRITICAL!' : (ELEM_NAME[element] || 'SKILL') + '!'}</b><span class="ci-name">${esc($('#hero-name').textContent)}</span></div>`;
  const [img, idle] = el.querySelectorAll('img'), band = el.querySelector('.ci-band');
  if (jobArt) {   // 새 직업 일러스트로 컷인(설정에서 직업 일러스트를 끄면 예전 6프레임 캐릭터)
    img.src = jobArt; img.className = 'ci-card'; idle.remove();
    app.append(el); FXP.pan(1); setTimeout(() => el.remove(), 700); return;
  }
  img.src = f2 || f0; idle.src = f0 || f2;
  app.append(el); FXP.pan(1);
  placeUpperBody(img, band, f2 || f0); placeUpperBody(idle, band, f2 || f0);
  // 공격 프레임(2)을 보여 준 뒤 대기 프레임(0)으로: 두 장을 미리 깔고 바꿔 끼워 깜빡임이 없게
  if (f0 && f2 && f0 !== f2) setTimeout(() => { img.style.visibility = 'hidden'; idle.style.visibility = 'visible'; }, 364);
  setTimeout(() => el.remove(), 700);
}

// 그림에서 캐릭터가 차지한 영역(불투명 픽셀)을 한 번 재 두고, 머리~가슴이 띠를 채우도록 키워 둔다
const figBoxes = new Map();
function figureBox(src) {
  if (!src) return Promise.resolve(null);
  if (figBoxes.has(src)) return figBoxes.get(src);
  const job = new Promise(res => {
    const im = new Image();
    im.onload = () => {
      try {
        const W = 160, H = Math.max(1, Math.round(W * im.naturalHeight / im.naturalWidth));
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        const g = cv.getContext('2d'); g.drawImage(im, 0, 0, W, H);
        const d = g.getImageData(0, 0, W, H).data;
        let x0 = W, y0 = H, x1 = -1, y1 = -1;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) return res(null);
        // 머리 쪽 가로 가운데: 윗부분 30%의 픽셀만으로 잡는다(무기·방패가 옆으로 뻗어도 얼굴이 가운데)
        let sx = 0, n = 0; const yTop = y0 + (y1 - y0) * .3;
        for (let y = y0; y <= yTop; y++) for (let x = x0; x <= x1; x++) if (d[(y * W + x) * 4 + 3] > 40) { sx += x; n++; }
        const k = im.naturalWidth / W;
        res({ nw: im.naturalWidth, nh: im.naturalHeight, x0: x0 * k, y0: y0 * k, x1: (x1 + 1) * k, y1: (y1 + 1) * k, cx: (n ? sx / n : (x0 + x1) / 2) * k });
      } catch { res(null); }
    };
    im.onerror = () => res(null); im.src = src;
  });
  figBoxes.set(src, job); return job;
}
async function placeUpperBody(img, band, src) {
  const b = await figureBox(src); if (!b || !img.isConnected) return;
  const H = band.offsetHeight, figH = b.y1 - b.y0, scale = H / (figH * .40);
  const top = -(b.y0 - figH * .03) * scale, left = band.offsetWidth * .24 - b.cx * scale;
  Object.assign(img.style, { width: `${b.nw * scale}px`, height: `${b.nh * scale}px`, left: `${left}px`, top: `${top}px`, transform: 'rotate(7deg)', transformOrigin: `${b.cx * scale}px ${(b.y0 + figH * .25) * scale}px` });
}

// 내 카드가 대상으로 짧게 돌진(가로는 반쯤만)
function lungeTo(el) {
  const hc = $('#hero-card'); if (!el) return restart(hc, 'lunge', 340);
  const a = centerOf(hc), b = centerOf(el);
  hc.style.setProperty('--lx', `${(b.x - a.x) * .12}px`); hc.style.setProperty('--ly', `${(b.y - a.y) * .16}px`);
  restart(hc, 'lunge', 340);
}
// 큰 콤보 숫자
let comboHide = 0;
function showCombo(n) {
  const el = $('#combo'); if (n < 2) return;
  el.innerHTML = `<b>${n}</b><span>COMBO</span>`;
  el.className = n >= 10 ? 'on hot' : n >= 5 ? 'on warm' : 'on';
  void el.offsetWidth; el.classList.add('pop');
  clearTimeout(comboHide); comboHide = setTimeout(() => { el.className = ''; }, 1700);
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
function onEvent(event) {
  const hc = $('#hero-card');
  if (event.kind === 'player-action') {
    lungeTo(cards.get(targetId)); heroPose('skill', 420);
    if (event.action === 'skill') { castSound(event.element); castFx(event.element); cutIn('skill', event.element); } else playSfx('swing');
    return;
  }
  if (event.kind === 'monster-hit') {
    const el = cards.get(event.id); if (!el) return;
    hitFx(el, event);
    damageOn(el, event.amount, event.critical);
    hitSound(event.element, event.critical, event.action === 'normal');
    const c = bumpCombo(), nm = esc(nameOf(event.id)); pendingCombo = c;
    feed(`<em>${nm}</em>에게 ${fmt(event.amount)} 피해${event.critical ? ' (치명타)' : ''}${c > 1 ? ` · <em>${c} COMBO!</em>` : ''}`);
    log(event.critical ? '✸' : '⚔', `${nm}에게 <b>${fmt(event.amount)}</b> 피해`);
    if (c > 2 && c % 3 === 0) log('✦', `${c} COMBO!`, 'gold');
    return;
  }
  if (event.kind === 'player-hit') {
    const att = cards.get(event.attackerId);
    hurtFx(att, event.amount, event.critical);
    cardLater(() => damageOn(hc, event.amount, event.critical, 'taken'), att ? 150 : 0);
    playBuf('monsterHit', .7); hitVoice03();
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
// 성녀 스킬음 등은 audio 쪽에서 onEvent를 감싼다
{ const base = onEvent; onEvent = function (e) { if (e.kind === 'player-action' && saintMode) saintSkill03(); base(e); }; }

// ── 버튼 연결(횡스크롤과 같은 메시지) ──
document.querySelectorAll('.act[data-cmd]').forEach(b => b.addEventListener('click', () => post('command', { key: b.dataset.cmd })));
$('#jpx-main').addEventListener('click', () => post('jpx-toggle'));
$('#jpx-panel').addEventListener('click', () => post('jpx-panel'));
function reportJpxRect() {
  const jb = $('#jpx-main'); if (jb.hidden) return;
  const r = jb.getBoundingClientRect(), pad = r.width * .05;
  const rect = { x: Math.round(r.left + pad), y: Math.round(r.top + pad), w: Math.round(r.width - pad * 2), h: Math.round(r.height - pad * 2) };
  const sig = JSON.stringify(rect); if (sig === lastJpxRect) return; lastJpxRect = sig;
  post('jpx-rect', rect);
}
$('#sound-toggle').addEventListener('click', () => post('sound-toggle'));
$('#refresh-button').addEventListener('click', () => post('refresh'));
$('#settings-refresh').addEventListener('click', () => post('refresh'));
$('#close-button').addEventListener('click', () => parent.postMessage({ type: 'hv-side-scroll-test:close' }, '*'));
const toggleSheet = (id, other) => { const p = $(id); p.hidden = !p.hidden; $(other).hidden = true; };
$('#settings-button').addEventListener('click', () => toggleSheet('#settings-panel', '#deco'));
$('#deco-button').addEventListener('click', () => toggleSheet('#deco', '#settings-panel'));
$('#settings-close').addEventListener('click', () => { $('#settings-panel').hidden = true; });
$('#hero-style').addEventListener('change', e => post('setting', { key: 'heroStyle', value: e.target.value }));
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
$('#res-keep').addEventListener('click', e => resArm(e.currentTarget, '선택한 것만 남기기', () => post('res-keep', { main: $('#res-main').value, sub: $('#res-sub').value, extra: checkedIn('#res-extra'), skip: [...uncheckedIn('#res-maps'), ...uncheckedIn('#res-sfx')] })));
$('#res-reset').addEventListener('click', e => resArm(e.currentTarget, '초기화(전부 다시 받기)', () => post('res-reset')));
{ const hc = $('#herocard-toggle'); hc.checked = heroCardArt; hc.addEventListener('change', () => { heroCardArt = hc.checked; try { localStorage.setItem('hvcb-herocard', heroCardArt ? '1' : '0'); } catch {} heroSig = ''; drawHero(); }); }
// 연출 강도: 낮음(가독성 연출만) · 보통 · 높음(굴절·배경 깊이·환경 입자 많이)
{ const seg = $('#fx-level'), mark = () => seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.l === FXP.level)); mark();
  seg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; FXP.setLevel(+b.dataset.l); try { localStorage.setItem('hvcb-fx', b.dataset.l); } catch {} mark(); }); }
{ const cb = $('#cutin-toggle'); cb.checked = cutinOn; cb.addEventListener('change', () => { cutinOn = cb.checked; try { localStorage.setItem('hvcb-cutin', cutinOn ? '1' : '0'); } catch {} if (cutinOn) { cutinAt = 0; cutIn('skill', 'holy'); } }); }
// 결과창
const showNative = () => { result.hidden = true; resultDismissedFor = lastCompletion; post('show-native'); };
$('#result-native').addEventListener('click', showNative);
$('#result-text').addEventListener('click', showNative);
$('#result-close').addEventListener('click', () => { result.hidden = true; resultDismissedFor = lastCompletion; post('continue'); });
document.addEventListener('keydown', e => {
  if (!result.hidden && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); $('#result-close').click(); }
  if (e.key === 'Escape') parent.postMessage({ type: 'hv-side-scroll-test:close' }, '*');
});
// 키 입력은 핸버스 페이지로 넘긴다(JPX·jpx-plus 단축키)
for (const kind of ['keydown', 'keypress', 'keyup']) addEventListener(kind, e => {
  if (e.defaultPrevented || e.key === 'Escape' || e.isComposing) return;
  const t = e.target; if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
  post('key', { kind, key: e.key, code: e.code, keyCode: e.keyCode, which: e.which, charCode: e.charCode, shift: e.shiftKey, ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey, repeat: e.repeat });
});

addEventListener('message', event => {
  if (event.source !== parent || !event.data || typeof event.data !== 'object') return;
  const { type } = event.data;
  if (type === 'hv-side-scroll:asset' && typeof event.data.key === 'string') {
    const src = String(event.data.src || ''); assets.set(event.data.key, src);
    if (src && !predecoded.has(event.data.key)) { const im = new Image(); im.src = src; im.decode?.().catch(() => {}); predecoded.set(event.data.key, im); }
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
  if (type === 'hv-side-scroll:jpx-press') { restart($('#jpx-main'), 'pressed', 220); unlockAudio(); }
  if (type === 'hv-side-scroll:gesture') unlockAudio();
  if (type === 'hv-side-scroll:events' && Array.isArray(event.data.events)) event.data.events.forEach(onEvent);
});
if (CARDFX.cardback) document.documentElement.style.setProperty('--cardback', `url("${CARDFX.cardback}")`);
fit();
post('ready');
