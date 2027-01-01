/* Team distribution. Only the numeric projection below can reach slides, charts or embedded workbooks. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PresenceRecapTeamShare=api;
})(typeof globalThis==='undefined'?this:globalThis,function(){
  'use strict';
  const teamNames={fuse:'FUSE',youngwave:'YOUNG WAVE',presence:'PRESENCE'};
  const num=value=>{
    if(!Number.isSafeInteger(value)||value<0)throw Error('집계한 수치를 확인해 주세요.');
    return value;
  };
  const sum=values=>values.reduce((a,n)=>a+num(n),0);
  const day=value=>Number(value.slice(5,7))+'/'+Number(value.slice(8,10));
  const avg=(n,d)=>d?(n/d).toFixed(2)+'건':'—';
  const pct=(n,d)=>d?(n/d*100).toFixed(1)+'%':'—';
  const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value);
  function project(data,session,week,asOf,interviews){
    const month=session.from,key=session.owner?'presence':session.teamKey;
    if(!validDate(asOf)||!Object.hasOwn(teamNames,key)||(!session.owner&&key==='presence')||
      session.to!==month||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!data.rows.length||
      !data.pays.length||data.pays.length>5||data.pays.some(p=>!validDate(p)||p.slice(0,7)!==month))throw Error('팀과 월을 다시 확인해 주세요.');
    const people=new Map(session.people.map(p=>[p.uid,p]));
    const rows=data.rows.map(r=>{
      const p=people.get(r.uid);
      if(!p)throw Error('승인된 팀 명단이 변경됐어요.');
      const weeks=data.pays.map((pay,i)=>{
        const team=p.teamPays[pay],allowed=!!team&&(session.owner||team===key);
        if(!allowed&&(r.weekly[i]||r.weeklyFieldDays[i]||r.records[i]))throw Error('주간 팀 배정이 달라졌어요.');
        return {sales:num(r.weekly[i]),days:num(r.weeklyFieldDays[i]),saved:!!r.records[i],assigned:allowed};
      });
      if(sum(weeks.map(w=>w.sales))!==r.sales||sum(weeks.map(w=>w.days))!==r.fieldDays)throw Error('주차별 합계를 확인해 주세요.');
      return {sales:num(r.sales),days:num(r.fieldDays),weeks,
        rejects:num(r.rejects),resubmits:num(r.resubmits),performance:num(r.performanceWeeks)};
    });
    const weeks=data.pays.map((pay,i)=>{
      const w=week(pay);
      if(!validDate(w.sd)||!validDate(w.ed))throw Error('주차를 확인해 주세요.');
      return {label:i+1+'주차',dates:day(w.sd)+'–'+day(w.ed),start:w.sd,end:w.ed,
        sales:sum(rows.map(r=>r.weeks[i].sales)),days:sum(rows.map(r=>r.weeks[i].days)),
        saved:rows.filter(r=>r.weeks[i].saved).length,assigned:rows.filter(r=>r.weeks[i].assigned).length};
    });
    const totals=Object.fromEntries(['sales','days','saved','assigned'].map(k=>[k,sum(weeks.map(w=>w[k]))]));
    for(const k of ['rejects','resubmits','performance'])totals[k]=sum(rows.map(r=>r[k]));
    const recruiting=[];
    const scoped=interviews?.month===month&&interviews.teamKey===key;
    if(scoped&&interviews.monthly&&!interviews.partial){
      const {booked,show}=interviews.monthly;
      if(num(booked)>0&&num(show)<=booked)recruiting.push({label:Number(month.slice(-2))+'월',booked,show});
    }else if((session.owner||scoped)&&interviews&&!interviews.partial){
      const groups=new Map();
      for(const [date,record] of Object.entries(interviews.days||{}).sort()){
        if(!validDate(date)||date.slice(0,7)!==month||date>asOf)continue;
        const target=new Date(date+'T00:00:00Z'),dow=(target.getUTCDay()+6)%7;
        const start=Math.max(1,target.getUTCDate()-dow),end=Math.min(target.getUTCDate()+6-dow,
          new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)).getUTCDate(),
          asOf.slice(0,7)===month?Number(asOf.slice(8)):31);
        if(!groups.has(start))groups.set(start,{label:start===end?start+'일':start+'–'+end+'일',booked:0,show:0});
        const g=groups.get(start);g.booked+=num(record.booked);g.show+=num(record.show);
      }
      if([...groups.values()].some(g=>g.booked||g.show))recruiting.push(...groups.values());
    }
    // Do not pass individual submission status, rejected counts or IDs to the renderer.
    const members=rows.filter(r=>r.days||r.sales).sort((a,b)=>b.sales-a.sales||a.days-b.days)
      .map((r,i)=>({label:'팀원 '+(i+1),sales:r.sales,days:r.days,weeks:r.weeks.map(({days,sales})=>({days,sales}))}));
    return {team:teamNames[key],month,asOf,weeks,totals,recruiting,rows:members};
  }
  function render(pptx,model,brand){
    const {month,team,weeks,rows,totals:t,asOf,recruiting}=model;
    const navy='112444',ink='122649',paper='FFFFFF',sub='405876',blue='2454EE',teal='008574',pale='D6E3FA',mint='44E5CD';
    const font='Pretendard',label=month.slice(0,4)+'년 '+Number(month.slice(5))+'월';
    const period=day(weeks[0].start)+' – '+day(weeks[weeks.length-1].end),monthClosed=weeks[weeks.length-1].end<=asOf;
    const text=(s,v,x,y,w,h,sz,color=ink,bold=false,align='left')=>s.addText(String(v),{
      x,y,w,h,fontFace:font,fontSize:sz,color,bold,margin:0,fit:'shrink',valign:'mid',align,paraSpaceAfter:0,paraSpaceBefore:0});
    const count=n=>n.toLocaleString('ko-KR')+'건';
    const line=(s,v)=>text(s,v,.56,6.26,12.2,.43,16,ink,true);
    let number=1;
    function sheet(title,subhead,note){
      const s=pptx.addSlide();s.background={color:paper};
      s.addShape(pptx.ShapeType.rect,{x:0,y:0,w:13.33333,h:1.62,fill:{color:navy},line:{transparency:100}});
      text(s,title,.54,.26,12.22,.61,29,paper,true);
      text(s,subhead,.56,.98,12.18,.38,15,pale);
      if(brand)s.addImage({data:brand,x:.58,y:7.035,w:.45,h:.25});
      text(s,note,1.17,6.98,10.9,.34,10.5,sub);
      text(s,++number,12.1,6.98,.64,.34,11,sub,false,'right');
      return s;
    }
    function table(s,data,x,y,colW,rowH=0.53,size=14,footer=true){
      const grid=data.map((row,i)=>row.map((v,j)=>{
        const first=!i,last=footer&&i===data.length-1;
        return {text:String(v),options:{align:j?'right':'left',bold:first||last||j===0,
          color:first?paper:last&&j?blue:ink,fill:first?navy:last?'E8EFFF':i%2?paper:'F4F7FC'}};
      }));
      s.addTable(grid,{x,y,w:colW.reduce((a,b)=>a+b,0),colW,rowH,autoPage:false,fontFace:font,fontSize:size,
        valign:'middle',margin:[.035,.12,.035,.12],border:{type:'none'},paraSpaceAfter:0,paraSpaceBefore:0});
    }
    function chart(s,series,x,y,w,h){
      const max=Math.max(...series.flatMap(v=>v.values),1),step=Math.max(1,Math.ceil(max/5));
      s.addChart(pptx.ChartType.bar,series,{x,y,w,h,barDir:'col',barGrouping:'clustered',gapSizePct:70,
        chartColors:series.length===1?[blue]:[blue,'16A596'],showLegend:false,showTitle:false,showValue:true,dataLabelPosition:'outEnd',
        dataLabelColor:ink,dataLabelFormatCode:'0',dataLabelFormatBold:true,dataLabelFormatFontFace:font,
        dataLabelFormatFontSize:14,dataLabelFontFace:font,dataLabelFontSize:14,
        valAxisMinVal:0,valAxisMaxVal:max+step,valAxisMajorUnit:step,valAxisLabelPos:'none',valAxisLabelFormatCode:'0',
        catAxisLabelFontFace:font,catAxisLabelFontSize:12,catAxisLabelColor:sub,catAxisLineColor:'D1DCEE',
        valAxisLineShow:false,catAxisMajorTickMark:'none',valAxisMajorTickMark:'none',valGridLine:{color:'E2E9F3',size:.6}});
    }
    const cover=pptx.addSlide();cover.background={color:navy};
    text(cover,'PRESENCE     /     '+label,.67,.68,11.9,.45,18,mint,true);
    text(cover,team+' 팀 리캡',.63,1.71,12,.98,48,paper,true);
    text(cover,'필드 기간  '+period+'     ·     '+asOf.replaceAll('-','.')+' 기준'+(monthClosed?'':'     ·     집계 중'),.7,3.09,12,.46,18,pale);
    if(recruiting.length){
      const end=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).toISOString().slice(0,10);
      text(cover,'리쿠르팅  '+day(month+'-01')+' – '+day(asOf<end?asOf:end),.7,3.64,12,.46,18,pale);
    }
    [['세일즈',count(t.sales)],['합산 필드일',t.days+'일'],['하루 평균',avg(t.sales,t.days)]].forEach(([key,value],i)=>{
      const x=.72+i*4.15;text(cover,key,x,4.93,3.8,.37,16,pale,true);
      text(cover,value,x,5.45,3.85,.84,40,i===2?mint:paper,true);
    });
    const s=sheet(label+' 주차별 세일즈',team+'    /    필드 기간  '+period+'    ·    '+(monthClosed?'정산 주차 기준':'현재까지 입력된 기록 기준'),
      '하루 평균은 세일즈를 팀원의 필드일 합계로 나눈 값입니다. 필드에 나간 날은 세일즈가 0건이어도 포함해요.');
    text(s,'주차별 세일즈(건)',.56,1.94,5.45,.42,18,ink,true);
    text(s,'필드일과 하루 평균',6.55,1.94,6.2,.42,18,ink,true);
    chart(s,[{name:'세일즈',labels:weeks.map(w=>w.label),values:weeks.map(w=>w.sales)}],.46,2.54,5.78,3.39);
    table(s,[['필드 기간','필드일','세일즈','하루 평균'],...weeks.map(w=>[w.dates,w.days+'일',count(w.sales),avg(w.sales,w.days)]),
      ['합계',t.days+'일',count(t.sales),avg(t.sales,t.days)]],6.55,2.52,[1.94,1.3,1.37,1.60],weeks.length===5?.49:.56,13.7);
    const worked=weeks.filter(w=>w.days),best=worked.filter(w=>w.sales===Math.max(...worked.map(x=>x.sales)));
    line(s,best.length===1&&best[0].sales?best[0].label+'에 세일즈가 '+count(best[0].sales)+'으로 가장 많았어요. 이때 잘된 점을 함께 짚어 봐요.':
      '필드에 나간 날과 하루 평균을 함께 보면서 주차별 차이를 확인해 봐요.');
    const members=rows;
    const pages=Math.ceil(members.length/8),pageSize=Math.ceil(members.length/Math.max(pages,1));
    for(let start=0;start<members.length;start+=pageSize){
      const part=members.slice(start,start+pageSize);
      const m=sheet('팀원별 세일즈와 하루 평균'+(pages>1?'    '+(start/pageSize+1)+' / '+pages:''),
        '필드 기록이 있는 '+members.length+'명    ·    세일즈가 많은 순'+(pages>1?'    ·    합계는 팀 전체 기준':''),
        '팀원 번호는 이 자료에서만 쓰는 구분입니다. 필드 기록이 없는 주차는 —로 표시해요.');
      const cells=r=>[r.label,...r.weeks.map(w=>w.days||w.sales?count(w.sales):'—'),r.days+'일',count(r.sales),avg(r.sales,r.days)];
      table(m,[['팀원',...weeks.map(w=>w.label),'필드일','세일즈','하루 평균'],...part.map(cells),
        cells({label:'팀 전체',weeks,days:t.days,sales:t.sales})],.56,2.02,[1.65,...weeks.map(()=>5.88/weeks.length),1.41,1.54,1.72],Math.min(.72,4.63/(part.length+2)),14.3);
      if(part.length<=3){
        text(m,'세일즈 합계',.62,5.86,2.06,.45,16,sub,true);
        text(m,count(t.sales),2.68,5.76,2.6,.66,29,blue,true);
        text(m,'팀 하루 평균',6.75,5.86,2.16,.45,16,sub,true);
        text(m,avg(t.sales,t.days),8.98,5.76,3.62,.66,29,teal,true);
      }
    }
    const net=Math.max(0,t.rejects-t.resubmits),has=t.performance>0,complete=t.saved===t.assigned&&monthClosed;
    const r=sheet('리젝과 재접수',label+'    ·    '+(complete?'저장된 주간 리캡 기준':'입력된 기록만 집계한 잠정 수치'),
      '순리젝은 리젝에서 리섭을 뺀 값입니다. 주간 입력 수는 팀 배정 주차를 기준으로 세며, 입사 전 주차가 포함될 수 있어요.');
    text(r,'주간 리캡 입력 현황',.56,1.96,6.3,.4,18,ink,true);
    text(r,'입력된 리젝 집계',7.45,1.96,5.2,.4,18,ink,true);
    table(r,[['정산 주차','필드 기간','입력 수','배정 수'],...weeks.map(w=>[w.label,w.dates,w.saved+'건',w.assigned+'건']),
      ['합계',period,t.saved+'건',t.assigned+'건']],.56,2.54,[1.45,2.06,1.45,1.45],weeks.length===5?.49:.56,13.7);
    text(r,has?'순리젝 '+count(net):'집계 대기',7.45,2.64,5.26,.74,32,blue,true);
    text(r,has?'리젝 '+count(t.rejects)+' 중 리섭 '+count(t.resubmits):'아직 성과 리캡이 없어요.',7.47,3.48,5.32,.45,15,sub);
    text(r,has&&t.sales?pct(net,t.sales):'—',7.45,4.32,5.26,.76,33,teal,true);
    text(r,has&&t.sales?'전체 세일즈 '+count(t.sales)+' 기준 순리젝률':'순리젝률을 계산할 수 없어요.',7.47,5.2,5.3,.43,15,sub);
    line(r,!complete?'아직 비어 있는 주차를 확인하고, 리젝 건수와 재접수 내역을 함께 대조해 봐요.':'리젝 사유와 재접수 결과를 함께 확인해 봐요.');
    if(recruiting.length){
      const booked=sum(recruiting.map(g=>g.booked)),show=sum(recruiting.map(g=>g.show));
      const archived=recruiting.length===1&&recruiting[0].label.endsWith('월');
      const a=sheet('면접 부킹과 실제 참석',label+'    ·    부킹 '+count(booked)+'    ·    쇼업 '+count(show)+'    ·    쇼업률 '+pct(show,booked),
        archived?label+' 리쿠르팅 월간 집계':'면접일 기준으로 워크북에 집계된 건수입니다. 면접 기록이 있는 기간만 표시했어요.');
      text(a,'부킹',.58,1.94,1.4,.42,17,blue,true);text(a,'쇼업',2.05,1.94,1.4,.42,17,teal,true);
      text(a,archived?'월간 집계':'면접일별 집계',6.88,1.94,5.89,.42,18,ink,true);
      const labels=recruiting.map(g=>g.label);
      chart(a,[{name:'부킹',labels,values:recruiting.map(g=>g.booked)},{name:'쇼업',labels,values:recruiting.map(g=>g.show)}],.44,2.51,6.1,3.5);
      table(a,[[archived?'기간':'면접일','부킹','쇼업','쇼업률'],...recruiting.map(g=>[g.label,count(g.booked),count(g.show),pct(g.show,g.booked)]),
        ...(archived?[]:[['누계',count(booked),count(show),pct(show,booked)]])],6.88,2.53,[1.62,1.31,1.31,1.63],Math.min(.58,3.44/(recruiting.length+2)),13.8);
      line(a,'면접에 참석한 분들에게 언제, 어떻게 안내했는지 함께 비교해 봐요.');
    }
  }
  return Object.freeze({project,render});
});
