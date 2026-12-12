// Verify the actual builds, including the narrow quickbar and the desktop loot tray.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.HVS_PLAYWRIGHT || 'playwright');
const dist = path.join(__dirname, '../dist');
const pack = JSON.parse(fs.readFileSync(path.join(dist,'packs/cardfx.json'),'utf8'));
(async () => {
  const browser = await chromium.launch({headless:true,executablePath:process.env.HVS_CHROME});
  try {
    let cases = 0;
    for (const suffix of ['', '.en', '.ja', '.zh-CN', '.zh-TW']) {
      const src = fs.readFileSync(path.join(dist,'HentaiVerse-Card-Battle' + suffix + '.user.js'),'utf8');
      const page = await browser.newPage({viewport:{width:1280,height:720},isMobile:true,hasTouch:true});
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.route('**/*', route => route.abort());
      await page.setContent(JSON.parse(src.match(/const UI_DOCUMENT = (".*");/)[1]));
      await page.evaluate(pack => {
        soundEnabled=false;
        CARDFX={...CARDFX,...pack};
        window.battle={round:32,total:100,battleActive:true,cutin:false,soundEnabled:false,
          player:{name:'Test',job:'saint',char:'saint',hp:{text:'1000',ratio:1}},
          monsters:Array.from({length:10},(_,i)=>({id:'mkey_'+i,name:'Monster '+i,slot:String.fromCharCode(65+i),hp:100,cardKey:'card-normal:humanoid',rarity:'normal'}))};
        applyState(battle);
        for(let i=0;i<5;i++) $('#loot').append(rewardCard({name:'Credits',tier:'credit',icon:'✦'}));
      },pack);
      await page.waitForTimeout(2050);
      for (const [width,height] of [[1280,720],[844,390],[390,844],[320,640]]) {
        await page.setViewportSize({width,height});
        await page.waitForTimeout(100);
        const failures = await page.evaluate(() => {
          const failures = [];
          const overlaps=(a,b)=>b.width>0 && b.height>0 && Math.min(a.right,b.right)>Math.max(a.left,b.left) && Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top);
          for(const quick of [0,6]) {
            renderQuick(Array.from({length:quick},(_,id)=>({id,src:CARDFX.cardback})));
            for(const n of [2,5,73,888,1234]){
              comboAt=performance.now();showCombo(n);
              const box=$('#combo'), rect=box.getBoundingClientRect(), card=$('#hero-card').getBoundingClientRect();
              const portrait=app.classList.contains('pv');
              const fail=msg=>failures.push({quick,n,msg});
              if(!rect.width || rect.left<0 || rect.bottom>innerHeight+1 || getComputedStyle(box).pointerEvents!=='none') fail('bounds');
              if (portrait ? Math.abs(rect.left-card.left)>1 || rect.bottom>card.top : rect.right>card.left || Math.abs(rect.top-card.top)>7) fail('anchor');
              if ($('#combo b').textContent!==String(n) || box.scrollWidth>box.clientWidth+1) fail('count');
              for(const el of document.querySelectorAll('#hero-card,#foes .foe,#quickbar button,#loot .reward,.pile,#command-list,#actions button,#feed')){
                if(overlaps(rect,el.getBoundingClientRect())) fail(el.id || el.className);
              }
              if(box.getAnimations({subtree:true}).length>2) fail('stacked effects');
            }
          }
          hideCombo();
          return failures;
        });
        assert.deepEqual(failures,[],JSON.stringify({suffix,width,failures:failures.slice(0,4)}));
        cases+=10;
      }
      if(!suffix) {
        const actual=await page.evaluate(async()=>{
          const frame=()=>new Promise(requestAnimationFrame);
          const hit=()=>onEvent({kind:'monster-hit',id:'mkey_0',amount:7288,element:'phys',critical:false});
          combo=0;hit();await frame();const single=$('#combo').hidden;
          hit();hit();await frame();const three=$('#combo b').textContent;
          const duplicate=$('#feed-text').textContent.includes('COMBO');
          await new Promise(r=>setTimeout(r,1750));const expired=$('#combo').hidden;
          hit();hit();await frame();const fresh=$('#combo b').textContent;
          applyState({...battle,round:33});await frame();
          return {single,three,duplicate,expired,fresh,clean:$('#combo').hidden&&combo===0&&!$('#combo').getAnimations({subtree:true}).length};
        });
        assert.deepEqual(actual,{single:true,three:'3',duplicate:false,expired:true,fresh:'2',clean:true});
      }
      assert.deepEqual(errors,[]);
      await page.close();
    }
    console.log('PASS', cases, 'layout checks, burst count, expiry and round cleanup');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
