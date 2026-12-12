const {chromium}=require('/opt/npm-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:1600,height:900}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/raw\.githubusercontent\.com/,r=>{if(/cardfx\.json/.test(r.request().url()))return r.fulfill({body:fs.readFileSync('dist/packs/cardfx.json'),contentType:'application/json'});const m=/packs\/hero\/(.+)$/.exec(r.request().url());const f='/home/claude/work/hentaiverse-side-scroll/dist/packs/hero/'+(m?m[1].split('?')[0]:'x');fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:'application/json'}):r.abort();});
await p.setContent(fs.readFileSync('/home/claude/test/jpxExt.html','utf8'));await p.addScriptTag({content:fs.readFileSync('dist/HentaiVerse-Card-Battle.user.js','utf8')});await p.waitForTimeout(4500);
const fr=p.frames()[1];
for(const m of ['forest','cave','ruins']){await fr.evaluate(m=>{document.querySelector('#sound-hint').hidden=true;applyState({...lastState,map:m,mapSetting:m});},m);await p.waitForTimeout(600);
 console.log(m,await fr.evaluate(()=>[mapId,bgmMap,document.querySelector('#room-art').style.backgroundImage.length>1000]));await p.screenshot({path:`/tmp/map_${m}.png`});}
console.log(errs.join('|')||'ok');await b.close();})();
