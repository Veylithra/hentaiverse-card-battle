// 실제 전투 흐름을 흉내 낸 데모 영상: 드로우 → 공격 → 스킬 컷인 → 치명타 → 처치 → 피격 → 포션
const {chromium}=require('/opt/npm-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1600,height:900},recordVideo:{dir:'/tmp/vid',size:{width:960,height:540}}});const p=await ctx.newPage();
await p.route(/raw\.githubusercontent\.com/,r=>{if(/cardfx\.json/.test(r.request().url()))return r.fulfill({body:fs.readFileSync('/home/claude/cardbattle/dist/packs/cardfx.json'),contentType:'application/json'});const m=/packs\/hero\/(.+)$/.exec(r.request().url());const f='/home/claude/work/hentaiverse-side-scroll/dist/packs/hero/'+(m?m[1].split('?')[0]:'x');fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:'application/json'}):r.abort();});
await p.setContent(fs.readFileSync('/home/claude/test/jpxExt.html','utf8'));await p.addScriptTag({content:fs.readFileSync('dist/HentaiVerse-Card-Battle.user.js','utf8')});
fs.rmSync('/tmp/film3',{recursive:true,force:true});fs.mkdirSync('/tmp/film3');let i=0;const t0=Date.now();let kicked=false;
while(Date.now()-t0<13500){
  if(!kicked&&Date.now()-t0>3300&&p.frames()[1]){kicked=true;await p.frames()[1].evaluate(()=>{document.querySelector('#sound-hint').hidden=true;const K=[...cards.keys()];const T=(t,f)=>setTimeout(f,t);
   T(0,()=>{onEvent({kind:'player-action',action:'normal'})});T(120,()=>onEvent({kind:'monster-hit',id:K[0],amount:1234,action:'normal',element:'phys'}));
   T(600,()=>onEvent({kind:'player-action',action:'normal'}));T(720,()=>onEvent({kind:'monster-hit',id:K[0],amount:1876,action:'normal',element:'phys'}));
   T(1300,()=>onEvent({kind:'player-action',action:'skill',element:'fire'}));T(2300,()=>{onEvent({kind:'monster-hit',id:K[1],amount:3456,action:'magic',element:'fire'});onEvent({kind:'monster-hit',id:K[3],amount:2987,action:'magic',element:'fire'})});
   T(3000,()=>{const el=cards.get(K[0]);el.classList.add('dead');killFx(el);toGrave(el);});
   T(3900,()=>{cutinAt=0;onEvent({kind:'player-action',action:'normal'})});T(4020,()=>onEvent({kind:'monster-hit',id:K[2],amount:12345,critical:true,action:'normal',element:'phys'}));
   T(5600,()=>onEvent({kind:'player-hit',attackerId:K[4],amount:4321}));
   T(6500,()=>onEvent({kind:'player-action',action:'skill',element:'elec'}));T(6700,()=>onEvent({kind:'monster-hit',id:K[5],amount:2222,action:'magic',element:'elec'}));
   T(7700,()=>onEvent({kind:'item',item:'potion',name:'Health Potion'}));
  });}
  await p.waitForTimeout(100);i++;}
console.log(i,(Date.now()-t0)/1000);await ctx.close();await b.close();})();
