const {chromium}=require('/opt/npm-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
for(const [w,h] of [[1280,650],[1600,900],[390,844],[844,390]]){const p=await (await b.newContext({viewport:{width:w,height:h}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/raw\.githubusercontent\.com/,r=>{if(/cardfx\.json/.test(r.request().url()))return r.fulfill({body:fs.readFileSync('/home/claude/cardbattle/dist/packs/cardfx.json'),contentType:'application/json'});const m=/packs\/hero\/(.+)$/.exec(r.request().url());const f='/home/claude/work/hentaiverse-side-scroll/dist/packs/hero/'+(m?m[1].split('?')[0]:'x');fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:'application/json'}):r.abort();});
await p.setContent(fs.readFileSync('/home/claude/test/jpxExt.html','utf8'));await p.addScriptTag({content:fs.readFileSync('dist/HentaiVerse-Card-Battle.user.js','utf8')});await p.waitForTimeout(5000);
const fr=p.frames()[1];
await fr.evaluate(()=>{const src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30"><rect width="30" height="30" fill="#3a8"/></svg>');const L=Array.from({length:15},(_,i)=>({src,name:'Buff '+i,turns:String(i+3)}));const q=Array.from({length:7},()=>({src,title:'q'}));
renderBuffs(L);renderQuick(q);document.querySelector('#sound-hint').hidden=true;});
await p.waitForTimeout(1500);await p.screenshot({path:`/tmp/bf_${w}x${h}.png`});console.log(w,h,errs.join('|')||'ok',await fr.evaluate(()=>document.querySelector('#app').className+' '+document.querySelectorAll('#buffs .buff').length));}
await b.close();})();
