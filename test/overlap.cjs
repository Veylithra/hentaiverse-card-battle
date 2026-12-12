// 버프가 많을 때 버프칸이 다른 칸과 겹치거나 화면 밖으로 나가는지 잰다
const {chromium}=require('/opt/npm-tools/node_modules/playwright');const fs=require('fs');
const N=+(process.argv[2]||24);
(async()=>{const b=await chromium.launch();
for(const [w,h] of [[1600,900],[1366,768],[1280,650],[1920,1080],[2560,1080],[390,844],[360,740],[844,390],[740,360]]){const p=await (await b.newContext({viewport:{width:w,height:h}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/raw\.githubusercontent\.com/,r=>{if(/cardfx\.json/.test(r.request().url()))return r.fulfill({body:fs.readFileSync('dist/packs/cardfx.json'),contentType:'application/json'});const m=/packs\/hero\/(.+)$/.exec(r.request().url());const f='/home/claude/work/hentaiverse-side-scroll/dist/packs/hero/'+(m?m[1].split('?')[0]:'x');fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:'application/json'}):r.abort();});
await p.setContent(fs.readFileSync('/home/claude/test/jpxExt.html','utf8'));await p.addScriptTag({content:fs.readFileSync('dist/HentaiVerse-Card-Battle.user.js','utf8')});await p.waitForTimeout(4000);
const fr=p.frames()[1];
const r=await fr.evaluate(n=>{const src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30"><rect width="30" height="30" fill="#3a8"/></svg>');
 const L=Array.from({length:n},(_,i)=>({src,name:'Buff '+i,turns:String(i+3)}));renderBuffs(L);renderQuick(Array.from({length:7},()=>({src})));document.querySelector('#sound-hint').hidden=true;
 const R=q=>{const e=document.querySelector(q);if(!e||getComputedStyle(e).display==='none')return null;const r=e.getBoundingClientRect();return r.width?r:null};
 const bf=R('#buffs');const out=[];const vw=innerWidth,vh=innerHeight;
 // 실제로 보이는 버프 칸의 범위
 const items=[...document.querySelectorAll('#buffs .buff')].map(e=>e.getBoundingClientRect());
 const ub={l:Math.min(...items.map(r=>r.left)),r:Math.max(...items.map(r=>r.right)),t:Math.min(...items.map(r=>r.top)),b:Math.max(...items.map(r=>r.bottom))};
 if(ub.r>vw+1||ub.b>vh+1||ub.l<-1)out.push('OFFSCREEN');
 for(const q of ['.profile','.log','#quickbar','.status','.icons','.foe','.piles','.feed']){for(const e of document.querySelectorAll(q)){if(getComputedStyle(e).display==='none')continue;const o=e.getBoundingClientRect();if(!o.width)continue;
   const ov=!(ub.r<=o.left||ub.l>=o.right||ub.b<=o.top||ub.t>=o.bottom);if(ov){out.push('x'+q);break;}}}
 // 퀵바 vs 덱, 로그 vs 퀵바
 const pair=(a,b)=>{const A=R(a),B=R(b);return A&&B&&!(A.right<=B.left||A.left>=B.right||A.bottom<=B.top||A.top>=B.bottom)};
 if(pair('#quickbar','.piles'))out.push('quick×piles');if(pair('.log','#quickbar'))out.push('log×quick');
 return `${items.length} shown, rows ${new Set(items.map(r=>Math.round(r.top))).size} ${out.join(' ')||'OK'}`},N);
await p.screenshot({path:`/tmp/ov_${w}x${h}.png`});console.log(w,h,r,errs.join('|'));}
await b.close();})();
