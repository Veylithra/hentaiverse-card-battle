// Exercise the packaged battle UI and its local audio with synthetic log events.
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {chromium} = require(process.env.HVS_PLAYWRIGHT || 'playwright');
const read = name => fs.readFileSync(path.resolve(__dirname,'../dist',name),'utf8');
const bundle = read('HentaiVerse-Card-Battle.user.js');
const html = JSON.parse(bundle.match(/const UI_DOCUMENT = (".*");/)[1]);
(async()=>{
  const browser = await chromium.launch({headless:true,executablePath:process.env.HVS_CHROME,args:['--mute-audio','--autoplay-policy=no-user-gesture-required']});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>r.abort());
    await page.setContent('<div id="ctrl-widget">Battle style: Fire Mage</div>');
    const boot=/  if\(document.readyState==='loading'\).*else start\(\);/;
    await page.addScriptTag({content:bundle.replace(boot,"  window.spellProbe={heroChoice,recordSpell,settings};")});
    const choices=await page.evaluate(()=>{
      const {heroChoice,recordSpell,settings}=window.spellProbe;
      recordSpell('Frost');recordSpell('Frost');recordSpell('Wind');
      const first=heroChoice();
      document.querySelector('#ctrl-widget').textContent='戦闘スタイル：雷魔法';
      settings.heroChar='shield-knight';
      const second=heroChoice();
      return [first.warmElements,second.warmElements];
    });
    assert.deepEqual(choices,[['fire','cold','wind'],['phys','elec','cold','wind']]);
    await page.goto('about:blank');
    await page.setContent(html);
    await page.evaluate(({art,sfx})=>{
      CARDFX={...CARDFX,...art};
      window.state={round:1,total:9,battleActive:true,bgm:0,soundEnabled:true,fxLevel:2,cutin:true,
        player:{name:'Test',job:'fire-mage',char:'fire-mage',warmElements:['fire','cold'],hp:{ratio:1},mp:{ratio:1},sp:{ratio:1}},
        monsters:Array.from({length:8},(_,i)=>({id:'mkey_'+(i+1),slot:String.fromCharCode(65+i),name:'Enemy '+i,hp:100,rarity:'normal',cardKey:'card-normal:humanoid'}))};
      applyState(structuredClone(state));
      onPack('sfx-v2',sfx);setSoundPack('v2');unlockAudio();
      window.wait=ms=>new Promise(r=>setTimeout(r,ms));
      window.cast=element=>onEvent({kind:'player-action',action:'skill',element});
      window.hit=(id,element)=>onEvent({kind:'monster-hit',id:'mkey_'+id,critical:true,amount:10000+id,action:'magic',element});
    },{art:JSON.parse(read('packs/cardfx.json')),sfx:JSON.parse(read('packs/assets/sfx-v2.json'))});
    await page.waitForFunction(()=>audio.state==='running' && packBufs.has('v2:castFire') && spellArt.get('fire')===null && spellArt.get('cold')===null && !preparingHero && !document.querySelector('.flying,.drawing'),null,{timeout:8000});
    const sample=await page.evaluate(async()=>{
      const play=AudioBufferSourceNode.prototype.start;
      const heard=[],shown=[],registered=damageOn;
      let tick=0,raf;
      const frame=()=>{tick++;raf=requestAnimationFrame(frame)};frame();
      const start=performance.now();
      AudioBufferSourceNode.prototype.start=function(...args){
        for(const [key,buf] of packBufs)if(this.buffer===buf)heard.push([key,tick]);
        return play.apply(this,args);
      };
      damageOn=(...args)=>{shown.push([args[1],tick,performance.now()-start]);return registered(...args)};
      cutinAt=-1e5;
      cast('fire');for(let i=1;i<=8;i++)hit(i,'fire');
      const early=shown.length;
      await wait(320);cancelAnimationFrame(raf);
      const box=document.querySelector('.cutin.skill');
      const burst=!!fxLayer.querySelector('.fxs.boom');
      AudioBufferSourceNode.prototype.start=play;damageOn=registered;
      return {heard,shown,early,burst,cut:!!box,combo};
    });
    assert.equal(sample.early,8);assert.equal(sample.shown.length,8);
    assert.equal(new Set(sample.shown.map(h=>h[1])).size,1);
    assert.equal(new Set(sample.shown.map(h=>h[0])).size,8);
    assert(sample.burst && sample.cut && sample.combo===8);
    assert(!sample.heard.some(([k])=>k.includes('castFire')));
    assert(sample.heard.some(([key,tick])=>key==='v2:fire' && tick===sample.shown[0][1]));
    assert.equal(sample.shown[0][1],1);
    console.log('8 simultaneous hits after',Math.round(sample.shown[0][2]),'ms',sample.heard);
    const loading=await page.evaluate(async()=>{
      const original=prepareElement,orig=damageOn,play=AudioBufferSourceNode.prototype.start;
      const heard=[],shown=[];
      let ready;prepareElement=()=>new Promise(resolve=>{ready=resolve});
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.buffer===packBufs.get('v2:castCold'))heard.push('cue');
        if(this.buffer===packBufs.get('v2:cold'))heard.push('impact');
        return play.apply(this,args);
      };
      damageOn=(...args)=>{shown.push(args[1]);return orig(...args)};
      cast('cold');hit(1,'cold');hit(2,'cold');
      await wait(65);
      const before=shown.length;
      ready();await wait(20);
      const after=shown.length;
      cast('cold');hit(3,'cold');ready();await wait(80);
      prepareElement=original;damageOn=orig;AudioBufferSourceNode.prototype.start=play;
      return {before,after,heard,shown};
    });
    assert.equal(loading.before,0);assert.equal(loading.after,2);
    assert.deepEqual(loading.shown,[10001,10002,10003]);
    assert.deepEqual(loading.heard.slice(0,2),['cue','impact']);
    assert.equal(loading.heard.filter(k=>k==='cue').length,1);
    const rest=await page.evaluate(async()=>{
      const log=[],orig=damageOn;damageOn=(...a)=>{log.push(a[1]);return orig(...a)};
      soundEnabled=false;cutinOn=false;
      const original=prepareElement;
      prepareElement=()=>new Promise(()=>{});
      cast('cold');hit(1,'cold');
      await wait(260);
      const timeout=log.length;
      prepareElement=original;
      cast('wind');hit(2,'wind');cast('dark');hit(3,'dark');await wait(210);
      cast('phys');hit(4,'phys');
      const before=log.slice();
      prepareElement=()=>new Promise(()=>{});cast('elec');hit(5,'elec');applyState({...structuredClone(state),round:2});
      await wait(260);
      return {timeout,before,after:log,stale:!!pendingSpell||!!document.querySelector('.dmg,.cutin'),combo};
    });
    assert.equal(rest.timeout,1);assert.deepEqual(rest.before,[10001,10002,10003,10004]);
    assert.deepEqual(rest.after,rest.before);assert.equal(rest.combo,0);assert(!rest.stale);
    assert.deepEqual(errors,[]);
    console.log('PASS: warm effects, cue, grouped hit audio/visuals, muted deadline, consecutive casts, immediate physical, round cancellation.');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
