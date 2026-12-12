// 페이지 새로고침형 라운드: 같은 브라우저 저장소로 N번 다시 열면서 시작 시간·저장소 크기를 잰다
const {chromium}=require('/opt/npm-tools/node_modules/playwright');const fs=require('fs');const http=require('http');
const file=process.argv[2], N=+(process.argv[3]||15), file2=process.argv[4];
const page=fs.readFileSync('/home/claude/test/jpxExt.html','utf8');
const srv=http.createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html'});r.end(page);}).listen(18765);
(async()=>{const ctx=await chromium.launchPersistentContext('/tmp/reload-prof-'+Date.now(),{viewport:{width:1600,height:900}});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/raw\.githubusercontent\.com/,r=>{const u=r.request().url();const m=/\/dist\/(packs\/.+?)(\?|$)/.exec(u);if(!m)return r.abort();fetched.push(m[1].replace(/\?.*/,''));const a='/home/claude/cardbattle/dist/'+m[1],b2='/home/claude/work/hentaiverse-side-scroll/dist/'+m[1];const f=fs.existsSync(a)?a:b2;fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:'application/json'}):r.abort();});
const src=fs.readFileSync(file,'utf8'), src2=file2?fs.readFileSync(file2,'utf8'):'';let fetched=[];
for(let i=1;i<=N;i++){
  await p.goto('http://localhost:18765/battle');const t0=Date.now();
  fetched=[];if(src2) await p.addScriptTag({content:src2});await p.addScriptTag({content:src});
  let ok=false;for(let k=0;k<200&&!ok;k++){await p.waitForTimeout(50);const fr=p.frames()[1];if(fr) ok=await fr.evaluate(()=>typeof lastState!=='undefined'&&!!lastState&&document.querySelectorAll('.foe img[src^="data:"],.enemy-art[src^="data:"]').length>0).catch(()=>false);}
  const t=Date.now()-t0;
  const st=await p.evaluate(async()=>{const e=await navigator.storage.estimate();let ls=0;for(let k=0;k<localStorage.length;k++){const key=localStorage.key(k);ls+=key.length+localStorage.getItem(key).length;}let ss=0;for(let k=0;k<sessionStorage.length;k++){const key=sessionStorage.key(k);ss+=key.length+sessionStorage.getItem(key).length;}return {idbMB:+(e.usage/1e6).toFixed(1),lsKB:Math.round(ls/1024),ssKB:Math.round(ss/1024)};});
  await p.waitForTimeout(1500);const kb=fetched.reduce((a,f)=>{const x='/home/claude/cardbattle/dist/'+f,y='/home/claude/work/hentaiverse-side-scroll/dist/'+f;return a+(fs.existsSync(x)?fs.statSync(x).size:fs.existsSync(y)?fs.statSync(y).size:0)},0);
  console.log('load',i,'ready ms',ok?t:'timeout',st,'downloaded',Math.round(kb/1024)+'KB',fetched.filter(f=>/assets/.test(f)).map(f=>f.split('/').pop()).join(','));
  await p.waitForTimeout(800);
}
console.log(errs.join(' | ')||'no errors');await ctx.close();srv.close();})();
