const {chromium}=require('/opt/npm-tools/node_modules/playwright');const fs=require('fs');
const page=process.argv[3]||'/home/claude/test/jpxExt.html';
(async()=>{const b=await chromium.launch();
for(const [w,h,t] of [[1600,900,false],[1280,680,false],[390,844,true],[844,390,true]]){const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:t});const p=await ctx.newPage();
const errs=[];await p.route(/raw\.githubusercontent\.com/,r=>{if(/cardfx\.json/.test(r.request().url()))return r.fulfill({body:fs.readFileSync('/home/claude/cardbattle/dist/packs/cardfx.json'),contentType:'application/json'});const m=/packs\/hero\/(.+)$/.exec(r.request().url());const f='/home/claude/work/hentaiverse-side-scroll/dist/packs/hero/'+(m?m[1].split('?')[0]:'x');fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:'application/json'}):r.abort();});p.on('pageerror',e=>errs.push(e.message));
await p.setContent(fs.readFileSync(page,'utf8'));await p.addScriptTag({content:fs.readFileSync(process.argv[2],'utf8')});await p.waitForTimeout(7000);
const fr=p.frames()[1];
if(fr){fr.on&&0; await fr.evaluate(()=>{onEvent({kind:'monster-hit',id:[...cards.keys()][1],amount:1234,critical:false,action:'normal'});onEvent({kind:'monster-hit',id:[...cards.keys()][1],amount:2234,critical:true,action:'normal'});}).catch(e=>errs.push('fr:'+e.message));}
await p.waitForTimeout(250);
await p.screenshot({path:`/tmp/cb_${w}x${h}.png`});console.log(w,h,errs.join(' | ')||'ok');await ctx.close();}
await b.close();})();
