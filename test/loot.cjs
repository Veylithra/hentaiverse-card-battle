const {chromium}=require('/opt/npm-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
for(const [w,h] of [[1600,900],[390,844]]){const p=await (await b.newContext({viewport:{width:w,height:h}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/raw\.githubusercontent\.com/,r=>{if(/cardfx\.json/.test(r.request().url()))return r.fulfill({body:fs.readFileSync('dist/packs/cardfx.json'),contentType:'application/json'});const m=/packs\/hero\/(.+)$/.exec(r.request().url());const f='/home/claude/work/hentaiverse-side-scroll/dist/packs/hero/'+(m?m[1].split('?')[0]:'x');fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:'application/json'}):r.abort();});
await p.setContent(fs.readFileSync('/home/claude/test/jpxExt.html','utf8'));await p.addScriptTag({content:fs.readFileSync('dist/HentaiVerse-Card-Battle.user.js','utf8')});await p.waitForTimeout(5000);
const fr=p.frames()[1];
await fr.evaluate(()=>{document.querySelector('#sound-hint').hidden=true;const D=[{item:'Health Draught'},{item:'Legendary Ethereal Rapier of Slaughter',color:'#f80'},{item:'1,234 Credits',gain:'credit'},{item:'5,678 EXP',gain:'exp'},{item:'Superior Phase Cap of the Owl'},{item:'Peerless Power Gauntlets'},{item:'Crystal of Vigor'}];D.forEach((d,i)=>setTimeout(()=>onEvent({kind:'drop',...d}),i*150));});
await p.waitForTimeout(1700);await p.screenshot({path:`/tmp/loot_${w}.png`});
await fr.evaluate(()=>{const s={...lastState,completion:'You are Victorious! Round 3 cleared.',completionAction:'next'};applyState(s);});
await p.waitForTimeout(1500);await p.screenshot({path:`/tmp/lootres_${w}.png`});console.log(w,errs.join('|')||'ok');}
await b.close();})();
