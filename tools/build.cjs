const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
// Keep multiline translation keys identical on Windows and Linux.
const read = p => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
// HVS_LANG=ko|en|ja|zh-CN|zh-TW 로 언어별 독립 설치 스크립트를 빌드한다.
const LANG = process.env.HVS_LANG || 'ko';
const EN_I18N = LANG === 'ko' ? null : require('./i18n.cjs')(LANG);  // 한국어 원문 → 각 언어 (tools/i18n.cjs)
const LOCALE_I18N = null;
if (!['ko', 'en', 'ja', 'zh-CN', 'zh-TW'].includes(LANG)) throw new Error(`Unsupported HVS_LANG: ${LANG}`);
function tr(text, list, strict = true) {
  for (const [from, to] of list || []) {
    if (!text.includes(from)) {
      if (strict) throw new Error(`i18n: 원문을 못 찾음 → ${from.slice(0, 80)}`);
      console.warn(`i18n: locale string not found → ${from.slice(0, 80)}`);
      continue;
    }
    text = text.split(from).join(to);
  }
  return text;
}
const resourceText = Object.fromEntries(Object.entries(require('./resource-text.json')).map(([key,values])=>
  [key,values[['ko','en','ja','zh-CN','zh-TW'].indexOf(LANG)]]));
const readSrc = p => {
  let text = read(p);
  if (EN_I18N) text = tr(text, EN_I18N[p]);
  if (LOCALE_I18N) text = tr(text, LOCALE_I18N[p], false);
  return text.replaceAll('__HVS_RESOURCE_TEXT__', JSON.stringify(resourceText))
    .replaceAll('__HVS_DELETE__', resourceText.clear).replaceAll('__HVS_HELP__', resourceText.help);
};
const mime = p => p.endsWith('.gif') ? 'image/gif' : p.endsWith('.png') ? 'image/png' : p.endsWith('.webp') ? 'image/webp' : 'image/svg+xml';
const data = p => `data:${mime(p)};base64,${(p.endsWith('.svg') ? Buffer.from(read(p), 'utf8') : fs.readFileSync(path.join(root,p))).toString('base64')}`;
const crypto0 = require('node:crypto');
const packs = {}, packMeta = {};
let html = readSrc('src/ui/index.html');
const css = read('src/ui/style.css') + '\n' + read('src/ui/fxplus.css');
// 효과음 묶음: assets/sounds/<묶음>/<소리이름>.wav|mp3|ogg|m4a + pack.json(이름·음량). 파일만 바꿔 넣고 빌드하면 교체된다.
const audioMime = p => p.endsWith('.mp3') ? 'audio/mpeg' : p.endsWith('.ogg') ? 'audio/ogg' : p.endsWith('.m4a') ? 'audio/mp4' : 'audio/wav';
const sounds = {};
const soundRoot = path.join(root, 'assets/sounds');
if (fs.existsSync(soundRoot)) for (const pack of fs.readdirSync(soundRoot).sort()) {
  const dir = path.join(soundRoot, pack);
  if (!fs.statSync(dir).isDirectory()) continue;
  const meta = fs.existsSync(path.join(dir, 'pack.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'pack.json'), 'utf8')) : {};
  const files = {};
  for (const f of fs.readdirSync(dir).sort()) {
    const m = /^(.+)\.(wav|mp3|ogg|m4a)$/i.exec(f);
    if (m) files[m[1]] = `data:${audioMime(f.toLowerCase())};base64,${fs.readFileSync(path.join(dir, f)).toString('base64')}`;
  }
  if (Object.keys(files).length) {
    sounds[pack] = { label: meta.label || pack, volume: meta.volume || {}, files: {} };
    packs[`sfx-${pack}`] = { files }; packMeta[`sfx-${pack}`] = { cat: 'sfx', label: meta.label || pack };
  }
}
// Only TCG hall artwork and BGM belong in map packs.
const bgm = {};
const mapLabels = fs.existsSync(path.join(root, 'assets/maps.json')) ? JSON.parse(read('assets/maps.json')) : {};
const mapIds = [...new Set(['cave', ...[['assets/bgm', /^([\w-]+)\.opus$/], ['assets/cardfx', /^hall-([\w-]+)\.webp$/]].flatMap(([d, re]) => fs.existsSync(path.join(root, d)) ? fs.readdirSync(path.join(root, d)).map(f => (re.exec(f) || [])[1]).filter(Boolean) : [])])];
for (const m of mapIds) {
  const mus = `assets/bgm/${m}.opus`, hall = `assets/cardfx/hall-${m}.webp`, body = {};
  if (fs.existsSync(path.join(root, hall))) body.hall = data(hall);
  if (fs.existsSync(path.join(root, mus))) body.bgm = `data:audio/ogg;base64,${fs.readFileSync(path.join(root, mus)).toString('base64')}`;
  packs[`map-${m}`] = body; packMeta[`map-${m}`] = { cat: 'map', hall: !!body.hall, bgm: !!body.bgm, label: mapLabels[m]?.label || m };
}
// 카드 이펙트: assets/cardfx/<이름>.webp (검정 배경 → 화면에서 screen 합성)
const cardfx = {};
const cardfxDir = path.join(root, 'assets/cardfx');
// 타격 이펙트(작음)는 스크립트에 넣고, 카드 그림·뒷면·홀 배경(큼)은 dist/packs/cardfx.json 으로 따로 내보내 처음 한 번만 받는다
const cardPack = {};
if (fs.existsSync(cardfxDir)) for (const f of fs.readdirSync(cardfxDir).sort()) if (/\.(webp|png)$/.test(f)) {
  const k = f.replace(/\.\w+$/, ''), v = data(`assets/cardfx/${f}`);
  if (/^hall-/.test(k)) continue;   // 맵 홀 배경은 map-<맵> 묶음으로
  if (/^(?:[njo]-|cardback$|hall$)/.test(k)) cardPack[k] = v; else cardfx[k] = v;
}
const cardPackBody = JSON.stringify(cardPack);
const cardPackMeta = { h: require('node:crypto').createHash('sha1').update(cardPackBody).digest('hex').slice(0, 10), kb: Math.round(Buffer.byteLength(cardPackBody) / 1024) };
fs.mkdirSync(path.join(root, 'dist/packs'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/packs/cardfx.json'), cardPackBody);
const js = readSrc('src/ui/app.js').replace('/*@AUDIO@*/', () => readSrc('src/ui/audio.js')).replace('/*@FXPLUS@*/', () => read('src/ui/fxplus.js')).replace('__HVS_BGM__', JSON.stringify(bgm)).replace('__HVS_SOUNDS__', JSON.stringify(sounds)).replace('__HVS_CARDFX__', JSON.stringify(cardfx));
html = html.replace('<link rel="stylesheet" href="style.css">', `<style>\n${css}\n</style>`)
  .replace('<script src="app.js" defer></script>', `<script>\n${js}\n</script>`)
  .replace('</body>', `<script>document.addEventListener('keydown',event=>{if(event.key==='Escape')parent.postMessage({type:'hv-side-scroll-test:close'},'*')});</script>\n</body>`);
const ordinary = Object.keys(cardPack).filter(k=>k.startsWith('o-')).map(k=>k.slice(2));
const sizes = JSON.parse(read('assets/monsters/sizes.json'));
const assetIndex = {};
fs.mkdirSync(path.join(root, 'dist', 'packs', 'assets'), { recursive: true });
for (const [name, b] of Object.entries(packs)) {
  const text = JSON.stringify(b);
  fs.writeFileSync(path.join(root, 'dist', 'packs', 'assets', `${name}.json`), text);
  assetIndex[name] = { ...packMeta[name], h: crypto0.createHash('sha1').update(text).digest('hex').slice(0, 10), kb: Math.round(Buffer.byteLength(text) / 1024) };
}
const source = readSrc('src/HentaiVerse-Card-Battle.user.js');
const scriptIcon = data('assets/cardfx/j-saint.webp');
if (!scriptIcon?.startsWith('data:image/webp;base64,')) throw new Error('Missing userscript icon');
let built = source
  .replace('__HVS_SCRIPT_ICON__', scriptIcon)
  .replace('__HVS_UI_DOCUMENT__', JSON.stringify(html))
  .replace('__HVS_ASSET_INDEX__', JSON.stringify(assetIndex))
  .replace('__HVS_MAP_IDS__', JSON.stringify(mapIds))
  .replace('__HVS_ORDINARY_KEYS__', JSON.stringify(ordinary))
  .replace('__HVS_MONSTER_SIZES__', JSON.stringify(sizes))
  .replace('__HVS_CARDFX_PACK__', JSON.stringify(cardPackMeta))
  .replace('__HVS_SYSTEM_MONSTER_PORTRAITS__', JSON.stringify(JSON.parse(read('assets/monsters/system-map.json'))));
if (built.includes('__HVS_')) throw new Error('Unresolved build placeholder');
fs.mkdirSync(path.join(root,'dist'),{recursive:true});
if (EN_I18N) built = tr(built, EN_I18N.final);
if (LOCALE_I18N) built = tr(built, LOCALE_I18N.final, false);
const suffix = { ko: '', en: '.en', ja: '.ja', 'zh-CN': '.zh-CN', 'zh-TW': '.zh-TW' }[LANG];
fs.writeFileSync(path.join(root,'dist',`HentaiVerse-Card-Battle${suffix}.user.js`), built);
console.log(`card pack ${cardPackMeta.kb}KB h=${cardPackMeta.h}`);
console.log(`Built TCG (${Buffer.byteLength(built)} bytes).`);
