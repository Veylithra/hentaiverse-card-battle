// ── 소리: 핸버스 횡스크롤 0.16.47의 효과음·성녀 스킬음·피격음·배경음악을 그대로 가져옴 ──
// ── 효과음 (전투 화면에서 직접 재생). 브라우저는 사용자가 화면을 한 번 눌러야 소리를 허용한다. ──
let audio, noiseBuf, soundEnabled = true;
const lastSfx = new Map();
let audioWarmQueued = false;
function unlockAudio(event) {
  // Keep the hint under the finger until click so a slot below cannot receive the tap.
  if (event?.target?.id === 'sound-hint' && event.type !== 'click') return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  if (!audio || audio.state === 'closed') audio = new Ctx();
  if (audio.state === 'suspended') audio.resume().then(updateSoundHint).catch(() => {});
  updateSoundHint();
  if (event === 'relay') {
    // Keep browser audio activation on the gesture. Decode after button feedback.
    if (!audioWarmQueued) {
      audioWarmQueued = true;
      const idle = window.requestIdleCallback || (fn => setTimeout(fn, 32));
      idle(() => { audioWarmQueued = false; warmPack(); prepareReverb(); }, {timeout:150});
    }
  } else { warmPack(); prepareReverb(); }
}
setTimeout(warmSounds, 400); // 화면이 열리면 쉬는 시간에 효과음 데이터를 하나씩 만든다
function updateSoundHint() {
  const locked = soundEnabled && (!audio || audio.state !== 'running');
  $('#sound-hint').hidden = !locked;
}
// 터치 기기는 pointerdown만으로는 소리 재생 허락이 안 나서, 손을 뗄 때(pointerup/touchend/click)에도 켠다.
// 첫 터치가 버튼이어도 그 버튼은 그대로 눌리고 소리도 같이 켜진다.
for (const type of ['pointerdown', 'pointerup', 'touchend', 'mousedown', 'click', 'keydown']) document.addEventListener(type, unlockAudio, true);
function noise() {
  if (noiseBuf) return noiseBuf;
  noiseBuf = audio.createBuffer(1, audio.sampleRate * .8, audio.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
function bus(vol, at) { const g = audio.createGain(); g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(vol, at + .004); g.connect(master()); return g; }
let masterGain;
function master() {
  if (masterGain) return masterGain;
  const comp = audio.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
  // 0.16.27: 효과음 전체를 압축기 뒤에서 약 -6dB 낮춰 배경음악(압축기·이 게인 우회)이 확실히 앞에 오게
  const sfxOut = audio.createGain(); sfxOut.gain.value = .575;   // 0.16.28: 15% 키움
  masterGain = audio.createGain(); masterGain.gain.value = .9; masterGain.connect(comp).connect(sfxOut).connect(audio.destination);
  return masterGain;
}
function tone(type, f0, f1, at, dur, vol) {
  const o = audio.createOscillator(), g = bus(vol, at);
  o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), at + dur);
  g.gain.exponentialRampToValueAtTime(.0001, at + dur); o.connect(g); o.start(at); o.stop(at + dur + .02);
}
function hiss(type, f0, f1, q, at, dur, vol) {
  const src = audio.createBufferSource(), f = audio.createBiquadFilter(), g = bus(vol, at);
  src.buffer = noise(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), at + dur);
  g.gain.exponentialRampToValueAtTime(.0001, at + dur); src.connect(f).connect(g); src.start(at, Math.random() * .3, dur + .05);
}
// ── 미리 만들어 둔 효과음(버퍼): 타격음은 데미지 숫자가 뜰 때마다 나므로 재생할 때 노드 2개만 쓴다 ──
const SR = 22050; // 효과음 버퍼는 22kHz로 만든다(만드는 시간 절반, 소리 차이는 거의 없음)
let bank = null;
function makeBuf(dur, fn) {
  // 소리 데이터만 만든다(오디오 장치 없이도 가능 → 화면이 열리자마자 쉬는 시간에 미리 만들어 둠)
  const d = new Float32Array(Math.round(dur * SR)); let st = {};
  for (let i = 0; i < d.length; i++) d[i] = fn(i / SR, st);
  let peak = 0; for (const v of d) peak = Math.max(peak, Math.abs(v)); if (peak > 0) for (let i = 0; i < d.length; i++) d[i] /= peak;
  return d;
}
const rnd = () => Math.random() * 2 - 1;
const env = (t, a, d) => t < a ? t / a : Math.exp(-(t - a) / d);
const sat = x => Math.tanh(x * 1.6);
function sweep(st, key, f, t) { st[key] = (st[key] || 0) + 2 * Math.PI * f / SR; return Math.sin(st[key]); }
let recipes = null;
function buildBank() {
  // 게임에서 흔히 쓰는 결: 짧은 노이즈 '탁' + 낮은 '쿵', 고음은 걸러서 둔탁하게
  const lp = (st, k, x, c) => (st[k] = (st[k] || 0) + c * (x - (st[k] || 0)));
  const hp = (st, k, x, c) => x - lp(st, k, x, c);
  const thump = (s, k, t, f0, f1, rate, dec) => sweep(s, k, f1 + (f0 - f1) * Math.exp(-t * rate), t) * env(t, .002, dec);
  const crack = (s, k, t, cut, dec) => lp(s, k, rnd(), cut) * env(t, .0005, dec);
  // 라그나로크 마법사 계열 느낌(새로 만든 소리): 시전할 때 '우웅~' 올라가는 영창 + 속성 소리
  const chant = (s, t, len, f0, f1) => (sweep(s, 'c1', f0 + (f1 - f0) * Math.min(1, t / len), t) * .6 + sweep(s, 'c2', (f0 + (f1 - f0) * Math.min(1, t / len)) * 1.5, t) * .3) * (.75 + .25 * Math.sin(t * 2 * Math.PI * 9)) * Math.min(1, t / .1) * Math.exp(-Math.max(0, t - len) * 9);
  // ── 목소리(애니메 여성 캐릭터풍 짧은 피격 소리) — 성대 떨림 + 모음 공명으로 새로 합성 ──
  const bqr = (f, x) => { const y = f.b0 * x + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2; f.x2 = f.x1; f.x1 = x; f.y2 = f.y1; f.y1 = y; return y; };
  // 미소녀(일본 애니풍) 짧은 비명: 높고 맑은 목소리, 올라갔다 떨어지는 억양, 끝은 'っ'처럼 딱 끊김
  const voice = ({ dur, f0, F, A, burst = 0, breath = .04, rel = .018, oq = .42 }) => () => {
    const fl = [0, 1, 2].map(() => ({ x1: 0, x2: 0, y1: 0, y2: 0 })); const Q = [7, 10, 13]; let ph = 0, jit = 0;
    const set = (f, fr, q) => { const w0 = 2 * Math.PI * fr / SR, al = Math.sin(w0) / (2 * q), a0 = 1 + al; f.b0 = al / a0; f.b2 = -al / a0; f.a1 = -2 * Math.cos(w0) / a0; f.a2 = (1 - al) / a0; };
    return makeBuf(dur + .02, t => {
      const u = Math.min(1, t / dur);
      jit += (Math.random() - .5) * .003; jit *= .99;
      ph = (ph + f0(u) * (1 + jit) / SR) % 1;
      const glot = (ph < oq ? Math.sin(Math.PI * ph / oq) ** 2 : 0) - oq / 2;  // 성대 펄스(짧게 열려 밝은 소리)
      const env = Math.min(1, t / .008) * (t > dur - rel ? Math.max(0, (dur - t) / rel) : 1);
      const src = glot + rnd() * breath;
      const Fs = F(u); let v = 0;
      for (let k = 0; k < 3; k++) { set(fl[k], Fs[k], Q[k]); v += bqr(fl[k], src) * A[k]; }
      const b = burst && t < burst ? rnd() * (1 - t / burst) * .55 : 0;
      return v * env + b;
    });
  };
  const arc = (a, peak, b) => u => u < .3 ? a + (peak - a) * (u / .3) : peak + (b - peak) * ((u - .3) / .7);
  recipes = {
    // 몬스터가 캐릭터를 칠 때: 묵직한 '퍽' + 짧은 긁힘(발톱·몸통 박치기)
    monsterHit: () => makeBuf(.32, (t, s) => sat(thump(s, 'p', t, 95, 38, 18, .11) * 1.6 + lp(s, 'l', rnd(), .18) * env(t, .001, .03) * 1.6 + hp(s, 'h', rnd(), .35) * (t > .015 && t < .09 ? Math.sin(Math.PI * (t - .015) / .075) : 0) * .35)),
    // 몬스터 돌진 바람
    monsterSwing: () => makeBuf(.3, (t, s) => lp(s, 'l', hp(s, 'h', rnd(), .04), .05 + .2 * Math.sin(Math.PI * Math.min(1, t / .3))) * Math.sin(Math.PI * Math.min(1, t / .3)) * 2.2),
    // 내 일반 공격 휘두름: '휙'
    swing: () => makeBuf(.22, (t, s) => hp(s, 'h', lp(s, 'l', rnd(), .12 + .55 * Math.sin(Math.PI * Math.min(1, t / .18))), .1) * Math.sin(Math.PI * Math.min(1, t / .2)) * 1.6),
    // 몬스터 쓰러짐: '털썩'
    thud: () => makeBuf(.3, (t, s) => sat(thump(s, 'p', t, 80, 34, 14, .1) * 1.3 + lp(s, 'l', rnd(), .08) * env(t, .003, .05) * 1.4)),
    // 처치: 부드러운 '펑' + 맑은 A장조 반짝임
    kill: () => makeBuf(.8, (t, s) => sat(lp(s, 'l', rnd(), .06 + .3 * Math.exp(-t * 12)) * env(t, .004, .12) * 1.6 + thump(s, 'p', t, 70, 30, 10, .15) * 1.1) * .8 + [880, 1108.7, 1318.5].reduce((v, f, k) => v + (t > .06 + k * .05 ? Math.sin(2 * Math.PI * f * (t - .06 - k * .05)) * Math.exp(-(t - .06 - k * .05) * 6) * .14 : 0), 0)),
    // 라운드 시작: 짧은 A장조 두 음 '띵-딩'
    round: () => makeBuf(.9, t => [[0, 659.3], [.12, 880]].reduce((v, [t0, f]) => v + (t > t0 ? (Math.sin(2 * Math.PI * f * (t - t0)) + .3 * Math.sin(4 * Math.PI * f * (t - t0))) * Math.exp(-(t - t0) * 4.5) * Math.min(1, (t - t0) / .006) : 0), 0) * .5),
    // 피격 목소리(미소녀 일본 애니풍): 'あっ'(앗) · 'んっ'(응읏) · 'いたっ'(이탓) · 세게 맞으면 'きゃっ'(꺄앗)
    voiceAh: voice({ dur: .15, f0: arc(800, 930, 700), F: () => [1100, 1800, 3400], A: [1, .6, .3] }),
    voiceUt: voice({ dur: .13, f0: arc(720, 800, 640), F: () => [320, 2400, 3300], A: [1, .12, .08], oq: .5 }),
    voiceIta: voice({ dur: .2, f0: arc(860, 960, 760), F: u => u < .4 ? [380, 2900, 3600] : [1100, 1800, 3400], A: [1, .55, .3] }),
    voiceKya: voice({ dur: .24, f0: arc(950, 1120, 820), F: u => [400 + 700 * Math.min(1, u / .3), 2700 - 900 * Math.min(1, u / .3), 3500], A: [1, .65, .3], burst: .014 }),
    // 포션: 마시는 소리 — 입술 '쪽' 떼는 소리 없이, 낮고 둥근 목 넘김 '꿀꺽' 두 번 + 병 속 물 출렁임(고음·숨소리 없음)
    potion: () => makeBuf(.9, (t, s) => {
      let v = 0;
      for (const g0 of [.05, .4]) {
        const u = t - g0;
        if (u >= 0 && u < .22) {
          v += Math.sin(2 * Math.PI * (150 + 140 * Math.min(1, u / .05)) * u) * Math.min(1, u / .01) * Math.exp(-u * 16) * .9;   // '꿀' 낮게 올라가는 울림
          if (u > .05) { const w = u - .05; v += Math.sin(2 * Math.PI * 230 * w) * Math.min(1, w / .005) * Math.exp(-w * 30) * .55; }  // '꺽' 짧게 닫힘
          v += lp(s, 'n' + g0, rnd(), .06) * Math.exp(-u * 25) * .8;
        }
      }
      const pour = lp(s, 'p2', lp(s, 'p1', rnd(), .05), .05) * (1 + .6 * Math.sin(t * 2 * Math.PI * 9)) * Math.sin(Math.PI * Math.min(1, t / .75)) * (t < .75 ? 1 : 0) * 1.4;
      return sat(v + pour);
    }),
    // 스크롤: '사락' 종이 펼침 + 위로 번지는 마법 반짝임
    scroll: () => makeBuf(1.1, (t, s) => {
      const rustle = t < .35 ? lp(s, 'l', hp(s, 'h', rnd(), .15), .5) * (Math.random() < .35 ? 1 : .25) * Math.sin(Math.PI * t / .35) * .9 : 0;
      let sh = 0; [440, 554.4, 659.3, 880, 1108.7, 1318.5].forEach((f, k) => { const t0 = .25 + k * .06; if (t > t0) { const u = t - t0; sh += Math.sin(2 * Math.PI * f * u) * Math.exp(-u * 4.5) * Math.min(1, u / .01) * .14; } });
      const air = t > .2 ? lp(s, 'a', rnd(), .03) * Math.sin(Math.PI * Math.min(1, (t - .2) / .9)) * .8 : 0;
      return rustle + sh + air;
    }),
    // 물리: 고기 때리는 듯한 둔탁한 타격
    hit: () => makeBuf(.2, (t, s) => sat(crack(s, 'n', t, .35, .012) * 1.6 + thump(s, 'p', t, 150, 48, 30, .07) * 1.3 + thump(s, 'q', t, 320, 140, 40, .025) * .35)),
    hitHeavy: () => makeBuf(.26, (t, s) => sat(crack(s, 'n', t, .25, .018) * 1.8 + thump(s, 'p', t, 120, 40, 22, .1) * 1.5)),
    // 크리티컬: 묵직한 저음 + 짧은 금속성 '캉'(낮은 음, 금방 사라짐)
    // 크리티컬: 날카로운 금속 '카캉' + 묵직한 쿵(검사·도적 크리 느낌)
    crit: () => makeBuf(.5, (t, s) => sat(crack(s, 'n', t, .5, .015) * 1.6 + thump(s, 'p', t, 120, 40, 16, .12) * 1.5) + (sweep(s, 'a', 1480, t) + sweep(s, 'b', 2217.5, t) * .7 + sweep(s, 'c', 3520, t) * .35) * env(t, .001, .07) * .5 + (t > .045 ? (sweep(s, 'd', 1760, t) + sweep(s, 'e', 2637, t) * .6) * env(t - .045, .001, .06) * .4 : 0)),
    // 불: '퍼엉' 폭발
    // 불(파이어 볼트풍): '화악' 불꽃이 터지며 타닥
    fire: () => makeBuf(.5, (t, s) => sat(lp(s, 'l', rnd(), .08 + .4 * Math.exp(-t * 10)) * env(t, .004, .14) * 3 + thump(s, 'p', t, 110, 40, 14, .1) * 1.1 + (Math.random() < .012 * Math.exp(-t * 4) ? rnd() * 1.5 : 0))),
    // 얼음: '쩍' 깨지는 소리 + 둔탁한 몸통
    // 얼음(프로스트 다이버풍): '쩡' 얼어붙는 유리 소리 + 부서지는 결정
    cold: () => makeBuf(.5, (t, s) => sat(hp(s, 'h', rnd(), .3) * env(t, .0005, .025) * 1.1 + thump(s, 'p', t, 200, 80, 30, .05) * .8) + (sweep(s, 'a', 2217.5, t) + sweep(s, 'b', 3520, t) * .6 + sweep(s, 'c', 4435, t) * .3) * env(t, .001, .12) * .3 + (t > .08 && Math.random() < .03 * Math.exp(-(t - .08) * 8) ? rnd() * .8 : 0)),
    // 전기: '파직'
    // 전기(라이트닝 볼트풍): '빠지직-쾅' 번개 꽂힘
    elec: () => makeBuf(.45, (t, s) => sat(hp(s, 'h', rnd(), .3) * (Math.random() < .5 - t ? 1.4 : .1) * env(t, .001, .12) + lp(s, 'l', rnd(), .1) * env(t, .002, .15) * 2 + thump(s, 'p', t, 100, 35, 12, .12) * 1.2)),
    // 바람: '휙' 베는 바람
    // 바람(칼바람풍): '쉭-' 날카롭게 베고 지나감
    wind: () => makeBuf(.35, (t, s) => hp(s, 'h', lp(s, 'l', rnd(), .2 + .5 * Math.sin(Math.PI * Math.min(1, t / .2))), .15) * Math.sin(Math.PI * Math.min(1, t / .25)) * 2 + thump(s, 'p', t, 150, 60, 30, .04) * .6),
    // 신성: 둔탁한 타격 + 낮고 부드러운 종소리
    // 신성 타격: 부드러운 '팅' 종소리 + 가벼운 몸통
    // 신성 타격: 빛이 꽂히는 '촤앙' — 위로 쓸리는 밝은 바람 + 맑은 종 + 가벼운 몸통
    holy: () => makeBuf(.6, (t, s) => sat(hp(s, 'h', lp(s, 'l', rnd(), .15 + .5 * Math.min(1, t / .08)), .2) * env(t, .01, .06) * 1.2 + thump(s, 'p', t, 140, 60, 26, .05) * .7) + (sweep(s, 'a', 1760, t) + sweep(s, 'b', 2637, t) * .5 + sweep(s, 'c', 3520, t) * .2) * Math.min(1, t / .004) * Math.exp(-t * 7) * .22),
    // 암흑: 깊은 '쿠웅'
    // 암흑(소울 스트라이크·네이팜 비트풍): '우웅-퍽' 영혼이 꽂히는 으스스한 소리
    dark: () => makeBuf(.55, (t, s) => sat(thump(s, 'p', t, 90, 32, 10, .16) * 1.4 + lp(s, 'l', rnd(), .04) * env(t, .002, .08) * 2.2) + sweep(s, 'g', 220 * (1 + .015 * Math.sin(t * 40)), t) * env(t, .02, .2) * .35),
    // 시전음: 기를 모으는 '우웅~' 결에 속성 색만 다르게 (고음 비프 없음)
    castFire: () => makeBuf(.75, (t, s) => chant(s, t, .45, 164.8, 329.6) * .55 + sat(lp(s, 'l', rnd(), .03 + .15 * Math.min(1, t / .5)) * Math.min(1, t / .35) * Math.exp(-Math.max(0, t - .45) * 9) * 2.2)),
    castCold: () => makeBuf(.75, (t, s) => chant(s, t, .45, 220, 440) * .5 + [1760, 2217.5, 2637, 3520].reduce((v, f, k) => v + (t > .1 + k * .07 ? sweep(s, 'k' + k, f, t) * Math.exp(-(t - .1 - k * .07) * 8) : 0), 0) * .14 + hp(s, 'h', rnd(), .2) * Math.min(1, t / .3) * Math.exp(-Math.max(0, t - .45) * 9) * .25),
    castElec: () => makeBuf(.7, (t, s) => chant(s, t, .45, 185, 370) * .5 + sat(hp(s, 'h', rnd(), .3) * (Math.random() < .08 + .4 * Math.min(1, t / .45) ? 1 : 0) * Math.exp(-Math.max(0, t - .45) * 10) * .8)),
    castWind: () => makeBuf(.75, (t, s) => chant(s, t, .45, 220, 440) * .45 + lp(s, 'l', rnd(), .03 + .15 * Math.sin(Math.PI * Math.min(1, t / .7))) * Math.sin(Math.PI * Math.min(1, t / .7)) * 2.2),
    // 성녀(신성) 시전: 위로 올라가는 맑은 종소리 '뾰로롱' + 은은한 화음 바탕
    // 성녀(신성) 시전: 낮은 오르간 화음 + 은은한 합창 숨결 + 멀리서 울리는 성당 종(중후하고 성스럽게)
    // 성녀(신성) 시전: 라그나로크 프리스트풍(새로 만든 소리) — 천사 합창 "아~" 화음 + 하프처럼 올라가는 반짝임 + 따뜻한 종
    castHoly: () => {
      const w = 1 / SR, chord = [220, 277.2, 329.6, 440], ph = new Float64Array(8);
      // 모음 '아' 공명(800Hz, 1150Hz) — 간단한 2차 대역 통과 필터
      const bq = (f, q) => { const w0 = 2 * Math.PI * f / SR, al = Math.sin(w0) / (2 * q), a0 = 1 + al; return { b0: al / a0, b2: -al / a0, a1: -2 * Math.cos(w0) / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 }; };
      const run = (f, x) => { const y = f.b0 * x + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2; f.x2 = f.x1; f.x1 = x; f.y2 = f.y1; f.y1 = y; return y; };
      const F1 = bq(800, 5), F2 = bq(1150, 6), F3 = bq(2900, 8);
      const harp = [440, 554.4, 659.3, 880, 1108.7, 1318.5, 1760], hp2 = new Float64Array(7);
      const BF = [880, 1760.9, 2637, 1318.5], bp = new Float64Array(4);
      return makeBuf(1.5, (t) => {
        const vib = 1 + .004 * Math.sin(t * 2 * Math.PI * 5.2) * Math.min(1, t / .3);
        let saw = 0;
        for (let k = 0; k < 4; k++) for (let d = 0; d < 2; d++) {
          const i = k * 2 + d; ph[i] = (ph[i] + chord[k] * (d ? 1.004 : .997) * vib * w) % 1; saw += ph[i] * 2 - 1;
        }
        const choir = (run(F1, saw) * 1 + run(F2, saw) * .7 + run(F3, saw) * .25) * Math.min(1, t / .18) * Math.exp(-Math.max(0, t - .7) * 3.5);
        let gl = 0;
        for (let k = 0; k < 7; k++) { const t0 = .08 + k * .045; if (t > t0) { const u = t - t0; hp2[k] += 2 * Math.PI * harp[k] / SR; gl += Math.sin(hp2[k]) * Math.exp(-u * 6) * Math.min(1, u / .003); } }
        let bell = 0;
        if (t > .02) { const u = t - .02; for (let k = 0; k < 4; k++) { bp[k] += 2 * Math.PI * BF[k] / SR; bell += [1, .45, .2, .35][k] * Math.sin(bp[k]); } bell *= Math.exp(-u * 3) * Math.min(1, u / .004); }
        return choir * .9 + gl * .13 + bell * .16;
      });
    },
    castDark: () => makeBuf(.85, (t, s) => chant(s, t, .5, 146.8, 110) * .6 + sat(sweep(s, 'a', 55 + 15 * Math.sin(t * 7), t) * Math.min(1, t / .25) * Math.exp(-Math.max(0, t - .5) * 7) + lp(s, 'l', rnd(), .02) * Math.min(1, t / .3) * Math.exp(-Math.max(0, t - .5) * 7) * 2)),
    // 스킬 발동(검사·기사 스킬풍): 기를 모으는 '우웅' + 칼날 '스릉' + 마무리 '쿵'
    castPhys: () => makeBuf(.6, (t, s) => lp(s, 'l', rnd(), .02 + .2 * Math.min(1, t / .3)) * Math.min(1, t / .3) * Math.exp(-Math.max(0, t - .3) * 12) * 1.6 + (t > .18 ? (sweep(s, 'a', 2637, t) + sweep(s, 'b', 3520, t) * .5) * Math.exp(-(t - .18) * 9) * Math.min(1, (t - .18) / .004) * .22 + hp(s, 'h', rnd(), .3) * Math.exp(-(t - .18) * 25) * .4 : 0) + (t > .3 ? sat(thump(s, 'p', t - .3, 110, 45, 16, .1) * 1.2) : 0)),
  };
}
// 공간감: 짧은 잔향 하나를 모든 효과음이 함께 쓴다(노드 1개)
// Build the stereo impulse in small idle slices. Never make the first hit wait.
let verb = null, preparingVerb = null;
function prepareReverb() {
  const ctx = audio;
  if (!ctx || !soundEnabled || verb?.context === ctx || preparingVerb === ctx) return;
  preparingVerb = ctx;
  const schedule = fn => window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 160 }) : setTimeout(fn, 12);
  const len = Math.round(ctx.sampleRate * .7);
  let ir, channel = 0, index = 0, low = 0;
  function step() {
    if (ctx !== audio || ctx.state === 'closed') return;
    ir ||= ctx.createBuffer(2, len, ctx.sampleRate);
    const data = ir.getChannelData(channel), end = Math.min(len, index + 3072);
    for (; index < end; index++) {
      low += .25 * (Math.random() * 2 - 1 - low);
      const t = 1 - index / len;
      data[index] = low * t * t * t;
    }
    if (index === len) { index = 0; low = 0; channel++; }
    if (channel < 2) { schedule(step); return; }
    const conv = ctx.createConvolver(); conv.buffer = ir;
    const send = ctx.createGain(); send.gain.value = .15;
    send.connect(conv).connect(master());
    verb = send; preparingVerb = null;
  }
  schedule(step);
}
// 소리는 처음 쓸 때 하나씩 만들고, 남은 것은 쉬는 시간에 하나씩 미리 만든다(라운드 시작 순간 렉 방지)
const pcm = {};
// ── 효과음 묶음: 선택한 묶음에 그 이름의 파일이 있으면 파일 소리, 없으면 코드 합성음 ──
let soundPack = SOUND_PACKS.v2 ? 'v2' : 'v1';
const packBufs = new Map();      // '묶음:이름' → AudioBuffer
const packLoading = new Map();
function packFile(name) { return SOUND_PACKS[soundPack]?.files?.[name]; }
function loadPackSound(name) {
  const url = packFile(name), key = `${soundPack}:${name}`;
  if (!url || !audio || packBufs.has(key)) return;
  if (packLoading.has(key)) return packLoading.get(key);
  const b64 = url.slice(url.indexOf(',') + 1), bin = atob(b64), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const ready = audio.decodeAudioData(bytes.buffer).then(buf => { packBufs.set(key, buf); }).catch(() => {}).finally(() => packLoading.delete(key));
  packLoading.set(key, ready);
  return ready;
}
const castNames = { fire:'castFire', cold:'castCold', elec:'castElec', wind:'castWind', holy:'castHoly', dark:'castDark' };
function warmPack() {
  if (!audio) return;
  const priority = (lastState?.player?.warmElements || []).flatMap(el => [castNames[el] || 'castPhys',el === 'phys' ? 'hit' : el]);
  for (const name of new Set([...priority,'crit',...Object.keys(SOUND_PACKS[soundPack]?.files || {})])) loadPackSound(name);
}
function setSoundPack(id) {
  if (!SOUND_PACKS[id] || id === soundPack) return;
  soundPack = id; warmPack();
  const sel = $('#sound-pack'); if (sel && sel.value !== id) sel.value = id;
}
function packVolume(name) { const v = SOUND_PACKS[soundPack]?.volume?.[name]; return typeof v === 'number' ? v : 1; }
function sound(name) {
  if (packFile(name)) {
    const buf = packBufs.get(`${soundPack}:${name}`);
    if (buf) return buf;
    loadPackSound(name);
    if (soundPack !== 'v1') return null;     // 다른 묶음은 풀리기 전엔 조용히(합성음이 섞여 나오지 않게)
  }
  if (!recipes) buildBank();
  if (!bank) bank = {};
  if (!bank[name]) {
    if (!pcm[name] && recipes[name]) pcm[name] = recipes[name]();
    if (!pcm[name] || !audio) return null;
    const b = audio.createBuffer(1, pcm[name].length, SR); b.copyToChannel(pcm[name], 0); bank[name] = b;
  }
  return bank[name];
}
function warmSounds() {
  if (!recipes) buildBank();
  if (!bank) bank = {};
  const left = Object.keys(recipes).filter(k => !pcm[k] && !packFile(k));
  if (!left.length) return;
  const idle = window.requestIdleCallback || (fn => setTimeout(fn, 120));
  idle(() => { pcm[left[0]] = recipes[left[0]](); warmSounds(); }, { timeout: 3000 });
}
let voices = 0;
// 겹쳐도 예쁘게: 음이 있는 소리는 모두 A장조 음으로 맞추고, 음높이를 흔들지 않으며,
// 시전음은 한 번에 하나(새 시전이 오면 앞의 것을 부드럽게 줄임), 동시에 많이 날수록 하나하나 작게.
const TONAL = new Set(['potion', 'scroll', 'voiceAh', 'voiceUt', 'voiceIta', 'voiceKya', 'round', 'kill', 'holy', 'cold', 'crit', 'castHoly', 'castCold', 'castFire', 'castElec', 'castWind', 'castDark']);
let castVoice = null;
function playBuf(name, vol = .8, rate = 1) {
  if (!soundEnabled || !audio || audio.state !== 'running') return;
  if (voices >= 8) return;
  const now = audio.currentTime, isCast = name.startsWith('cast');
  const gap = isCast ? .25 : name.startsWith('voice') ? .5 : TONAL.has(name) ? .09 : .035;
  if (now - (lastSfx.get('buf:' + name) ?? -1) < gap) return;
  const buf = sound(name); if (!buf) return;
  lastSfx.set('buf:' + name, now);
  if (isCast && castVoice) { try { castVoice.g.gain.cancelScheduledValues(now); castVoice.g.gain.setTargetAtTime(0, now, .04); castVoice.src.stop(now + .2); } catch (_) {} }
  const src = audio.createBufferSource(), g = audio.createGain();
  src.buffer = buf; src.playbackRate.value = name.startsWith('voice') ? rate * (.97 + Math.random() * .06) : TONAL.has(name) ? rate : rate * (.96 + Math.random() * .08);
  g.gain.value = vol * packVolume(name) / Math.sqrt(1 + voices * .35);
  src.connect(g); g.connect(master());
  if (verb) g.connect(verb); else prepareReverb();
  voices++;
  src.onended = () => { voices--; g.disconnect(); if (castVoice?.src === src) castVoice = null; };
  if (isCast) castVoice = { src, g };
  src.start(now);
}
function hitSound(element, critical, heavy) {
  if (critical) playBuf('crit', .75);
  const name = element && element !== 'phys' ? element : heavy ? 'hitHeavy' : 'hit';
  playBuf(name, element && element !== 'phys' ? .6 : .7);
}
function castSound(element, stillCasting) {
  if (!soundEnabled || !audio || (saintMode && packFile('holy1'))) return;
  const name = castNames[element] || 'castPhys', pack = soundPack;
  const play = () => playBuf(name, element === 'holy' ? .7 : .5);
  const ready = loadPackSound(name);
  if (!ready) { play(); return; }
  return ready.then(() => { if (stillCasting?.() && soundPack === pack) play(); });
}

function playSfx(name, opts = {}) {
  if (name === 'swing' && saintMode && packFile('holy1')) return;
  if (!soundEnabled || !audio || audio.state !== 'running') return;
  const now = audio.currentTime;
  if (now - (lastSfx.get(name) ?? -1) < .04) return;
  lastSfx.set(name, now);
  const t = now + (opts.delay || 0);
  // 예전 합성음 대신 새 버퍼 소리(라그풍)로 낸다. 타격·시전·피격은 화면 이벤트에서 따로 낸다.
  if (['swing', 'thud', 'kill', 'round'].includes(name)) { setTimeout(() => playBuf(name, name === 'round' ? .7 : .6), (opts.delay || 0) * 1000); return; }
  if (['cast', 'hit', 'boom', 'crit', 'hurt'].includes(name)) return;
  switch (name) {
    case 'swing': hiss('bandpass', 600, 3000, 1.1, t, .18, .3); break;
    case 'cast':
      [523, 659, 784, 1047, 1319].forEach((f, k) => tone('triangle', f, f * 1.01, t + k * .04, .26, .09));
      hiss('bandpass', 300, 3600, .7, t + .1, .38, .22); break;
    case 'hit':
      hiss('highpass', 3200, 1600, .7, t, .05, .55);
      tone('square', 1500, 600, t, .07, .12);
      tone('sine', opts.heavy ? 160 : 240, 60, t, .12, opts.heavy ? .55 : .3); break;
    case 'boom':
      hiss('lowpass', 2200, 120, .6, t, .45, .7);
      tone('sine', 120, 38, t, .38, .7);
      tone('triangle', 900, 260, t, .14, .1); break;
    case 'crit':
      tone('sine', 2093, 2093, t, .32, .16); tone('sine', 3136, 3136, t + .03, .28, .11); tone('sine', 4186, 4186, t + .06, .22, .06); break;
    case 'hurt': tone('sawtooth', 240, 70, t, .18, .22); hiss('lowpass', 1000, 200, .5, t, .14, .35); break;
    case 'kill':
      tone('sine', 90, 28, t, .7, .8); hiss('lowpass', 3000, 90, .7, t, .9, .7);
      tone('sine', 900, 260, t, .22, .3);
      hiss('bandpass', 5200, 700, 1.4, t + .05, 1.1, .28);
      hiss('highpass', 7000, 3500, .7, t + .15, .8, .09);
      [1568, 2093, 2637].forEach((f, k) => tone('triangle', f, f, t + .12 + k * .09, .25, .08)); break;
    case 'thud': tone('sine', 180, 40, t, .22, .6); hiss('lowpass', 1800, 300, .6, t, .12, .4); break;
    case 'round': [523, 659, 784, 1047].forEach((f, k) => tone('square', f, f, t + k * .07, .12, .07)); break;
    case 'named':
      if (packFile('named')) { playBuf('named', .6); break; }
      tone('sine', 392, 392, t, .35, .12); tone('sine', 311.1, 311.1, t + .32, .5, .12); break;
    case 'gem':
      if (packFile('gem')) { playBuf('gem', opts.heavy ? .7 : .55, opts.heavy ? .9 : 1); break; }
      tone('sine', opts.heavy ? 1397 : 1175, opts.heavy ? 1760 : 1568, t, .13, .14);
      tone('triangle', opts.heavy ? 2093 : 1976, opts.heavy ? 2093 : 1976, t + .045, .17, .11); break;
  }
}

var saintMode = false;
// ── 0.16.20: 합성 피격 음성 · 성녀 스킬음(코드로 만들어 가볍다) ──
var hitVoiceOn = true;
let lastHitVoice = 0;
$('#hit-voice')?.addEventListener('change', e => parent.postMessage({ type:'hv-side-scroll:setting', key:'hitVoice', value:e.target.checked }, '*'));
// [피격 03] 높고 짧은 미소녀풍 탄식(약 0.35초). 설정에서 끌 수 있다.
function hitVoice03() {
  if (!hitVoiceOn || !soundEnabled || !audio || audio.state !== 'running') return;
  const now = audio.currentTime;
  if (now - lastHitVoice < .55) return;
  lastHitVoice = now;
  const duration = .35, pv = .97 + Math.random() * .06;
  const osc = audio.createOscillator(); osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(420 * pv, now);
  osc.frequency.exponentialRampToValueAtTime(540 * pv, now + .07);
  osc.frequency.exponentialRampToValueAtTime(360 * pv, now + duration);
  const formant = audio.createBiquadFilter(); formant.type = 'bandpass'; formant.frequency.setValueAtTime(1350, now); formant.Q.value = 3.2;
  // 0.16.24: 타격음에 묻히지 않게 약 3배 크게 + 2.6kHz 둘째 포먼트로 또렷하게, 타격음 직후(40ms)에 나오게
  const at = now + .04;
  formant.Q.value = 2.4;
  const formant2 = audio.createBiquadFilter(); formant2.type = 'bandpass'; formant2.frequency.setValueAtTime(2600, now); formant2.Q.value = 3;
  const f2g = audio.createGain(); f2g.gain.value = .45; osc.connect(formant2).connect(f2g);
  const vg = audio.createGain(); vg.gain.setValueAtTime(.0001, now); vg.gain.setValueAtTime(.0001, at); vg.gain.linearRampToValueAtTime(.7, at + .03); vg.gain.exponentialRampToValueAtTime(.0001, at + duration);
  f2g.connect(vg);
  const noise = audio.createBufferSource(); noise.buffer = noise_(duration);
  const bf = audio.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.setValueAtTime(2200, now); bf.Q.value = 1.5;
  const bg = audio.createGain(); bg.gain.setValueAtTime(.0001, now); bg.gain.setValueAtTime(.0001, at); bg.gain.linearRampToValueAtTime(.26, at + .04); bg.gain.exponentialRampToValueAtTime(.0001, at + duration);
  osc.connect(formant).connect(vg).connect(master()); noise.connect(bf).connect(bg).connect(master());
  osc.start(now); osc.stop(at + duration); noise.start(now); noise.stop(at + duration);
}
let noiseCache = null;
function noise_(dur) {
  const n = Math.ceil(audio.sampleRate * Math.max(dur, .5));
  if (noiseCache && noiseCache.length >= n && noiseCache.sampleRate === audio.sampleRate) return noiseCache;
  noiseCache = audio.createBuffer(1, n, audio.sampleRate); const d = noiseCache.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return noiseCache;
}
// [성녀 스킬] '천사의 축복' Cmaj9 오픈 보이싱. 패턴 B(0.16.24): 2.4초 안에 연달아 쓰면 1-2-3-4-5-4-3-2-1 왕복.
// 145Hz 하이패스·520Hz 흉성 부스트·2단 로우패스·3kHz 노치·리미터, 성당 에코, 동시 4보이스 제한.
const SAINT_NOTES = [261.63, 392.00, 587.33, 659.25, 523.25], SAINT_VOL = [1.0, .90, .78, .72, .68], SAINT_PAN = [0, -.22, .22, -.35, 0];
let saintStep = 0, saintDir = 1, saintReset = 0, saintChain = null, saintVoices = [];
function saintChainFor(ctx) {
  if (saintChain && saintChain.ctx === ctx) return saintChain;
  const now = ctx.currentTime, bq = (type, f, q, gain) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.setValueAtTime(f, now); n.Q.setValueAtTime(q, now); if (gain != null) n.gain.setValueAtTime(gain, now); return n; };
  const hp = bq('highpass', 145, .7), warm = bq('peaking', 520, 1.1, 3.5), lp1 = bq('lowpass', 1120, .55), lp2 = bq('lowpass', 1250, .55), notch = bq('notch', 3000, 2.5);
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.setValueAtTime(-20, now); lim.knee.setValueAtTime(12, now); lim.ratio.setValueAtTime(14, now); lim.attack.setValueAtTime(.002, now); lim.release.setValueAtTime(.18, now);
  hp.connect(warm); warm.connect(lp1); lp1.connect(lp2); lp2.connect(notch); notch.connect(lim); lim.connect(master());
  const echoIn = ctx.createGain(); echoIn.gain.setValueAtTime(.22, now);
  const delay = ctx.createDelay(); delay.delayTime.setValueAtTime(.28, now);
  const ef = bq('lowpass', 850, 1), fb = ctx.createGain(); fb.gain.setValueAtTime(.32, now);
  echoIn.connect(delay); delay.connect(ef); ef.connect(fb); fb.connect(delay); ef.connect(hp);
  saintVoices = [];
  return (saintChain = { ctx, input: hp, echoIn });
}
function saintSkill03() {
  if (!soundEnabled || !audio || audio.state !== 'running') return;
  const ctx = audio, ch = saintChainFor(ctx), now = ctx.currentTime;
  const step = saintStep, base = SAINT_NOTES[step], vol = SAINT_VOL[step];
  while (saintVoices.length >= 4) {
    const old = saintVoices.shift();
    try { old.g.gain.cancelScheduledValues(now); old.g.gain.setValueAtTime(Math.max(.0001, old.g.gain.value), now); old.g.gain.exponentialRampToValueAtTime(.0001, now + .08); old.oscs.forEach(o => o.stop(now + .09)); } catch {}
  }
  const mg = ctx.createGain(); mg.gain.setValueAtTime(1, now);
  const pan = ctx.createStereoPanner(); pan.pan.setValueAtTime(SAINT_PAN[step], now);
  mg.connect(pan); pan.connect(ch.input); pan.connect(ch.echoIn);
  const oscs = [], dur = 2.4;
  const voice = (f, peak, atk, rel) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f, now);
    g.gain.setValueAtTime(.0001, now); g.gain.linearRampToValueAtTime(peak, now + atk); g.gain.exponentialRampToValueAtTime(.0001, now + rel);
    o.connect(g); g.connect(mg); o.start(now); o.stop(now + rel + .05); oscs.push(o);
  };
  if (base * .5 >= 125) voice(base * .5, .14 * vol, .08, dur);
  voice(base, .19 * vol, step === 4 ? .11 : .065, dur);
  const lfo = ctx.createOscillator(), lg = ctx.createGain();
  lfo.frequency.setValueAtTime(4.8, now); lg.gain.setValueAtTime(.0001, now); lg.gain.linearRampToValueAtTime(base * .003, now + .45);
  lfo.connect(lg); oscs.forEach(o => lg.connect(o.frequency)); lfo.start(now); lfo.stop(now + dur + .05); oscs.push(lfo);
  if (step >= 2) voice(base * 1.498, (step === 4 ? .045 : .055) * vol, .13, dur * .92);
  saintVoices.push({ g: mg, oscs });
  const last = SAINT_NOTES.length - 1;
  if (saintStep >= last) saintDir = -1; else if (saintStep <= 0) saintDir = 1;
  saintStep = Math.max(0, Math.min(last, saintStep + saintDir));
  clearTimeout(saintReset); saintReset = setTimeout(() => { saintStep = 0; saintDir = 1; }, 2400);
}

const bgmBufs = new Map();
let mapId = '', bgmVol = .5, bgmNode = null, bgmMap = '';
function setBgmVol(v) {
  v = Number.isFinite(+v) ? Math.min(1, Math.max(0, +v)) : .5;
  const r = $('#bgm-vol');
  if (r && !settingsDragging) { r.value = Math.round(v * 100); setText($('#bgm-text'), v ? `${Math.round(v * 100)}%` : '끔'); }
  if (v === bgmVol) { playBgm(); return; }
  bgmVol = v;
  if (bgmNode && audio) bgmNode.g.gain.setTargetAtTime(bgmLevel(), audio.currentTime, .15);
  playBgm();
}
// 0.16.26: 효과음에 묻히지 않게 크게(50% = 0.55배) + 효과음 압축기를 거치지 않고 바로 출력(타격 때 음악이 눌리지 않게)
const bgmLevel = () => soundEnabled ? bgmVol * 1.1 : 0;
async function bgmBuffer(id) {
  if (!BGM[id] || !audio) return null;
  if (!bgmBufs.has(id)) bgmBufs.set(id, fetch(BGM[id]).then(r => r.arrayBuffer()).then(b => audio.decodeAudioData(b)).catch(() => null));
  return bgmBufs.get(id);
}
// Keep the active loop and any fading loop under the same lifecycle.
const musicSources = new Set();
let musicDeparted = false, musicRequest = 0, loadingMap = '', resumePoint = null;
const canPlayMusic = () => !document.hidden && !musicDeparted && soundEnabled && bgmVol > 0 && audio?.state === 'running';
function disconnectMusic(node) {
  musicSources.delete(node);
  node.src.disconnect();
  node.g.disconnect();
}
function stopBgm(fade = .8) {
  musicRequest++; loadingMap = '';
  const node = bgmNode;
  bgmNode = null; bgmMap = '';
  if (!node) return;
  const t = audio.currentTime;
  node.g.gain.cancelScheduledValues(t);
  node.g.gain.setValueAtTime(node.g.gain.value, t);
  node.g.gain.linearRampToValueAtTime(0, t + fade);
  node.src.stop(t + fade + .05);
}
function pauseMusic() {
  if (bgmNode && audio) {
    resumePoint = { id:bgmMap, offset:(audio.currentTime - bgmNode.start) % bgmNode.src.buffer.duration };
  }
  musicRequest++; loadingMap = ''; bgmNode = null; bgmMap = '';
  for (const node of musicSources) {
    try { node.src.stop(); } catch {}
    disconnectMusic(node);
  }
}
async function playBgm() {
  const want = mapId || 'cave';
  if (!canPlayMusic() || !BGM[want]) {
    if (bgmNode || loadingMap) stopBgm();
    return;
  }
  if (bgmNode && bgmMap === want) {
    if (loadingMap) { musicRequest++; loadingMap = ''; }
    return;
  }
  if (loadingMap === want) return;
  const request = ++musicRequest;
  loadingMap = want;
  const buf = await bgmBuffer(want);
  if (request !== musicRequest) return;
  loadingMap = '';
  if (!buf || !canPlayMusic() || mapId !== want) return;
  stopBgm(1.2);
  const src = audio.createBufferSource(), g = audio.createGain(), t = audio.currentTime;
  const offset = resumePoint?.id === want ? Math.max(0, resumePoint.offset) : 0;
  resumePoint = null;
  src.buffer = buf; src.loop = true;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(bgmLevel(), t + (offset ? .12 : 1.5));
  const node = {src,g,start:t-offset};
  src.onended = () => disconnectMusic(node);
  src.connect(g); g.connect(audio.destination); src.start(t,offset);
  musicSources.add(node); bgmNode = node; bgmMap = want;
}
document.addEventListener('visibilitychange', () => document.hidden ? pauseMusic() : playBgm());
function leaveMusic() { musicDeparted = true; pauseMusic(); }
addEventListener('pagehide', leaveMusic);
addEventListener('pageshow', () => { musicDeparted = false; playBgm(); });
document.addEventListener('freeze', pauseMusic);
document.addEventListener('resume', playBgm);
setInterval(() => {
  if (!canPlayMusic()) {
    if (bgmNode || loadingMap) stopBgm();
  } else if (!bgmNode || bgmMap !== mapId) playBgm();
}, 700);
