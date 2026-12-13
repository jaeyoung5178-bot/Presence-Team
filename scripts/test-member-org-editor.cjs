const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
function fn(name){
  let start=html.indexOf('function '+name+'('),depth=0,body=html.indexOf('{',start);assert(start>=0,name);
  if(html.slice(start-6,start)==='async ')start-=6;
  for(let i=body;i<html.length;i++){if(html[i]==='{')depth++;if(html[i]==='}'&&!--depth)return html.slice(start,i+1);}
  throw new Error('Unclosed '+name);
}
function setup(){
  const els={},messages=[],writes=[];let renderCount=0;
  function el(id){return els[id]||(els[id]={id,scrollTop:0,focus(){this.focused=true;},classList:{values:new Set(),add(v){this.values.add(v)},remove(v){this.values.delete(v)},contains(v){return this.values.has(v)}},get innerHTML(){return this.html||'';},set innerHTML(value){this.html=value;if(id==='mbBody'){delete els.mbOrgForm;delete els.mbOrgError;delete els.mbOrgUpline;if(value.includes('id="mbOrgForm"')){el('mbOrgForm');el('mbOrgError');el('mbOrgUpline');}}}});}
  ['memberModal','mbBody','mbFoot'].forEach(el);els.memberModal.classList.add('on');
  const c={console:{error(){}},me:{uid:'owner'},mbName:'팀원',mbOrgEdit:null,LIVE:false,
    state:{dossier:{팀원:{upline:'리더',teamName:'기존 팀',note:'보존'},하위:{upline:'팀원'},리더:{}}},
    DB:{async update(p,v){writes.push({path:p,value:{...v}});}},
    memberRosterNames:()=>['팀원','리더','다른 리더','하위'],orgCmp:(a,b)=>a.localeCompare(b,'ko'),
    isFounder:u=>u?.uid==='owner',nk:n=>String(n||'').trim(),esc:s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x])),
    dossierOf(n){return c.state.dossier[n]||(c.state.dossier[n]={})},roleOf:()=> 'TL',ROLE_LABEL:{TL:'팀리더(TL)'},
    document:{getElementById:id=>els[id]||null,querySelector:()=>({focus(){}})},
    prompt(){throw new Error('prompt() is not supported.');},toast:m=>messages.push(m),orgRefreshTree(){},
    renderMember(){renderCount++;if(c.mbOrgEdit)c.mbRenderOrgEditor(false);else {els.mbBody.innerHTML='PROFILE';els.mbFoot.classList.remove('mb-org-actions');}}
  };
  c.confirm=()=>true;c.crypto=require('node:crypto');c.isRosterExcludedAccount=()=>false;c.isDeparted=()=>false;
  c.state.users=Object.fromEntries(c.memberRosterNames().map(name=>[name,{name,status:'active'}]));
  c.DB.tx=async(p,f,opts)=>{
    assert.equal(opts.applyLocally,false);
    const next=f(c.state.dossier);if(!next)return {committed:false};
    writes.push({path:p,value:next});return {committed:true,snapshot:next};
  };
  vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/org-review.js'),'utf8'),c);
  vm.runInContext('let orgInFlight=false;'+fn('orgPeople')+';'+fn('orgCommit'),c);
  ['mbCanCoach','openMember','closeMember','mbOrgNames','mbEditOrg','mbOrgChange','mbRenderOrgEditor','mbCancelOrg','mbOrgError','mbSaveOrg'].forEach(n=>vm.runInContext(fn(n),c));
  return {c,els,messages,writes,renderCount:()=>renderCount};
}
async function main(){
  const render=fn('renderMember');assert(render.includes('mbRenderOrgEditor(false);return;'));
  assert(!fn('mbEditOrg').includes('prompt('));
  let t=setup(),before=JSON.stringify(t.c.state);
  t.c.mbEditOrg();assert(t.els.mbBody.innerHTML.includes('상위 리더 · 팀 편집'));assert.equal(t.c.mbOrgEdit.up,'리더');assert.equal(t.c.mbOrgEdit.team,'기존 팀');assert(t.els.mbFoot.innerHTML.includes('form="mbOrgForm"'));assert.equal(t.writes.length,0);
  t.c.mbOrgChange('team','작성중');const form=t.els.mbBody.innerHTML;t.c.renderMember();assert.equal(t.els.mbBody.innerHTML,form);assert.equal(t.c.mbOrgEdit.team,'작성중');t.c.mbCancelOrg();assert.equal(JSON.stringify(t.c.state),before);assert.equal(t.c.mbOrgEdit,null);
  console.log('PASS unsupported native prompts: open/current values, remote rerender keeps draft, cancel has no writes');
  for(const up of ['팀원','명단 없는 사람','하위']){t=setup();t.c.mbEditOrg();t.c.mbOrgChange('up',up);assert.equal(await t.c.mbSaveOrg(),false);assert(t.c.mbOrgEdit.error);assert.equal(t.writes.length,0);assert.equal(t.c.state.dossier.팀원.upline,'리더');}
  t=setup();t.c.state.dossier['다른 리더']={upline:'리더'};t.c.state.dossier.리더.upline='다른 리더';t.c.mbEditOrg();assert.equal(await t.c.mbSaveOrg(),false);assert.match(t.c.mbOrgEdit.error,/순환/);
  t=setup();t.c.mbEditOrg();t.c.me={uid:'member'};assert.equal(await t.c.mbSaveOrg(),false);assert.equal(t.writes.length,0);
  t=setup();t.c.mbEditOrg();t.c.state.dossier.팀원.teamName='다른 관리자의 변경';assert.equal(await t.c.mbSaveOrg(),false);assert.match(t.c.mbOrgEdit.error,/변경/);
  console.log('PASS owner recheck, unknown/self/descendant/existing-cycle rejection and concurrent-change protection');
  t=setup();t.c.LIVE=true;t.c.mbEditOrg();t.c.mbOrgChange('up','다른 리더');t.c.mbOrgChange('team',' 새 팀 ');assert.equal(await t.c.mbSaveOrg(),true);assert.equal(t.writes.length,1);assert.equal(t.writes[0].path,'dossier');assert.equal(t.writes[0].value.팀원.upline,'다른 리더');assert.equal(t.writes[0].value.팀원.teamName,'새 팀');assert.equal(Object.keys(t.writes[0].value.팀원.orgHistory).length,1);assert.equal(t.c.state.dossier.팀원.note,'보존');assert.equal(t.c.mbOrgEdit,null);assert.equal(t.messages.filter(x=>x==='팀 구조를 저장했어요').length,1);
  t=setup();t.c.LIVE=true;t.c.mbEditOrg();t.c.mbOrgChange('up','');t.c.mbOrgChange('team','');await t.c.mbSaveOrg();assert.equal(t.writes[0].value.팀원.upline,'');assert.equal(t.writes[0].value.팀원.teamName,'');
  t=setup();t.c.LIVE=true;t.c.DB.tx=async()=>{throw new Error('offline')};before=JSON.stringify(t.c.state);t.c.mbEditOrg();t.c.mbOrgChange('team','새 팀');assert.equal(await t.c.mbSaveOrg(),false);assert.equal(JSON.stringify(t.c.state),before);assert.match(t.c.mbOrgEdit.error,/저장하지 못/);assert(!t.c.mbOrgEdit.busy);assert(!t.messages.includes('팀 구조를 저장했어요'));
  t=setup();t.c.LIVE=true;t.c.confirm=()=>false;t.c.mbEditOrg();t.c.mbOrgChange('up','다른 리더');assert.equal(await t.c.mbSaveOrg(),false);assert.equal(t.writes.length,0);assert.equal(t.c.mbOrgEdit.busy,false);
  t=setup();t.c.LIVE=true;t.c.state.users.second={name:'다른 리더',status:'active'};t.c.mbEditOrg();t.c.mbOrgChange('up','다른 리더');assert.equal(await t.c.mbSaveOrg(),false);assert.equal(t.writes.length,0);assert.match(t.c.mbOrgEdit.error,/동명이인/);
  console.log('PASS one atomic patch, blank clears, unrelated dossier preservation and failure without false success');
  t=setup();t.c.LIVE=true;let resolve;t.c.DB.tx=(p,f)=>{const v=f(t.c.state.dossier);t.writes.push({path:p,value:v});return new Promise(r=>{resolve=()=>r({committed:true,snapshot:v})})};t.c.mbEditOrg();t.c.mbOrgChange('team','저장할 팀');const pending=t.c.mbSaveOrg();assert.equal(t.c.state.dossier.팀원.teamName,'기존 팀');assert.equal(await t.c.mbSaveOrg(),false);assert.equal(t.writes.length,1);t.c.closeMember();t.c.openMember('다른 리더');assert.equal(t.c.mbOrgEdit,null);resolve();await pending;assert.equal(t.c.mbName,'다른 리더');assert.equal(t.els.mbBody.innerHTML,'PROFILE');assert.equal(t.c.state.dossier.팀원.teamName,'저장할 팀');assert.equal(t.c.state.dossier['다른 리더'],undefined);
  console.log('PASS duplicate-submit suppression, write acknowledgement and closed/switched-profile stale form protection');
}
main().catch(e=>{console.error(e);process.exitCode=1});
