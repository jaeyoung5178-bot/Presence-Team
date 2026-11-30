import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium,webkit}=require('/Users/jaeyoung5178/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=resolve(new URL('../',import.meta.url).pathname),out=process.env.PRESENCE_QA_OUT||'/tmp/weekly-catchup-access-20261130/mobile-download-diagnostic';
await mkdir(out,{recursive:true});
const source=await readFile(resolve(root,'index.html'),'utf8');
const loader=source.split('\n').find(line=>line.startsWith('function prcPptLoad('));
const canExport=source.split('\n').find(line=>line.startsWith('function prcCanReadRecapMaterials('));
assert(loader&&canExport,'diagnosis must execute real source functions');
const server=createServer(async(req,res)=>{try{const name=new URL(req.url,'http://fixture').pathname;if(name==='/fixture'){res.setHeader('Content-Type','text/html;charset=utf-8');res.end('<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}</style><div id="root"></div>');return;}const path=resolve(root,'.'+name);if(!path.startsWith(root+'/'))throw Error();res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png'})[extname(path)]||'application/octet-stream');res.end(await readFile(path));}catch{res.statusCode=404;res.end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port,reports=[];
try{
 for(const engine of (process.env.QA_ENGINES||'chromium,webkit').split(',')){
  let browser;
  try{browser=await(engine==='webkit'?webkit.launch({headless:true}):chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}));}
  catch(error){reports.push({engine,unavailable:error.message,limitation:'No physical iOS/Android device was tested'});continue;}
  try{
   const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}),page=await context.newPage(),blocked=[],errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.route('**/*',route=>{const req=route.request(),url=new URL(req.url());if(req.method()==='GET'&&url.origin===origin)return route.continue();blocked.push({method:req.method(),url:url.origin+url.pathname});return route.abort('blockedbyclient');});
   await page.goto(origin+'/fixture');
   await page.addStyleTag({url:origin+'/assets/presence-recap-lab.css'});
   await page.addScriptTag({url:origin+'/assets/presence-recap-lab-model.js'});
   await page.addScriptTag({url:origin+'/assets/presence-recap-lab.js'});
   await page.addScriptTag({content:canExport+'\n'+loader});
   const initial=await page.evaluate(()=>{
    window.prcTLRecapGrant=()=>true;window.__adminOff=true;window.__previewRole=null;
    const actor={uid:'umqn54ujf',name:'합성 퓨즈 팀장',role:'TL',status:'active'},M=PresenceRecapLabModel;
    window.__qaEnv={actor,month:'2026-11',today:'2026-11-30',model:M,selectedUid:actor.uid,permittedMembers:[actor],snapshot:M.buildView({month:'2026-11',weeks:{},bond:{},permissions:{canExportRecap:prcCanReadRecapMaterials(actor),exportLabel:'FUSE 우리 팀'}}),onDownloadRecap:async month=>{window.__qaSelectedMonth=month;return prcPptLoad();}};
    window.__qaView=PresenceRecapLab.mount(document.getElementById('root'),__qaEnv);
    return {canExport:prcCanReadRecapMaterials(actor),grant:true,adminOff:__adminOff};
   });
   assert.equal(initial.canExport,false,'fresh default OFF blocks an otherwise granted team leader');
   assert.equal(await page.locator('[data-lab-download-recap]').count(),0,'download is absent from DOM when guard fails');
   await page.evaluate(()=>{__adminOff=false;__qaView.update({...__qaEnv.snapshot,permissions:{...__qaEnv.snapshot.permissions,canExportRecap:prcCanReadRecapMaterials(__qaEnv.actor),exportLabel:'FUSE 우리 팀'}});});
   const button=page.locator('[data-lab-download-recap]');await button.waitFor();
   const geometry=await button.evaluate(element=>{const box=element.getBoundingClientRect();return {width:box.width,height:box.height,left:box.left,right:box.right,screen:innerWidth,display:getComputedStyle(element).display};});
   assert(geometry.width>=44&&geometry.height>=44&&geometry.left>=0&&geometry.right<=390,'visible mobile download control fits');
   await button.click();
   await page.waitForFunction(()=>document.querySelector('[data-lab-download-recap]')?.disabled===false);
   const first={text:await button.innerText(),message:await page.locator('[data-lab-message]').innerText(),requests:blocked.filter(item=>item.url.includes('cdn.jsdelivr.net/npm/pptxgenjs')).length};
   assert.equal(first.requests,1,'one blocked library attempt');
   await button.click();await page.waitForTimeout(500);
   const second={disabled:await button.isDisabled(),text:await button.innerText(),requests:blocked.filter(item=>item.url.includes('cdn.jsdelivr.net/npm/pptxgenjs')).length};
   assert.equal(second.disabled,true,'failed script retry remains pending');assert.equal(second.requests,1,'retry never requested a new library script');
   await page.screenshot({path:out+'/'+engine+'-failed-retry.png',fullPage:true});
   assert.deepEqual(errors,[]);
   reports.push({engine,initial,geometry,first,second,selectedMonth:await page.evaluate(()=>__qaSelectedMonth),blocked,errors,syntheticOnly:true,productionAuthUsed:false,productionWrites:0,limitations:['Simulated CDN failure, not evidence that a real user CDN failed','Desktop browser engine with mobile viewport; no physical iOS or Android device','This isolates loader and permission behavior, not PPT generation or OS Files delivery']});
   await context.close();
  }finally{await browser.close();}
 }
}finally{await new Promise(resolve=>server.close(resolve));await writeFile(out+'/proof.json',JSON.stringify({loaderSource:loader,permissionSource:canExport,reports},null,2));}
console.log('DIAGNOSTIC',out+'/proof.json');
