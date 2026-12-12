const {chromium}=require('/opt/npm-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:1600,height:900},deviceScaleFactor:.5})).newPage();
await p.route(/raw\.githubusercontent\.com/,r=>{if(/cardfx\.json/.test(r.request().url()))return r.fulfill({body:fs.readFileSync('/home/claude/cardbattle/dist/packs/cardfx.json'),contentType:'application/json'});const m=/packs\/hero\/(.+)$/.exec(r.request().url());const f='/home/claude/work/hentaiverse-side-scroll/dist/packs/hero/'+(m?m[1].split('?')[0]:'x');fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:'application/json'}):r.abort();});
await p.setContent(fs.readFileSync('/home/claude/test/jpxExt.html','utf8'));await p.addScriptTag({content:fs.readFileSync('dist/HentaiVerse-Card-Battle.user.js','utf8')});await p.waitForTimeout(6000);
const fr=p.frames()[1];
await fr.evaluate(()=>{document.querySelector('#sound-hint').hidden=true;const K=[...cards.keys()];const q=[
[0,()=>onEvent({kind:'player-action',action:'normal'})],[120,()=>onEvent({kind:'monster-hit',id:K[0],amount:1234,action:'normal',element:'phys'})],
[450,()=>onEvent({kind:'monster-hit',id:K[0],amount:1876,action:'normal',element:'phys'})],
[800,()=>onEvent({kind:'player-action',action:'skill',element:'fire'})],[950,()=>onEvent({kind:'monster-hit',id:K[2],amount:3456,action:'magic',element:'fire'})],
[1100,()=>onEvent({kind:'monster-hit',id:K[3],amount:2987,action:'magic',element:'elec'})],
[1500,()=>onEvent({kind:'player-action',action:'normal'})],[1620,()=>onEvent({kind:'monster-hit',id:K[4],amount:12345,critical:true,action:'normal',element:'phys'})],
[2100,()=>killFx(cards.get(K[0]))],[2100,()=>{cards.get(K[0]).classList.add('dead')}],
[2600,()=>onEvent({kind:'player-hit',attackerId:K[5],amount:4321,critical:false})],
[3200,()=>onEvent({kind:'item',item:'potion',name:'Health Potion'})]];
window.__go=()=>q.forEach(([t,f])=>setTimeout(f,t));});
await fr.evaluate(()=>__go());
const t0=Date.now();let i=0;fs.mkdirSync('/tmp/film',{recursive:true});
while(Date.now()-t0<4200){await p.screenshot({path:`/tmp/film/f${String(i++).padStart(3,'0')}.jpg`,type:'jpeg',quality:80});}
console.log(i,'frames in',Date.now()-t0);await b.close();})();
