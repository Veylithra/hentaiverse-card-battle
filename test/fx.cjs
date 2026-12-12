// 타격 이펙트를 프레임별로 찍는다
const {chromium}=require('/opt/npm-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:1600,height:900}})).newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/raw\.githubusercontent\.com/,r=>{if(/cardfx\.json/.test(r.request().url()))return r.fulfill({body:fs.readFileSync('/home/claude/cardbattle/dist/packs/cardfx.json'),contentType:'application/json'});const m=/packs\/hero\/(.+)$/.exec(r.request().url());const f='/home/claude/work/hentaiverse-side-scroll/dist/packs/hero/'+(m?m[1].split('?')[0]:'x');fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:'application/json'}):r.abort();});
await p.setContent(fs.readFileSync('/home/claude/test/jpxExt.html','utf8'));await p.addScriptTag({content:fs.readFileSync('dist/HentaiVerse-Card-Battle.user.js','utf8')});await p.waitForTimeout(6000);
const fr=p.frames()[1];
const shots=[[ 'crit',`onEvent({kind:'player-action',action:'normal'});setTimeout(()=>onEvent({kind:'monster-hit',id:[...cards.keys()][2],amount:12345,critical:true,action:'normal',element:'phys'}),120)`,[180,260,420]],
['fire',`onEvent({kind:'monster-hit',id:[...cards.keys()][3],amount:3456,critical:false,action:'magic',element:'fire'});onEvent({kind:'monster-hit',id:[...cards.keys()][4],amount:2456,critical:false,action:'magic',element:'elec'})`,[90,200]],
['kill',`killFx([...cards.values()][0]);onEvent({kind:'monster-hit',id:[...cards.keys()][1],amount:777,action:'magic',element:'cold'});showCombo(7)`,[120,300]],
['hurt',`onEvent({kind:'player-hit',attackerId:[...cards.keys()][5],amount:4321,critical:true})`,[160,320]],
['heal',`onEvent({kind:'item',item:'potion',name:'Health Potion'});onEvent({kind:'player-action',action:'skill',element:'holy'})`,[250]]];
for(const [n,code,ts] of shots){await fr.evaluate(code);let t0=0;for(const t of ts){await p.waitForTimeout(t-t0);t0=t;await p.screenshot({path:`/tmp/fx_${n}_${t}.png`});}await p.waitForTimeout(1200);}
console.log(errs.join('|')||'ok');await b.close();})();
