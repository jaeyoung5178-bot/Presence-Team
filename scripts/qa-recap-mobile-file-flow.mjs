import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
process.env.QA_LIBRARY_ONLY='1';process.env.PRESENCE_QA_OUT||='/tmp/weekly-catchup-access-20261130/mobile-files';
const qa=await import('./qa-weekly-catchup.mjs');
const require=createRequire(import.meta.url),{chromium,webkit}=require('/Users/jaeyoung5178/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const old=await readFile(new URL('./qa-recap-materials.mjs',import.meta.url),'utf8'),fixtureCode=old.slice(old.indexOf('function fixture(kind){'),old.indexOf('\ntry{for('));assert(fixtureCode.endsWith('}\n')||fixtureCode.endsWith('}'));
const out=qa.output;await mkdir(out,{recursive:true});const reports=[];
async function test(name,fn){try{await fn();reports.push({name,pass:true});console.log('PASS',name);}catch(error){reports.push({name,pass:false,error:error.stack});console.error('FAIL',name,error.message);}}
async function setup(page,kind){
 await page.goto(qa.asset('/'),{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof exportProfitRecapPpt==='function');
 await page.evaluate('('+fixtureCode+')('+JSON.stringify(kind)+')');
 await page.evaluate(kind=>{
  __adminOff=kind!=='owner';window.__qaShares=[];window.__qaShareAbort=true;window.__qaArtifact=null;
  // The unrelated callback initializer expects already provisioned profiles. Seed
  // those exact synthetic keys instead of allowing its production DB writes.
  state.callbackProfiles=Object.fromEntries(Object.values(state.users).map(user=>[user.uid,{uid:user.uid,accessKey:'synthetic-'+user.uid}]));window.__cbPw0001=1;
  Object.defineProperty(navigator,'canShare',{configurable:true,value:({files})=>Array.isArray(files)&&files.length===1});
  Object.defineProperty(navigator,'share',{configurable:true,value:payload=>{__qaShares.push({fileName:payload.files[0].name,size:payload.files[0].size,active:navigator.userActivation?.isActive});return __qaShareAbort?Promise.reject(Object.assign(Error('Synthetic cancellation'),{name:'AbortError'})):Promise.resolve();}});
  window.__qaExportOriginal=exportProfitRecapPpt;exportProfitRecapPpt=async(...args)=>{const result=await __qaExportOriginal(...args);if(args[2]?.prepareOnly)__qaArtifact=result;return result;};
  window.__qaWriteAttempts=[];DB.set=DB.update=DB.remove=DB.push=async(...args)=>{const error=Error('Synthetic fixture forbids every write: '+String(args[0]));__qaWriteAttempts.push({path:args[0],stack:error.stack});throw error;};
  disposePresenceRecapLab();curTab='recaplab';document.querySelectorAll('.mpanel').forEach(element=>element.classList.remove('active'));document.getElementById('m-recaplab').classList.add('active');
  for(let element=document.getElementById('m-recaplab');element;element=element.parentElement){element.hidden=false;element.classList.remove('hidden');element.style.setProperty('display','block','important');}
  renderPresenceRecapLab();
 },kind);
 await page.locator('[data-lab-download-recap]').waitFor({timeout:20000});
}
try{for(const engine of(process.env.QA_ENGINES||'chromium,webkit').split(',')){
 const browser=await(engine==='webkit'?webkit.launch({headless:true}):chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}));
 try{for(const kind of(process.env.QA_KINDS||'fuse,youngwave,owner').split(','))await test(engine+' actual PPT '+kind,async()=>{
  const {page,context,errors}=await qa.newPage(browser,390);
  try{
   await setup(page,kind);
   const downloads=[];page.on('download',download=>downloads.push(download));
   await page.locator('[data-lab-download-recap]').click();await page.locator('[data-lab-save-recap]').waitFor({timeout:30000});
   assert.equal(downloads.length,0,'prepare must not auto-download');
   const source=await page.evaluate(async()=>{const session=await prcCaptureMaterials('2026-11','2026-11','',()=>['2026-11']);const data=await session.readData();return {totals:data.totals,people:data.rows.map(row=>row.name),filename:__qaArtifact.fileName,bytes:__qaArtifact.blob.size};});
   assert.equal(source.totals.sales,kind==='owner'?144:kind==='fuse'?74:56,'independent monthly sales expectation');
   assert.equal(source.totals.fieldDays,kind==='owner'?24:kind==='fuse'?12:8,'independent monthly field-day expectation');
   assert(source.bytes>1000);assert.match(source.filename,/Presence_2026-11_2026-11_/);
   const card=page.locator('.prl-download-panel');assert.match(await card.innerText(),/2026년 11월/);assert.match(await card.innerText(),/생성 시각.*한국시간/);
   const timestamp=await card.locator('small').first().innerText();
   await page.locator('[data-lab-share-recap]').click();await page.waitForFunction(()=>document.querySelector('.prl-download-panel')?.textContent.includes('공유를 취소'));
   assert.equal(await page.evaluate(()=>__qaShares.length),1);assert.equal(await page.evaluate(()=>__qaShares[0].active),true,'native share is called on an active second user click');
   assert.equal(await page.locator('[data-lab-save-recap]').isEnabled(),true,'cancel leaves prepared file usable');
   const pending=page.waitForEvent('download');await page.locator('[data-lab-save-recap]').click();const download=await pending;
   // WebKit on macOS returns canonically equivalent decomposed Korean names.
   const suggestedFilename=download.suggestedFilename();assert.equal(suggestedFilename.normalize('NFC'),source.filename.normalize('NFC'));const saved=out+'/'+engine+'-'+kind+'.pptx';await download.saveAs(saved);
   const zipEntries=execFileSync('/usr/bin/unzip',['-Z1',saved],{encoding:'utf8'}).split('\n');assert(zipEntries.includes('[Content_Types].xml'));assert(zipEntries.includes('ppt/presentation.xml'));assert(zipEntries.some(name=>/^ppt\/charts\/chart\d+\.xml$/.test(name)));
   const xml=execFileSync('/usr/bin/unzip',['-p',saved,'ppt/slides/slide*.xml'],{encoding:'utf8',maxBuffer:8*1024*1024});assert(xml.includes('2026')&&xml.includes('11'));if(kind!=='owner')assert(!xml.includes(kind==='fuse'?'합성웨이브':'합성퓨즈'),'foreign-team names absent from actual file');
   await page.evaluate(()=>{state.sales.changed={uid:'synthetic-not-authorized',name:'합성 갱신',date:'2026-11-16',count:9,checked:true};});assert.equal(await card.locator('small').first().innerText(),timestamp,'ready snapshot timestamp does not pretend to live-update');
   for(const width of[390,1024,1440]){await page.setViewportSize({width,height:width===390?844:width===1024?768:900});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);assert(await page.locator('.prl-materials button').evaluateAll(rows=>rows.filter(row=>row.checkVisibility()).every(row=>{const r=row.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth+1;})));await page.locator('.prl-materials').screenshot({path:out+'/'+engine+'-'+kind+'-'+width+'-ready.png'});}
   await page.locator('[data-lab-month]').fill('2026-10');await page.locator('[data-lab-month]').dispatchEvent('change');await page.waitForTimeout(80);assert.equal(await page.locator('[data-lab-save-recap]').count(),0,'month change discards old ready file');
   reports.push({name:engine+' '+kind+' file proof',pass:true,file:saved,source,suggestedFilename,zipEntries:zipEntries.length,errors,writeAttempts:await page.evaluate(()=>__qaWriteAttempts),physicalOSShareTested:false});assert.deepEqual(errors,[]);
  }finally{await context.close();}
 });}finally{await browser.close();}
}}finally{await qa.closeFixtureServer();await writeFile(out+'/mobile-file-proof.json',JSON.stringify({syntheticOnly:true,productionAuthUsed:false,productionWrites:0,physicalDeviceTested:false,reports},null,2));}
console.log('FILE_REPORT',out+'/mobile-file-proof.json');if(reports.some(row=>!row.pass))process.exitCode=1;
