/* Read-only IC coaching answers. Keep names and answers out of storage and URLs. */
(function(root){
  'use strict';
  const fields=new Set(['firstField','vision','likeAct','dislikeAct','strength','weak','gain']);
  const norm=value=>String(value??'').replace(/\s/g,'');
  const titles={firstField:'첫 필드',vision:'목표와 비전',likeAct:'좋아하는 활동',dislikeAct:'좋아하지 않는 활동',strength:'강점',weak:'보완하고 싶은 점',gain:'함께 일하며 얻고 싶은 것'};
  const date=stamp=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric'}).format(stamp);
  function select(members,users,owner,exclude=()=>false){
    const rows=[];
    if(members?.[owner]?.status!=='active'||members[owner].role!=='TL')return rows;
    for(const [uid,person] of Object.entries(members)){
      if(uid===owner||person?.status!=='active'||!person.name)continue;
      const u=users[uid];
      if(!u||u.status!=='active'||(u.uid&&u.uid!==uid)||norm(u.name)!==norm(person.name)||u.serviceAccount||u.excludeFromRoster||u.test||u.isTest||u.isTestBot||exclude(u))continue;
      const ic=u.surveys?.IC;
      if(!ic?.answers||ic._seed||ic.placeholder||!Number.isSafeInteger(ic.t)||ic.t<=0||ic.t>8640000000000000)continue;
      const answers=[];
      for(const id of fields){
        const answer=ic.answers[id];
        const value=Array.isArray(answer)?answer.filter(a=>typeof a==='string'&&a.trim()).join(' · '):typeof answer==='string'?answer.trim():'';
        if(value)answers.push({id,label:titles[id],value});
      }
      // A first-field-only stub is created separately from a submitted IC survey.
      if(answers.some(x=>x.id!=='firstField'))rows.push({uid,name:u.name,submittedAt:ic.t,answers});
    }
    return rows.sort((a,b)=>b.submittedAt-a.submittedAt||a.name.localeCompare(b.name,'ko'));
  }
  if(typeof module==='object'&&module.exports){module.exports={select};return;}
  let view=null;
  function config(){
    const actor=typeof me==='undefined'?null:me;
    if(!actor||actor.status!=='active'||actor.role!=='TL'||!LIVE||root.__previewRole||root.__adminOff||isWorkspaceAdmin(actor)||memberRosterIsTest(actor)||isDeparted(actor.name))return null;
    const cfg=tlHomeConfig(actor),grant=cfg&&root.PresenceTLWorkspaceAccess?.get(actor,cfg);
    return cfg?.kind==='team'&&grant?.teamKey===cfg.teamKey&&grant.capabilities?.surveys===true?cfg:null;
  }
  const allowed=()=>!!config();
  function fresh(v){
    return v===view&&v.dialog.open&&v.tab===curTab&&config()?.teamKey===v.team&&me?.uid===v.uid&&v.epoch===root.__recapStudioReadGeneration;
  }
  function clear(){
    const v=view;if(!v)return;
    view=null;
    for(const off of v.off)if(typeof off==='function')off();
    v.body.replaceChildren();v.members=null;v.content='';
    v.dialog.close();v.dialog.remove();
    if(v.trigger?.isConnected)v.trigger.focus({preventScroll:true});
  }
  function el(tag,cls,text){
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text!=null)node.textContent=text;
    return node;
  }
  function button(text,cls,fn){
    const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;
  }
  function message(v,label,retry=false){
    const note=el('div','ic-message');
    const p=el('p','',label);p.setAttribute('role','status');note.append(p);
    if(retry)note.append(button('다시 불러오기','ic-retry',()=>{clear();open();}));
    v.body.replaceChildren(note);v.content='';
  }
  function refresh(force=false){
    const v=view;if(!v)return;
    if(!fresh(v)){clear();return;}
    if(!v.ready||v.failed)return;
    const users=state.users||{},profile=users[v.uid];
    if(!profile||profile.status!=='active'||profile.role!=='TL'||v.members?.[v.uid]?.status!=='active'||v.members[v.uid].role!=='TL'){
      message(v,'팀 배정과 열람 권한을 확인해 주세요.',true);return;
    }
    if(!root.__presenceWorkspaceBaseReady?.dossier){
      message(v,'팀 배정을 확인하고 있어요…',true);return;
    }
    // Intersect the approved team with the current reporting chain. A transfer
    // or departure takes effect even before the next membership publication.
    let team;
    try{
      const own=Object.fromEntries(Object.keys(v.members).filter(id=>users[id]&&v.members[id]?.status==='active'&&
        norm(users[id].name)===norm(v.members[id].name)&&!isDeparted(users[id].name)).map(id=>[id,users[id]]));
      team=root.PresenceTLWorkspaceAccess.buildMemberProjection({users:own,dossier:state.dossier,memberInfo:state.memberInfo,removedMembers:state.removedMembers},v.team);
    }catch{message(v,'현재 팀 배정을 확인할 수 없어요.',true);return;}
    const records=select(team,users,v.uid,u=>memberRosterIsTest(u)||isDeparted(u.name));
    const content=JSON.stringify(records);
    if(!force&&content===v.content)return;
    v.content=content;
    if(!records.length){v.selected=null;message(v,'아직 우리 팀에 제출된 신입 설문이 없어요.');return;}
    const selected=records.find(r=>r.uid===v.selected);
    if(!selected)v.selected=null;
    const narrow=matchMedia('(max-width: 680px)').matches;
    const active=selected||(!narrow?records[0]:null);
    if(active)v.selected=active.uid;
    const list=el('nav','ic-list');list.setAttribute('aria-label','제출한 팀원');
    list.append(el('p','ic-list-label','최근 제출순 · '+records.length+'명'));
    const keepFocus=v.body.contains(document.activeElement);
    const pos=v.body.scrollTop;
    for(const r of records){
      const item=button(null,'ic-person',()=>{if(!fresh(v))return clear();v.selected=r.uid;refresh(true);v.body.scrollTop=0;v.body.querySelector('h3')?.focus({preventScroll:true});});
      item.append(el('strong','',r.name),el('time','',date(r.submittedAt)));
      if(active?.uid===r.uid)item.setAttribute('aria-current','true');
      list.append(item);
    }
    const layout=el('div','ic-layout');
    if(!narrow||!active)layout.append(list);
    if(active){
      const article=el('article','ic-detail');
      if(narrow)article.append(button('‹  팀원 목록','ic-back',()=>{v.selected=null;refresh(true);v.body.scrollTop=0;v.body.querySelector('.ic-person')?.focus({preventScroll:true});}));
      const title=el('h3','',active.name);title.tabIndex=-1;
      article.append(title,el('p','ic-time',date(active.submittedAt)+' 제출'));
      const dl=el('dl');
      for(const {label,value} of active.answers)dl.append(el('dt','',label),el('dd','',value));
      article.append(dl);layout.append(article);
    }
    v.body.replaceChildren(layout);
    v.body.scrollTop=pos;
    if(keepFocus)(v.body.querySelector('[aria-current]')||v.body.querySelector('button'))?.focus({preventScroll:true});
  }
  async function open(){
    clear();const cfg=config();
    if(!cfg)return;
    const dialog=el('dialog','ic-reader');dialog.id='icSurveyReader';dialog.setAttribute('aria-labelledby','icSurveyTitle');
    const top=el('header','ic-head'),copy=el('div'),title=el('h2','','신입 설문자료 열람');
    title.id='icSurveyTitle';copy.append(el('p','',cfg.teamName+'  ·  IC 설문'),title);
    const close=button('×','ic-close',clear);close.setAttribute('aria-label','닫기');
    const body=el('div','ic-body');
    top.append(copy,close);dialog.append(top,body);
    const v=view={uid:me.uid,team:cfg.teamKey,epoch:root.__recapStudioReadGeneration,tab:curTab,dialog,body,off:[],trigger:document.activeElement};
    const stop=()=>{if(view===v)clear();};
    const fail=()=>{if(v===view){v.failed=true;v.members=null;message(v,'설문을 불러오지 못했어요. 연결과 권한을 확인해 주세요.',true);}};
    dialog.addEventListener('close',stop);
    dialog.addEventListener('cancel',stop);
    dialog.addEventListener('click',e=>{if(e.target===dialog)stop();});
    document.body.append(dialog);dialog.showModal();
    message(v,'우리 팀 설문을 불러오고 있어요…');
    const timer=setTimeout(()=>{if(!v.ready)fail();},12000);
    v.off.push(()=>clearTimeout(timer));
    try{
      await root.PresenceTLWorkspaceAccess.authorize({teamKey:v.team,capability:'surveys'});
      if(!fresh(v))return stop();
      if(v.failed)return;
      const subscribe=(path,onData)=>{
        if(!fresh(v))return;
        const off=DB.on(path,value=>{
          if(!fresh(v))return stop();
          if(!v.failed)onData(value);
        },fail);
        if(v===view)v.off.push(off);else off?.();
      };
      subscribe('tlWorkspaceGrants/'+v.uid,g=>{
        clearTimeout(v.expiry);
        if(!g||g.active!==true||g.revokedAt||g.teamKey!==v.team||g.capabilities?.surveys!==true)return stop();
        if(g.expiresAt!=null){
          if(!Number.isSafeInteger(g.expiresAt)||g.expiresAt<=Date.now())return stop();
          const expire=()=>{if(view!==v)return;const left=g.expiresAt-Date.now();if(left<=0)stop();else v.expiry=setTimeout(expire,Math.min(left,2147483647));};
          expire();
        }
        v.granted=true;
        if(v.members){v.ready=true;refresh();}
      });
      v.off.push(()=>clearTimeout(v.expiry));
      subscribe('tlWorkspaceMembers/'+v.team,members=>{
        v.members=members||{};v.ready=!!v.granted;refresh();
      });
      const mq=matchMedia('(max-width: 680px)'),resize=()=>refresh(true);
      mq.addEventListener('change',resize);v.off.push(()=>mq.removeEventListener('change',resize));
    }catch{fail();}
  }
  root.addEventListener('pagehide',clear);
  root.addEventListener('offline',clear);
  root.PresenceICInbox=Object.freeze({allowed,open,clear,refresh});
})(globalThis);
