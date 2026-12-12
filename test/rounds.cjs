// 라운드 누적 테스트: 라운드를 N번 넘기며 DOM 노드 수·힙·애니메이션 수·한 프레임 시간을 잰다
const {chromium}=require('/opt/npm-tools/node_modules/playwright');const fs=require('fs');
const file=process.argv[2]||'dist/HentaiVerse-Card-Battle.user.js', N=+(process.argv[3]||40);
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await (await b.newContext({viewport:{width:1600,height:900}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/raw\.githubusercontent\.com/,r=>{const u=r.request().url();const m=/\/dist\/(packs\/.+?)(\?|$)/.exec(u);if(!m)return r.abort();const a='/home/claude/cardbattle/dist/'+m[1],b2='/home/claude/work/hentaiverse-side-scroll/dist/'+m[1];const f=fs.existsSync(a)?a:b2;fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:'application/json'}):r.abort();});
await p.setContent(fs.readFileSync('/home/claude/test/jpxExt.html','utf8'));await p.addScriptTag({content:fs.readFileSync(file,'utf8')});await p.waitForTimeout(6000);
const fr=p.frames()[1];await fr.evaluate(()=>{try{unlockAudio();}catch(e){}});await p.waitForTimeout(500);console.log('audio',await fr.evaluate(()=>audio&&audio.state));if(process.argv[4]!==undefined) await fr.evaluate(l=>FXP.setLevel(+l),process.argv[4]);
const probe=()=>fr.evaluate(()=>({dom:document.getElementsByTagName('*').length,anims:document.getAnimations().length,heap:Math.round((performance.memory?.usedJSHeapSize||0)/1e6),log:document.querySelectorAll('#log li').length,loot:document.querySelectorAll('#loot > *').length,fx:document.querySelector('#fx')?.childElementCount}));
const cdp=await p.context().newCDPSession(p);await cdp.send('Performance.enable');
const met=async()=>{await cdp.send('HeapProfiler.collectGarbage').catch(()=>{});const m=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));return {nodes:m.Nodes,listeners:m.JSEventListeners,heapMB:Math.round(m.JSHeapUsedSize/1e6),docs:m.Documents,layout:m.LayoutObjects};};
const frameMs=()=>fr.evaluate(()=>new Promise(res=>{let n=0,t0=performance.now();const f=()=>{if(++n<60)requestAnimationFrame(f);else res(Math.round((performance.now()-t0)/60*10)/10)};requestAnimationFrame(f);}));
const base=JSON.parse(JSON.stringify(await fr.evaluate(()=>lastState)));
console.log('start',await probe(),await met(),'frame',await frameMs());
for(let r=1;r<=N;r++){
  await fr.evaluate(([base,r])=>{const st=JSON.parse(JSON.stringify(base));st.round=r;st.total=999;st.monsters.forEach((m,i)=>{m.id=`r${r}m${i}`;});applyState(st);
    const ids=st.monsters.map(m=>m.id);
    ids.forEach((id,i)=>setTimeout(()=>{onEvent({kind:'player-action',action:i%2?'skill':'attack',element:['fire','cold','elec','dark','holy','wind','phys'][i%7]});onEvent({kind:'monster-hit',id,amount:3000+i*900,critical:i%3===0,action:'normal',element:['fire','cold','elec','dark','holy','wind','phys'][i%7]});onEvent({kind:'player-hit',attackerId:id,amount:500,critical:false});onEvent({kind:'drop',item:`${i} Credits`,gain:'credit'});},i*60));
    setTimeout(()=>{st.monsters.forEach(m=>{m.hp=0;m.defeated=true;});applyState(st);},ids.length*60+100);
  },[base,r]);
  await p.waitForTimeout(1400);
  if(r%10===0) await p.waitForTimeout(+process.env.SETTLE||0);
  if(r%10===0) console.log('round',r,await probe(),await met(),'frame',await frameMs());
}
console.log(errs.join(' | ')||'no errors');await b.close();})();
