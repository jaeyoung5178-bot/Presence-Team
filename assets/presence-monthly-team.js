/* Monthly management deck. Receive only authorized rows and explicitly selected report fields. */
(function(root){
'use strict';
const list=x=>Object.values(x||{}), sum=(rows,key)=>rows.reduce((s,r)=>s+(r[key]||0),0);
const num=x=>Number.isInteger(x)&&x>=0?x:null;


// The closed 2026 reports contain the reviewed month-end attribution.
// From January 2027 the interview log is the source, even when a draft exists.
const logStart='2027-01';
const calendarEnd=month=>new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).toISOString().slice(0,10);
const inPeriod=(p,day)=>p.intervals.some(i=>(i.activeFrom||i.from||'')<=day&&day<=(i.activeTo||i.to||'9999'));
function interviewSummary(session,data,days,asOf){
 const month=session.from,teamKey=session.owner?'presence':session.teamKey;
 if(session.to!==month||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!/^\d{4}-\d\d-\d\d$/.test(asOf)||
    (!session.owner&&!['fuse','youngwave'].includes(teamKey)))throw Error('팀과 리캡 월을 확인해 주세요.');
 const people=new Map(session.people.filter(p=>data.pays.some(pay=>pay.startsWith(month+'-')&&p.teamPays[pay]&&(session.owner||p.teamPays[pay]===teamKey))).map(p=>[p.uid,p]));
 const rows=new Map(),totals={};
 for(const record of list(days)){
   if(!record||record.month!==month||(!session.owner&&record.team!==teamKey))continue;
   const p=people.get(record.uid),{day,booked,show}=record;
   if(!p||typeof day!=='string'||!day.startsWith(month+'-')||day>asOf||!inPeriod(p,day))continue;
   const stamp=Date.parse(day+'T00:00:00Z');
   if(!Number.isFinite(stamp)||new Date(stamp).toISOString().slice(0,10)!==day||
      !Number.isSafeInteger(booked)||!Number.isSafeInteger(show)||show<0||show>booked)throw Error('인터뷰로그의 일자와 부킹·쇼업 건수를 확인해 주세요.');
   if(!booked)continue;
   if(!rows.has(p.uid))rows.set(p.uid,{uid:p.uid,name:p.name,booked:0,show:0});
   const daily=totals[day]??={booked:0,show:0},person=rows.get(p.uid);
   daily.booked+=booked;daily.show+=show;person.booked+=booked;person.show+=show;
 }
 return {month,teamKey,days:totals,rows:[...rows.values()]};
}
async function loadRecruiting(session,data,asOf,readArchive,readDays){
 const month=session.from,archived=month<logStart;
 const report=archived?await readArchive(month):null;
 session.sync();
 const saved=report?.month===month&&list(report.recruiting?.rows).some(row=>{
   const p=session.people.find(p=>p.uid===(row?.uid||row?.id));
   return p&&(!row.name||p.name===row.name)&&data.pays.every(pay=>p.teamPays[pay]&&(session.owner||p.teamPays[pay]===session.teamKey))&&
     (num(row.booked)>0||num(row.showup??row.show)>0);
 });
 if(saved)return {report,summary:null};
 const days=await readDays();
 session.sync();
 return {report:report?{...report,recruiting:null}:null,summary:interviewSummary(session,data,days,asOf)};
}

function project(session,data,report,summary,asOf){
 const month=session.from,people=new Map(),names=new Map();
 if(month!==session.to||!data.pays.length||data.pays.some(p=>p.slice(0,7)!==month))throw Error('리캡 월을 확인해 주세요.');
 const valid=(p,pay)=>p?.teamPays[pay]&&(session.owner||p.teamPays[pay]===session.teamKey);
 for(const p of session.people){
   if(!data.pays.some(pay=>valid(p,pay)))continue;
   people.set(p.uid,p);names.set(p.name,names.has(p.name)?null:p.uid);
 }
 const rows=data.rows.map(r=>{
   const p=people.get(r.uid);
   if(!p||data.pays.some((pay,i)=>!valid(p,pay)&&(r.records[i]||r.weekly[i]||r.weeklyFieldDays[i])))throw Error('팀 배정 기간을 다시 확인해 주세요.');
   const saved=r.records.filter(Boolean),perf=saved.filter(v=>v.payType!=='hourly');
   return {name:p.name,role:p.role,uid:p.uid,days:r.fieldDays,sales:r.sales,weekly:r.weekly.map((n,i)=>r.weeklyFieldDays[i]?n:null),
     income:saved.some(v=>v.netPayment!=null||v.hourlyPay!=null)?r.income:null,hourly:saved.length&&!perf.length,
     reject:perf.length?r.rejects:null,resub:perf.length?r.resubmits:null,loss:perf.length?r.rejects-r.resubmits:null};
 }).sort((a,b)=>b.sales-a.sales);
 const d=report?.month===month?report:null,training=d?.sourceNotes?.trainingStarters;
 const hasPR=training?.month===month&&Array.isArray(training.rows)&&training.rows.some(r=>r?.kind==='PR'&&r.name&&r.date?.startsWith(month+'-'));
 for(const row of rows){
   const parent=list(d?.members).find(x=>x.uid===row.uid)?.parent;
   const up=people.get(row.uid).upline;
   row.upper=people.get(parent)?.name||(names.get(up)?up:'');
 }
 const byId=new Map(),starters=[],seen=new Set();
 function recruiter(uid){
   if(!byId.has(uid))byId.set(uid,{name:people.get(uid).name,booked:null,show:null,pr:hasPR?0:null,field:hasPR?0:null,stay:hasPR?0:null});
   return byId.get(uid);
 }
 const whole=p=>data.pays.every(pay=>valid(p,pay));
 const scoped=summary?.month===month&&summary.teamKey===(session.owner?'presence':session.teamKey);
 for(const r of list(scoped?summary.rows:d?.recruiting?.rows)){
   const id=r?.uid||r?.id,p=people.get(id);
   if(!p||(!scoped&&!whole(p))||r.name&&p.name!==r.name)continue;
   const booked=num(r.booked),show=num(r.showup??r.show);
   if(booked!=null||show!=null)Object.assign(recruiter(id),{booked,show});
 }
 if(hasPR)for(const x of training.rows){
   const id=names.get(x.leader),p=people.get(id);
   if(!p||!whole(p)||x.kind!=='PR'||!x.name||seen.has(x.name)||!x.date?.startsWith(month+'-')||!inPeriod(p,x.date))continue;
   seen.add(x.name);
   const r=recruiter(id),field=x.firstField?.startsWith(month+'-')&&x.firstField>=x.date?x.firstField.slice(5):'';
   r.pr++;if(field)r.field++;if(x.retained===true)r.stay++;
   starters.push([x.name,p.name,x.date.slice(5),field||'—',x.retained===true?'재직':'—']);
 }
 const recruits=[...byId.values()].sort((a,b)=>b.pr-a.pr||b.show-a.show);
 if(!rows.length&&!recruits.some(r=>r.booked||r.show||r.pr))throw Error('이 달에는 확인된 팀 실적이 없습니다. 다른 월을 선택해 주세요.');
 // The payroll cutoff can precede month-end. Do not infer the roster from paid activity.
 const monthEnd=calendarEnd(month);
 const through=asOf&&asOf<monthEnd?asOf:monthEnd;
 const byIdForSales=new Map(rows.map(row=>[row.uid,row]));
 const tree=[];
 for(const p of people.values()){
   if(through<month+'-01'||!valid(p,data.pays.at(-1))||!p.intervals?.length||!inPeriod(p,through))continue;
   if((p.status&&p.status!=='active')||!p.name||names.get(p.name)!==p.uid)continue;
   const performance=byIdForSales.get(p.uid);
   const upper=performance?.upper||(names.get(p.upline)?p.upline:'');
   tree.push({name:p.name,role:p.role,upper,sales:performance?.sales??null});
 }
 return {month,through,tree,leader:people.get(session.actorUid)?.name||session.label,team:session.label.replace(" 우리 팀",""),period:data.period,rows,recruits,starters,pays:data.pays};
}

const M={num:x=>Number.isFinite(x)?x:null,ratio:(n,d)=>n!=null&&d?n*100/d:null,leaderLabel:d=>d.leader,
 financialMemberMetric:(d,m)=>m,financialTotals:d=>d.t,financialScopeNote:()=>'',trainingRanking:(r,v)=>v.board,trainingUpline:g=>g.upper};
function performanceRows(d,rows){return [...(rows||d.rows)]}
const W=13.333333,H=7.5,FONT='Malgun Gothic';
const C={ink:'142139',blue:'245AFF',pale:'EAF0FF',muted:'64748B',line:'DCE3ED',paper:'FFFFFF',soft:'F5F7FB',red:'C93232',green:'237E63'};
const CHAPTERS=[['PERFORMANCE','팀 세일즈 분석'],['RECRUITING','팀 리쿠르팅 분석'],['QUALITY CONTROL','첫 필드와 유지'],['TEAM TREE','현재 팀 트리'],['OVERVIEW','전체 성과 요약']];
const n=M.num,fmt=v=>n(v)==null?'—':n(v).toLocaleString('ko-KR',{maximumFractionDigits:1});
const avg=v=>n(v)==null?'—':n(v).toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2});
const money=v=>n(v)==null?'—':Math.round(n(v)).toLocaleString('ko-KR')+'원';
const pct=v=>n(v)==null?'—':n(v).toFixed(1)+'%';
const md=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||''))?String(value).slice(5).replace('-','.'):'—';
const total=values=>values.reduce((a,b)=>a+(n(b)??0),0);
const text=v=>String(v??'');
const monthTitle=month=>`${month.slice(0,4)}년 ${Number(month.slice(5))}월`;
const rawText=v=>text(v).replace(/\r\n/g,'\n');
function layoutText(d,v,path,fallback){const key=String(v.key||'').replace(/[.#$\/\[\]]/g,'_'),value=d.layout?.[key]?.[path];return typeof value?.t==='string'?value.t:fallback;}
function box(slide,value,x,y,w,h,size=16,options={}) {
  slide.addText(rawText(value),{x,y,w,h,fontFace:FONT,fontSize:size,color:C.ink,margin:0,breakLine:false,vertAnchor:'top',
    valign:'mid',fit:'shrink',paraSpaceAfterPt:0,...options});
}
function rect(slide,x,y,w,h,fill=C.soft,line=fill,options={}) {
  slide.addShape('rect',{x,y,w,h,fill:{color:fill},line:{color:line,width:0.6},...options});
}
function line(slide,x,y,w,h,color=C.line,width=1,options={}) {
  slide.addShape('line',{x,y,w,h,line:{color,width},...options});
}
function bar(slide,value,max,x,y,w,h,color=C.blue) {
  rect(slide,x,y,w,h,C.pale);if(n(value)!=null&&value>0)rect(slide,x,y,w*Math.max(0,Math.min(1,value/Math.max(1,max))),h,color);
}
function empty(slide,message='아직 기록하지 않았습니다.') {
  box(slide,message,.7,2.8,11.9,1.1,24,{align:'center',color:C.muted});
}
function table(slide,headers,rows,x,y,widths,{fontSize=14,rowH=.44,footer=null,annual=false}={}) {
  const make=(cells,header=false,last=false)=>cells.map(value=>({text:typeof value==='object'?text(value.text):text(value),options:{bold:header||last,
    color:annual?(last?'EAC891':'F6F5F0'):header?C.paper:C.ink,fill:annual?(header?'243951':last?'1C324B':'13253B'):header?C.ink:last?C.pale:C.paper,align:'center',...(typeof value==='object'?value.options:{})}}));
  const data=[make(headers,true),...rows.map(row=>make(row))];if(footer)data.push(make(footer,false,true));
  slide.addTable(data,{x,y,w:total(widths),colW:widths,rowH,fontFace:FONT,fontSize,color:C.ink,
    margin:[.055,.07,.045,.07],border:{type:'solid',color:annual?'40516A':C.line,pt:.6},autoPage:false,verbose:false,
    valign:'middle',paraSpaceAfterPt:0});
}
function kpis(slide,values,y=1.5) {
  const gap=.18,w=(11.93-gap*(values.length-1))/values.length;
  values.forEach(([label,value,note],i)=>{const x=.7+i*(w+gap);rect(slide,x,y,w,1.02,i===0?C.ink:C.soft);
    box(slide,label,x+.16,y+.1,w-.3,.2,11,{color:i===0?'CAD5E8':C.muted});
    box(slide,value,x+.16,y+.34,w-.3,.36,26,{bold:true,color:i===0?C.paper:C.ink});
    if(note)box(slide,note,x+.16,y+.78,w-.3,.14,9,{color:i===0?'CAD5E8':C.muted});});
}
function header(slide,view,draft,index,count,logoData,active) {
  slide.background={color:C.paper};
  if(logoData)slide.addImage({data:logoData,x:11.58,y:.25,w:1.04,h:1.04*198/310,altText:'Presence'});
  if(view.id!=='cover'){
    const title=view.kind==='note'?view.noteTitle:view.title;
    box(slide,view.january?'06  JANUARY':view.id==='annual'?'09  MASTER PLAN':view.annualFlow&&view.c===8?'08  OVERVIEW':view.c>=0?`${String(active.indexOf(view.c)+1).padStart(2,'0')}  ${CHAPTERS[view.c]?.[0]||''}`:'CONTENTS',.7,.32,8,.25,10,{bold:true,color:C.blue});
    box(slide,view.id==='promotion'&&view.kind==='tree'?layoutText(draft,view,'1-0-1',title||''):title||'',.7,.7,10.6,.45,29,{bold:true});
    if(view.parts>1&&!['wins','challenges'].includes(view.id))box(slide,`${(view.part||0)+1} / ${view.parts}`,11.3,1.03,1.3,.2,12,{align:'right',color:C.muted});
    line(slide,.7,1.29,11.93,0,C.line);
  }
  if(!view.storyReview&&['wins','challenges'].includes(view.id))return;
  line(slide,.7,7.01,11.93,0,C.line);
  box(slide,view.id==='annual'?`${draft.teamName||'Presence'} · ${Number(draft.month.slice(0,4))+1} Master Plan`:view.id==='cover'?`Presence · ${M.leaderLabel(draft)}`:[draft.teamName||'Presence',monthTitle(draft.month),draft.leader].filter(Boolean).join(' · '),.7,7.12,10,.15,8.5,{color:C.muted});
  box(slide,`${String(index+1).padStart(2,'0')} / ${count}`,11.4,7.1,1.2,.19,9,{align:'right',color:C.muted});
}
function cover(slide,d,active) {
  const weeks=d.weeks||[],first=weeks[0]||{},last=weeks.at(-1)||{};
  const range=(a,b)=>a&&b?`${a.replaceAll('-','.')}–${(a.slice(0,4)===b.slice(0,4)?b.slice(5):b).replaceAll('-','.')}`:'미확인';
  box(slide,'PRESENCE · TEAM RECAP',.85,.75,7,.3,13,{bold:true,color:C.blue});
  box(slide,d.month.slice(0,4),.85,1.64,7,.4,24,{color:C.muted});
  box(slide,`${Number(d.month.slice(5))}월 리캡`,.85,2.2,8,1.05,62,{bold:true});
  const dates=[];
  if(active.includes(0))dates.push(['세일즈 · 인컴',range(first.start,last.end)]);
  if(active.includes(1))dates.push(['리쿠르팅',range(d.month+'-01',d.through)]);
  if(active.includes(3))dates.push(['조직도',d.through.replaceAll('-','.')+' 기준']);
  dates.forEach(([label,value],index)=>{
    const y=3.52+.41*index;
    box(slide,label,.88,y,1.8,.33,15,{bold:true,color:C.muted});
    box(slide,value,2.83,y,5.35,.33,16);
  });
  box(slide,`${d.teamName||'Presence'}
${d.leader||'팀 리캡'}`,.88,4.9,5,.8,17,{bold:true});

  rect(slide,9.6,1.2,2.9,5.5,C.blue);box(slide,d.month.slice(5),9.8,2.35,2.5,1.5,93,{bold:true,align:'center',color:C.paper});
  box(slide,'MONTHLY\nRECAP',9.95,4.25,2.25,.8,19,{bold:true,color:C.paper,align:'center'});
}
function contents(slide,active) {
  const sections=active.map(i=>CHAPTERS[i]);
  sections.forEach(([en,ko],i)=>{const col=i%3,row=Math.floor(i/3),x=.7+col*4.03,y=1.65+row*1.55;
    box(slide,String(i+1).padStart(2,'0'),x,y,.54,.38,24,{bold:true,color:C.blue});
    box(slide,ko,x+.68,y,3.1,.53,19,{bold:true});box(slide,en,x+.68,y+.63,3.1,.23,10,{color:C.muted});line(slide,x,y+1.13,3.76,0);});
}
function clockMark(slide,clockData,x,y){
  if(clockData)slide.addImage({data:clockData,x,y,w:.18,h:.18,altText:'시급제'});
  else box(slide,'시급',x-.06,y,.32,.18,9,{color:'315E99',align:'center',bold:true});
}
function sales(slide,d,v,clockData,annual=false) {
  const all=performanceRows(d).sort((a,b)=>(M.financialMemberMetric(d,b).sales??0)-(M.financialMemberMetric(d,a).sales??0)),rows=v.items?performanceRows(d,v.items):all,t=M.financialTotals(d);
  box(slide,`${d.sourceNotes?.financialScope?.label?d.sourceNotes.financialScope.label+' · ':''}필드 ${md(d.weeks?.[0]?.start)}–${md(d.weeks?.at(-1)?.end)}`,.7,1.325,11.9,.18,10.5,{color:C.muted});
  if(!rows.length)return empty(slide,'이달의 워크북 기록이 없습니다.');
  // Keep all values in the native table. Office can grow a row after font substitution.
  const widths=[1.65,1.12,1.84,1.92,2.55,1.12,1.73],rh=Math.min(.47,4.78/(rows.length+2));
  const metrics=rows.map(m=>M.financialMemberMetric(d,m));
  const peak=k=>Math.max(.01,...all.map(m=>M.financialMemberMetric(d,m)[k]||0));
  const high=peak('sales'),pace=peak('avg');
  const heat=(value,max,display)=>({text:display,options:{bold:true,
    fill:value==null?C.paper:value/max>=.85?'BCD2FF':value/max>=.5?'DAE7FF':'F1F6FF',color:'153B86'}});
  const data=rows.map((m,i)=>{
    const a=metrics[i];
    return [m.name+' '+m.role,fmt(a.days),heat(a.sales,high,fmt(a.sales)),heat(a.avg,pace,avg(a.avg)),
      (a.hourly?'◷ 시급  ':'')+money(a.income),a.hourly?'해당 없음':fmt(a.reject),a.hourly?'해당 없음':pct(a.rate)];
  });
  table(slide,['팀원','필드일','세일즈 (건)','일평균 (건)','실인컴',annual?'손실':'리젝',annual?'리젝 손실률':'리젝률'],data,.7,1.58,widths,{fontSize:Math.min(12,rh*33),rowH:rh,footer:['팀 합계',fmt(t.days),fmt(t.sales),avg(t.avg),money(t.income),fmt(t.reject),pct(t.rate)]});
  if(t.reject!=null&&t.rejectSales>0)box(slide,'리젝 손실률     리젝에서 리섭을 뺀 '+fmt(t.reject)+'건 ÷ '+(t.hourlyCount?'성과제 ':'')+'세일즈 '+fmt(t.rejectSales)+'건',.7,6.49,11.9,.38,10,{color:C.muted});
}
function weekly(slide,d,v,pptx) {
  const totals=M.financialTotals(d),weeks=d.weeks,values=totals.weekly;
  if(!weeks.length)return empty(slide,'주차 기록이 없습니다.');
  if(M.financialScopeNote(d)){box(slide,'주차별 팀 세일즈',.7,1.34,11.93,.16,10.5,{color:C.muted});box(slide,M.financialScopeNote(d),.7,6.49,11.93,.38,10.5,{color:C.muted});}
  // A native chart includes an editable embedded workbook, not an image of bars.
  const recorded=weeks.map((_,i)=>i).filter(i=>values[i]!=null);
  if(recorded.length)slide.addChart(pptx.ChartType.bar,[{name:'팀 세일즈',labels:recorded.map(i=>`W${i+1}`),values:recorded.map(i=>values[i])}],
    {x:.75,y:1.54,w:5.45,h:4.85,barDir:'col',catAxisLabelFontFace:FONT,catAxisLabelFontSize:12,valAxisLabelFontSize:10,
      showLegend:false,showTitle:false,showValue:true,dataLabelPosition:'outEnd',dataLabelFormatCode:'0',dataLabelBkgrdColor:C.paper,
      chartColors:[C.blue],showBorder:false,valGridLine:{color:C.line,width:.4},catAxisLineShow:false,
      valAxisLineShow:false,catAxisLabelColor:C.ink,valAxisLabelColor:C.muted,showCatName:false});
  const rows=performanceRows(d,v.items),widths=[1.1,...weeks.map(()=>.76),.86];
  table(slide,['팀원',...weeks.map((_,i)=>`W${i+1}`),'합계'],rows.map(m=>[m.name,...weeks.map((_,i)=>fmt(m.scores?.[i])),fmt(M.financialMemberMetric(d,m).sales)]),7.25,1.58,widths,{fontSize:12,rowH:rows.length>10?.36:.43,footer:['팀 합계',...values.map(fmt),fmt(totals.sales)]});
}
function income(slide,d,v,clockData,annual=false) {
  const t=M.financialTotals(d),all=performanceRows(d).sort((a,b)=>(M.financialMemberMetric(d,b).income??-1)-(M.financialMemberMetric(d,a).income??-1)),rows=v.items?performanceRows(d,v.items):all;
  const shown=t.income;
  rect(slide,.7,1.5,11.93,1.0,C.ink);box(slide,t.incomeComplete?'TEAM INCOME':'확인된 인컴',.94,1.63,3,.2,11,{color:'BBCBE3'});
  box(slide,money(shown),.94,1.97,4.9,.33,29,{bold:true,color:C.paper});
  const count=n=>n==null?'—':fmt(n)+'건';
  [['입력 리젝',count(t.rawReject)],['리섭',count(t.resub)],[annual?'손실 건수':'순리젝',count(t.reject)],[annual?'리젝 손실률':'리젝률',pct(t.rate)]].forEach(([label,value],i)=>{const x=6.12+i*1.57;box(slide,label,x,1.65,1.43,.18,10,{color:'BBCBE3',align:'center'});box(slide,value,x,1.98,1.43,.28,19,{bold:true,color:C.paper,align:'center'});});
  const max=Math.max(1,...all.map(m=>M.financialMemberMetric(d,m).income||0));
  rows.forEach((m,i)=>{const a=M.financialMemberMetric(d,m),y=2.77+i*(rows.length>10?.367:.4);box(slide,String((v.part||0)*10+i+1).padStart(2,'0'),.75,y,.48,.25,13,{color:C.blue,bold:true});
    box(slide,m.name,1.36,y,1.25,.25,15,{bold:true,color:!annual&&a.alert?C.red:C.ink});box(slide,m.role,2.63,y,.65,.25,11,{color:C.muted});
    if(a.hourly)box(slide,'◷',10.17,y,.32,.27,14,{color:C.blue});
    bar(slide,a.income,max,3.42,y+.05,6.62,.14,i? '7C9CF6':C.blue);box(slide,money(a.income),10.27,y,2.28,.27,15,{align:'right',bold:true});});
}
function starterRegister(slide,r,v,rank,pptx){
  const {total:count,leaders,dates,retained,fields}=v.training, cohort=fields.length?{count:fields.length}:null;
  if(rank){
    const board=M.trainingRanking(r,v.training),linked=v.training.hasUplines;
    const rows=v.items||board.rows;
    const winners=v.part?[]:board.awards;
    winners.forEach((winner,i)=>{
      const width=winners.length===2?5.85:11.93,x=.7+i*6.08;
      rect(slide,x,1.52,width,.87,winner.metric==='starter'?C.blue:C.ink);
      box(slide,winner.badge,x+.18,1.78,1.65,.3,14,{color:C.paper,bold:true});
      box(slide,winner.names.join(' · '),x+1.88,1.67,width-3.18,.51,winner.names.length>1?14:20,{color:C.paper,bold:true});
      box(slide,fmt(winner.value)+'명',x+width-1.28,1.65,1.07,.52,22,{align:'right',color:C.paper,bold:true});
    });
    if(count==null){
      const cells=rows.map(a=>[a.name,fmt(a.booking),{text:fmt(a.showup),options:{bold:true,color:C.blue}},pct(M.ratio(a.showup,a.booking))]);
      table(slide,['담당 리더','부킹','쇼업','쇼업률'],cells,.7,winners.length?2.68:1.55,[3.93,2.6,2.6,2.8],{
        rowH:Math.min(.52,4.05/(cells.length+2)),fontSize:14,
        footer:['팀 합계',fmt(r.booking),fmt(r.showup),pct(M.ratio(r.showup,r.booking))]});
      return;
    }
    const columns=[linked?2.12:3.93,...(linked?[1.81]:[]),1.6,1.5,1.55,cohort?1.7:3.35,...(cohort?[1.65]:[])];
    const body=rows.map(row=>[row.starter==null?row.name:(row.tied?'공동 ':'')+row.rank+'위   '+row.name,...(linked?[row.upper]:[]),
      {text:fmt(row.starter),options:{bold:true,color:C.blue}},fmt(row.booking),fmt(row.showup),pct(M.ratio(row.showup,row.booking)),...(cohort?[fmt(row.fieldCount)]:[])]);
    table(slide,[count==null?'담당 리더':'스타터 순위',...(linked?['상위 리더']:[]),'스타터','부킹','쇼업','쇼업률',...(cohort?['첫 필드']:[])],
      body,.7,winners.length?2.68:1.55,columns,{rowH:Math.min(.48,4.05/(body.length+2)),fontSize:13,
        footer:['팀 합계',...(linked?['']:[]),fmt(count),fmt(r.booking),fmt(r.showup),pct(M.ratio(r.showup,r.booking)),...(cohort?[fmt(cohort.count)]:[])]});
    return;
  }
  kpis(slide,[['신입 스타터',fmt(count)+'명','1일차 교육'],...(cohort?[['첫 필드',fmt(cohort.count)+'명']]:[]),...(retained.length?[['현재 잔류',retained.length+'명']]:[]),['부킹',fmt(r.booking)+'건'],['쇼업',fmt(r.showup)+'건'],['쇼업률',pct(M.ratio(r.showup,r.booking))]]);
  box(slide,'담당 리더 '+leaders.length+'명',.7,2.82,6,.3,16,{bold:true});
  const names=g=>dates.flatMap(d=>(g.byDay[d.date]||[]).map(person=>person+' '+md(d.date).replace('.','/')+(retained.includes(person)?' (잔류)':''))).join('    ');
  const linked=v.training.hasUplines;
  table(slide,['담당 리더',...(linked?['상위 리더']:[]),'인원','신입 이름 · 1일차 교육일'],leaders.map(g=>[g.leader,...(linked?[M.trainingUpline(g)]:[]),g.count+'명',{text:names(g),options:{align:'left',fontSize:11.5}}]),.7,3.27,linked?[1.04,1.1,.68,5.62]:[1.21,.81,6.42],{rowH:Math.min(.68,3.42/(leaders.length+1)),fontSize:12});
  box(slide,'교육일별 스타터',9.54,2.82,3.1,.3,16,{bold:true});
  if(slide.addChart && pptx?.ChartType?.bar){
    slide.addChart(pptx.ChartType.bar,[{name:'스타터',labels:dates.map(day=>day.label),values:dates.map(day=>day.count)}],
      {x:9.35,y:3.25,w:3.35,h:3.42,barDir:'bar',catAxisOrientation:'maxMin',catAxisLabelFontFace:FONT,catAxisLabelFontSize:11,
       valAxisLabelPos:'none',valAxisMinVal:0,valAxisMaxVal:Math.max(...dates.map(day=>day.count))+1,valGridLine:{style:'none'},
       valAxisLineShow:false,catAxisLineShow:false,showLegend:false,showTitle:false,showValue:true,dataLabelPosition:'outEnd',
       chartColors:[C.blue],dataLabelFormatCode:'0"명"',dataLabelColor:C.blue,catAxisLabelColor:C.ink,dataLabelFormatBold:true});
  }
}
function render(pptx,m,logo){
 const {month,team,period,rows,recruits,starters,pays}=m;
 const amount=(rs,k)=>rs.some(r=>r[k]!=null)?sum(rs,k):null;
 const weeklySales=pays.map((_,i)=>rows.some(r=>r.weekly[i]!=null)?rows.reduce((n,r)=>n+(r.weekly[i]||0),0):null);
 const t={days:sum(rows,'days'),sales:sum(rows,'sales'),weekly:weeklySales,income:amount(rows,'income'),incomeComplete:rows.every(r=>r.income!=null),
 rawReject:amount(rows,'reject'),resub:amount(rows,'resub'),reject:amount(rows,'loss'),hourlyCount:rows.filter(r=>r.hourly).length,rejectSales:sum(rows.filter(r=>r.loss!=null),'sales')};
 t.avg=t.days?t.sales/t.days:null;t.rate=M.ratio(t.reject,t.rejectSales);
 const d={teamName:team,leader:m.leader,month,through:m.through||calendarEnd(month),t,weeks:pays.map(pay=>({start:period.from,end:period.to,pay})),
 rows:rows.map(r=>({...r,reject:r.loss,avg:r.days?r.sales/r.days:null,rate:M.ratio(r.loss,r.sales),scores:r.weekly}))};
 const r={booking:amount(recruits,'booked'),showup:amount(recruits,'show')};
 const chunks=(items,size,draw)=>{for(let i=0;i<items.length;i+=size)draw(items.slice(i,i+size),i/size)};
 const pages=[],add=(c,title,draw,id='content')=>pages.push({c,title,draw,id});
 add(-1,'',(s,active)=>cover(s,d,active),'cover');
 const chapterSet=new Set();
 add(-1,'목차',(s,a)=>contents(s,a));
 if(rows.length){
   chunks(d.rows,11,(items,part)=>add(0,'팀원별 성과 한눈에',s=>sales(s,d,{items,part},null,true)));
   chunks(d.rows,11,items=>add(0,'주차별 실적',s=>weekly(s,d,{items},pptx)));
   chunks(d.rows.filter(x=>x.income!=null).sort((a,b)=>b.income-a.income),10,(items,part)=>add(0,'인컴 순위',s=>income(s,d,{items,part},null,true)));
 }
 const leaders=recruits.filter(a=>a.pr).map(a=>({leader:a.name,count:a.pr,byDay:{}}));
 const dates={},fields=[],retained=[];
 for(const [name,leader,day,field,stay] of starters){
    const date=month.slice(0,4)+'-'+day,g=leaders.find(a=>a.leader===leader);
    (g.byDay[date]??=[]).push(name);
    dates[date]=(dates[date]||0)+1;
    if(field!=='—')fields.push([name,leader,day,field,stay]);
    if(stay==='재직')retained.push(name);
 }
 const training={leaders,fields,retained,total:amount(recruits,'pr'),dates:Object.keys(dates).sort().map(date=>({date,label:md(date),count:dates[date]}))};
 if(starters.length){
  add(1,Number(month.slice(5))+'월 신입 스타터',s=>starterRegister(s,r,{training},false,pptx));
 }
 if(recruits.length){
  const ranked=recruits.map(a=>({name:a.name,starter:a.pr,booking:a.booked,showup:a.show,fieldCount:a.field,rank:1+recruits.filter(b=>b.pr>a.pr).length,tied:recruits.filter(b=>b.pr===a.pr).length>1}));
  const awards=['starter','showup'].map(metric=>{
   const value=Math.max(...ranked.map(a=>a[metric]||0));
   return {metric,badge:metric==='starter'?'스타터 1위':'쇼업 1위',value,names:ranked.filter(a=>a[metric]===value).map(a=>a.name)};
  }).filter(a=>a.value>0);
  training.board={rows:ranked,awards};
  chunks(ranked,8,(items,part)=>add(1,'리쿠르팅 랭킹',s=>starterRegister(s,r,{training,items,part},true,pptx)));
 }
 chunks(starters,8,items=>add(2,'첫 교육에서 첫 필드까지',s=>{
   kpis(s,[['스타터',starters.length+'명'],['첫 필드',fields.length+'명'],['첫 필드 전환',pct(M.ratio(fields.length,starters.length))],['현재 잔류',retained.length+'명']]);
   table(s,['신입','담당 리더','첫 교육','첫 필드','재직 확인'],items,.7,2.95,[2.4,2.5,2.33,2.3,2.4],{rowH:Math.min(.6,3.72/(items.length+1)),fontSize:14});
 }));
 const tree=m.tree||rows;
 const root=tree.find(a=>a.name===m.leader);
 if(root&&tree.length>1){
   const kids=p=>tree.filter(a=>a!==p&&a!==root&&a.upper===p.name);
   const branches=kids(root);
   if(branches.length&&branches.length<=7&&branches.every(p=>kids(p).length<=3))add(3,md(d.through)+' 기준 팀 트리',s=>{
     const node=(a,x,y,w,color)=>{
       rect(s,x,y,w,.78,color);box(s,a.name+'  '+a.role,x+.03,y+(a.sales==null ? .25 : .1),w-.06,.27,14,{align:'center',bold:true,color:C.paper});
       if(a.sales!=null)box(s,'세일즈 '+a.sales+'건',x+.03,y+.44,w-.06,.2,11,{align:'center',color:C.paper});
     };
     const step=11.92/branches.length,center=i=>.7+(i+.5)*step;
     line(s,6.66,2.35,0,.42);line(s,center(0),2.77,center(branches.length-1)-center(0),0);
     node(root,5.16,1.57,3,C.ink);
     branches.forEach((a,i)=>{
       const mid=center(i),w=Math.min(2.33,step-.12);
       line(s,mid,2.77,0,.38);node(a,mid-w/2,3.15,w,C.blue);
       const children=kids(a);
       if(children.length===1){
         line(s,mid,3.93,0,.18);
         node(children[0],mid-w/2,4.11,w,'366497');
       }else if(children.length>1){
         // Use a common stem so siblings never appear to report to each other.
         const stem=mid-w/2+.05;
         line(s,stem,3.93,0,.57+.96*(children.length-1),'91A6BE',1.2);
         children.forEach((child,j)=>{
           line(s,stem,4.5+j*.96,.15,0,'91A6BE',1.2);
           node(child,stem+.15,4.11+j*.96,w-.2,'366497');
         });
       }
     });
     // Confirmed starters may not have a payroll assignment yet. Keep mentorship separate from reporting lines.
     const pending=starters.filter(([name,leader,,field,stay])=>stay==='재직'&&field!=='—'&&month.slice(0,4)+'-'+field<=d.through&&
       !tree.some(p=>p.name===name)&&tree.some(p=>p.name===leader));
     if(pending.length&&pending.length<=4&&branches.every(p=>kids(p).length<=2)){
       line(s,.7,6.23,11.93,0);
       box(s,'재직 중인 신입',.7,6.38,1.95,.32,13,{bold:true,color:C.blue});
       box(s,pending.map(([name,leader])=>name+' (담당 '+leader+')').join('    ·    '),2.72,6.38,9.9,.32,13);
     }
   });
 }
 add(4,'전체 성과 요약',s=>{
   const unit=(v,u)=>v==null?'—':fmt(v)+u;
   const salesCard=['세일즈',unit(t.sales,'건'),'필드 '+t.days+'일  ·  하루 평균 '+avg(t.avg)+'건'];
   const interviews=['면접 쇼업',unit(r.showup,'건'),'부킹 '+unit(r.booking,'건')+'  ·  쇼업률 '+pct(M.ratio(r.showup,r.booking))];
   const trainingCard=['신입 스타터',unit(training.total,'명'),'첫 필드 '+unit(amount(recruits,'field'),'명')+'  ·  잔류 '+unit(amount(recruits,'stay'),'명')];
   const top=training.total!=null?[...(rows.length?[salesCard]:[]),interviews,trainingCard]:
     r.booking!=null?[...(rows.length?[salesCard]:[]),['면접 부킹',unit(r.booking,'건'),''],['면접 쇼업',unit(r.showup,'건'),'쇼업률 '+pct(M.ratio(r.showup,r.booking))]]:
     [['세일즈',unit(t.sales,'건'),''],['필드',unit(t.days,'일'),''],['하루 평균',avg(t.avg)+(t.avg==null?'':'건'),'']];
   top.forEach(([key,value,note],i)=>{
    const x=.7+4.07*i;box(s,key,x,1.72,3.78,.34,17,{bold:true});box(s,value,x,2.14,3.78,.72,38,{bold:true,color:i===2?C.blue:C.ink});box(s,note,x,3.04,3.8,.32,13,{color:C.muted});
   });
   if(!rows.length)return;
   [['실적 인원',rows.length+'명',t.hourlyCount?'시급제 '+t.hourlyCount+'명 포함':''],['인컴',money(t.income),'급여일 기준'],['순손실',unit(t.reject,'건'),'리젝 '+unit(t.rawReject,'건')+'  ·  리섭 '+unit(t.resub,'건')],['리젝 손실률',pct(t.rate),t.reject!=null?'성과제 세일즈 '+t.rejectSales+'건 기준':'']].forEach(([k,v,note],i)=>{
     const y=3.78+i*.69;line(s,.7,y,11.93,0);box(s,k,.7,y+.16,2.6,.35,16,{bold:true});box(s,v,3.55,y+.16,3.55,.35,17,{bold:true});box(s,note,7.3,y+.16,5,.35,14,{color:C.muted});
   });
 });
 pages.forEach(p=>{if(p.c>=0)chapterSet.add(p.c)});
 const active=[...chapterSet];
 pages.forEach((p,i)=>{const slide=pptx.addSlide();header(slide,p,d,i,pages.length,logo,active);p.draw(slide,active)});
}
root.PresenceMonthlyTeam={project,render,loadRecruiting,interviewSummary};
})(window);
