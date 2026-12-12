// 핸버스 페이지 자체를 라운드마다 바꿔(몬스터 교체·로그 추가·체력바 감소) 부모 스크립트까지 포함한 누적 비용을 잰다
const {chromium}=require('/opt/npm-tools/node_modules/playwright');const fs=require('fs');
const file=process.argv[2], N=+(process.argv[3]||40), clearLog=process.argv[4]==='clear', LVL=process.argv[5];
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await (await b.newContext({viewport:{width:1600,height:900}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/raw\.githubusercontent\.com/,r=>{const u=r.request().url();const m=/\/dist\/(packs\/.+?)(\?|$)/.exec(u);if(!m)return r.abort();const a='/home/claude/cardbattle/dist/'+m[1],b2='/home/claude/work/hentaiverse-side-scroll/dist/'+m[1];const f=/HentaiVerse-Card/.test(file)||/cb0/.test(file)?(fs.existsSync(a)?a:b2):b2;fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:'application/json'}):r.abort();});
await p.setContent(fs.readFileSync('/home/claude/test/jpxExt.html','utf8'));await p.addScriptTag({content:fs.readFileSync(file,'utf8')});await p.waitForTimeout(6000);
if(LVL!==undefined) await p.frames()[1].evaluate(l=>FXP.setLevel(+l),LVL);
const cdp=await p.context().newCDPSession(p);await cdp.send('Performance.enable');
const met=async()=>{await cdp.send('HeapProfiler.collectGarbage').catch(()=>{});return Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));};
const names=['Rat','Slime','Goblin','Bat','Dragon','Wolf','Imp','Ghoul','Golem','Wisp','Harpy','Lizard','Kobold','Ogre'];
let prev=await met();
for(let r=1;r<=N;r++){
  await p.evaluate(([r,names,clearLog])=>{
    const right=document.querySelector('#battle_right');
    right.innerHTML=[1,2,3,4,5].map(i=>`<div class="btm1" id="mkey_${i}"><div class="btm3"><div>${names[(r*3+i)%names.length]}</div></div><img src="/y/bar_nbarfg.png" style="width:120px"><img src="/y/bar_nbargreen.png" style="width:120px"></div>`).join('');
    const log=document.querySelector('#textlog');
    if(clearLog) log.innerHTML='';
    log.insertAdjacentHTML('afterbegin',`<tr><td>Initializing random encounter (Round ${r} / 999) ...</td></tr>`+[1,2,3,4,5].map(i=>`<tr><td>Spawned Monster ${'ABCDE'[i-1]}: MID=${100+i} (${names[(r*3+i)%names.length]}) LV=${r}</td></tr>`).join(''));
    let t=0;
    for(let k=0;k<5;k++){ setTimeout(()=>{ const nm=names[(r*3+k+1)%names.length];
      log.insertAdjacentHTML('afterbegin',`<tr><td>You hit ${nm} for ${1000+k*333} fire damage.</td></tr><tr><td>${nm} hits you for 120 crushing damage.</td></tr>`);
      const bar=document.querySelectorAll('#battle_right .btm1')[k]?.querySelector('img[src*=nbargreen]'); if(bar){bar.style.width='0px'; bar.closest('.btm1').style.opacity='0.3';}
    }, t+=180); }
  },[r,names,clearLog]);
  await p.waitForTimeout(1500);
  if(r%10===0){ const m=await met(); const fr=p.frames()[1];
    const ui=await fr.evaluate(()=>({dom:document.getElementsByTagName('*').length,anims:document.getAnimations().length}));
    console.log('round',r,'pageCPU/round ms',Math.round((m.TaskDuration-prev.TaskDuration)*1000/10),'script',Math.round((m.ScriptDuration-prev.ScriptDuration)*1000/10),'style',Math.round((m.RecalcStyleDuration-prev.RecalcStyleDuration)*1000/10),'nodes',m.Nodes,'listeners',m.JSEventListeners,'heapMB',Math.round(m.JSHeapUsedSize/1e6),'hvLogRows',await p.evaluate(()=>document.querySelectorAll('#textlog tr').length),ui); prev=m; }
}
console.log(errs.join(' | ')||'no errors');await b.close();})();
