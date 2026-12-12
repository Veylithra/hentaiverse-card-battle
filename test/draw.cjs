// 드로우·홀로그램·WARNING·처치 더미 연출을 프레임으로
const {chromium}=require('/opt/npm-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:1600,height:900}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/raw\.githubusercontent\.com/,r=>{if(/cardfx\.json/.test(r.request().url()))return r.fulfill({body:fs.readFileSync('/home/claude/cardbattle/dist/packs/cardfx.json'),contentType:'application/json'});const m=/packs\/hero\/(.+)$/.exec(r.request().url());const f='/home/claude/work/hentaiverse-side-scroll/dist/packs/hero/'+(m?m[1].split('?')[0]:'x');fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:'application/json'}):r.abort();});
await p.setContent(fs.readFileSync('/home/claude/test/jpxExt.html','utf8'));await p.addScriptTag({content:fs.readFileSync('dist/HentaiVerse-Card-Battle.user.js','utf8')});
const fr=()=>p.frames()[1];
for(const t of [500,900,1300,1700,2400]){await p.waitForTimeout(t-(t===500?0:[500,900,1300,1700,2400][[500,900,1300,1700,2400].indexOf(t)-1]));await p.screenshot({path:`/tmp/dr_${t}.png`});}
// 새 라운드: 네임드 포함으로 상태를 다시 넣는다
await fr().evaluate(()=>{document.querySelector('#sound-hint').hidden=true;const K=[...cards.values()];const last=window.__lastState;});
await fr().evaluate(()=>{const el=[...cards.values()][1];killFx(el);toGrave(el);el.classList.add('dead');});
for(const t of [700,900,1100,1500]){await p.waitForTimeout(t===700?700:200);await p.screenshot({path:`/tmp/dr_g${t}.png`,clip:{x:0,y:520,width:700,height:380}});}
await p.mouse.move(800,250);await p.mouse.move(830,215);await p.waitForTimeout(300);await p.screenshot({path:'/tmp/dr_tilt.png'});
console.log(await fr().evaluate(()=>{const g=document.querySelector('.grave');return [g.className,getComputedStyle(g.querySelector('.pile-cards')).transform,getComputedStyle(g).transform,g.getAnimations({subtree:true}).map(a=>a.animationName+':'+a.playState).join(',')].join(' | ')}));console.log(errs.join('|')||'ok', await fr().evaluate(()=>[...cards.values()].filter(c=>c.classList.contains('named')).length));await b.close();})();
