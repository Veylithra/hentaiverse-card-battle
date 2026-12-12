const {chromium}=require('/opt/npm-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
for(const [w,h,st] of [[1600,900,'mob'],[1600,900,'subculture'],[390,844,'mob']]){const p=await (await b.newContext({viewport:{width:w,height:h}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/raw\.githubusercontent\.com/,r=>{if(/cardfx\.json/.test(r.request().url()))return r.fulfill({body:fs.readFileSync('/home/claude/cardbattle/dist/packs/cardfx.json'),contentType:'application/json'});const m=/packs\/hero\/(.+)$/.exec(r.request().url());const f='/home/claude/work/hentaiverse-side-scroll/dist/packs/hero/'+(m?m[1].split('?')[0]:'x');fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:'application/json'}):r.abort();});
await p.addInitScript(s=>{try{localStorage.setItem('hvcb-settings-v1:persistent',JSON.stringify({heroStyle:s}))}catch{}},st);
await p.setContent(fs.readFileSync('/home/claude/test/jpxExt.html','utf8'));await p.addScriptTag({content:fs.readFileSync('dist/HentaiVerse-Card-Battle.user.js','utf8')});await p.waitForTimeout(6000);
const fr=p.frames()[1];
if(st==='subculture') await fr.evaluate(()=>{const s=document.querySelector('#hero-style');s.value='subculture';s.dispatchEvent(new Event('change'))});
await p.waitForTimeout(st==='subculture'?3000:0);
await fr.evaluate(()=>new Promise(r=>{document.querySelector('#sound-hint').hidden=true;onEvent({kind:'player-action',action:'skill',element:'fire'});setTimeout(()=>{document.getAnimations().forEach(a=>a.pause());r()},640)}));
await p.screenshot({path:`/tmp/ci_${st}_${w}_640.png`});
console.log(w,st,errs.join('|')||'ok',await fr.evaluate(()=>heroKeys.length));}
await b.close();})();
