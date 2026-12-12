const {chromium}=require('/opt/npm-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:1600,height:900},deviceScaleFactor:.5})).newPage();
await p.route(/raw\.githubusercontent\.com/,r=>{if(/cardfx\.json/.test(r.request().url()))return r.fulfill({body:fs.readFileSync('/home/claude/cardbattle/dist/packs/cardfx.json'),contentType:'application/json'});const m=/packs\/hero\/(.+)$/.exec(r.request().url());const f='/home/claude/work/hentaiverse-side-scroll/dist/packs/hero/'+(m?m[1].split('?')[0]:'x');fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:'application/json'}):r.abort();});
await p.setContent(fs.readFileSync('/home/claude/test/jpxExt.html','utf8'));await p.addScriptTag({content:fs.readFileSync('dist/HentaiVerse-Card-Battle.user.js','utf8')});
fs.rmSync('/tmp/film2',{recursive:true,force:true});fs.mkdirSync('/tmp/film2');let i=0;const t0=Date.now();
let kicked=false;
while(Date.now()-t0<6500){
  if(!kicked&&Date.now()-t0>3600&&p.frames()[1]){kicked=true;await p.frames()[1].evaluate(()=>{document.querySelector('#sound-hint').hidden=true;const K=[...cards.keys()];onEvent({kind:'player-action',action:'normal'});setTimeout(()=>onEvent({kind:'monster-hit',id:K[0],amount:8888,critical:true,action:'normal',element:'phys'}),120);setTimeout(()=>{const el=cards.get(K[0]);el.classList.add('dead');killFx(el);toGrave(el);},700);});}
  await p.screenshot({path:`/tmp/film2/f${String(i++).padStart(3,'0')}.jpg`,type:'jpeg',quality:80});}
console.log(i);await b.close();})();
