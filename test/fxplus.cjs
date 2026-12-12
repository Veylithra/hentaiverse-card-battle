const {chromium}=require('/opt/npm-tools/node_modules/playwright');const fs=require('fs');
const file=process.argv[2]||'dist/HentaiVerse-Card-Battle.user.js', W=+(process.argv[3]||1600), H=+(process.argv[4]||900), tag=process.argv[5]||'pc';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:W,height:H},hasTouch:W<H});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/raw\.githubusercontent\.com/,r=>{const u=r.request().url();const m=/\/dist\/(packs\/.+?)(\?|$)/.exec(u);if(!m)return r.abort();const a='/home/claude/cardbattle/dist/'+m[1],b2='/home/claude/work/hentaiverse-side-scroll/dist/'+m[1];const f=fs.existsSync(a)?a:b2;fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:'application/json'}):r.abort();});
await p.setContent(fs.readFileSync('/home/claude/test/jpxExt.html','utf8'));await p.addScriptTag({content:fs.readFileSync(file,'utf8')});await p.waitForTimeout(6500);
const fr=p.frames()[1];
await fr.evaluate(()=>{document.querySelector('#sound-hint').hidden=true;FXP.setLevel(2);});
// 1) 치명타: 임팩트 프레임 f2 순간
await fr.evaluate(()=>{const k=[...cards.keys()];onEvent({kind:'monster-hit',id:k[0],amount:900,critical:false,action:'normal',element:'phys'});});
await p.waitForTimeout(400);
await fr.evaluate(()=>{const k=[...cards.keys()];onEvent({kind:'monster-hit',id:k[1],amount:9200,critical:true,action:'normal',element:'fire'});});
await p.waitForTimeout(25);await p.screenshot({path:`/tmp/fxp_${tag}_1impact.png`});
await p.waitForTimeout(70);await p.screenshot({path:`/tmp/fxp_${tag}_2impact2.png`});
await p.waitForTimeout(1300);
// 2) 처치(속성별) + 균열
const kill=async(i,elem)=>{await fr.evaluate(([i,elem])=>{const k=[...cards.keys()];const el=cards.get(k[i]);el._elem=elem;onEvent({kind:'monster-hit',id:k[i],amount:20000,critical:false,action:'normal',element:elem});
 const st=JSON.parse(JSON.stringify(lastState));st.monsters[i].hp=0;st.monsters[i].defeated=true;lastState.monsters[i].hp=0;lastState.monsters[i].defeated=true;sigFoes='';applyState(lastState);},[i,elem]);};
await kill(2,'cold');await p.waitForTimeout(160);await p.screenshot({path:`/tmp/fxp_${tag}_3cold.png`});
await p.waitForTimeout(900);
await kill(3,'fire');await p.waitForTimeout(260);await p.screenshot({path:`/tmp/fxp_${tag}_4fire.png`});
await p.waitForTimeout(900);
await kill(4,'dark');await p.waitForTimeout(300);await p.screenshot({path:`/tmp/fxp_${tag}_5dark.png`});
await p.waitForTimeout(1200);
// 3) 위기 + 잔상 바
await fr.evaluate(()=>{lastState.player.hp={ratio:.22,text:'8,800/40,100'};applyState(lastState);});
await p.waitForTimeout(200);await p.screenshot({path:`/tmp/fxp_${tag}_6crisis.png`});
console.log(tag,errs.join(' | ')||'no errors', await fr.evaluate(()=>({lvl:FXP.level,aura:document.querySelectorAll('.fxp-aura').length,exp:document.querySelectorAll('.fxp-exp').length})));
await b.close();})();
