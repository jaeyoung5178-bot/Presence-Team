'use strict';
const assert=require('node:assert/strict');
const share=require('../assets/presence-recap-team-share.js');
const date=(day,offset)=>new Date(Date.parse(day+'T00:00:00Z')+offset*86400000).toISOString().slice(0,10);
const week=pay=>({sd:date(pay,-11),ed:date(pay,-5)});
function fixture(key='youngwave',count=12,month='2026-12'){
  const owner=key==='presence',pays=[];
  for(let day=month+'-01';day.slice(0,7)===month;day=date(day,1)){
    if(new Date(day+'T00:00:00Z').getUTCDay()===5)pays.push(day);
  }
  const add=values=>values.reduce((a,n)=>a+n,0);
  const people=Array.from({length:count},(_,i)=>({uid:'private-id-'+i,name:'비공개'+i,teamPays:Object.fromEntries(pays.map(d=>[d,key]))}));
  const rows=people.map((p,i)=>{
    const weekly=pays.map((_,j)=>(i*5+3*j+4)%9),weeklyFieldDays=pays.map((_,j)=>2+(i+j)%5);
    const records=pays.map((d,j)=>(i===2||i===1&&j===0)?null:{uid:p.uid,name:p.name,payDate:d,netPayment:789123,bondBalance:978901});
    return {...p,weekly,weeklyFieldDays,records,sales:add(weekly),fieldDays:add(weeklyFieldDays),income:789123,bond:978901,
      rejects:i===2?0:3,resubmits:i===2?0:1,performanceWeeks:records.filter(Boolean).length};
  });
  const interviews={days:Object.fromEntries(['01','04','06','09','12','14','17','21','25','28'].map((day,i)=>[month+'-'+day,{booked:i*2+4,show:i+3,name:'비공개 면접자'}]))};
  return [{rows,pays},{owner,teamKey:owner?'':key,people,from:month,to:month},week,month+'-30',interviews];
}
function checks(){
  for(const key of ['fuse','youngwave','presence']){
    for(const month of ['2026-10','2026-12']){
      const f=fixture(key,12,month),m=share.project(...f),all=JSON.stringify(m);
      assert.equal(m.weeks.length,month==='2026-12'?4:5);assert.equal(m.rows.length,12);
      assert.equal(m.totals.sales,f[0].rows.reduce((n,r)=>n+r.sales,0));
      assert.equal(m.totals.days,f[0].rows.reduce((n,r)=>n+r.fieldDays,0));
      assert.equal(m.totals.saved,11*m.weeks.length-1);
      assert(!/비공개|private-id|789123|978901|bond|income|memberId|uid|netPayment|마스터|미작성/.test(all));
      assert(!/assigned|saved|rejects|resubmits/.test(JSON.stringify(m.rows)));
      assert.equal(m.recruiting.length>0,key==='presence');
      if(key==='presence')assert.equal(m.recruiting.reduce((a,n)=>a+n.booked,0),130);
      f[0].rows[0].weekly[0]=NaN;assert.throws(()=>share.project(...f));
    }
  }
  const scoped=fixture('fuse');
  Object.assign(scoped[4],{month:scoped[1].from,teamKey:'fuse'});
  assert.equal(share.project(...scoped).recruiting.reduce((a,r)=>a+r.booked,0),130);
  scoped[4].teamKey='youngwave';assert.equal(share.project(...scoped).recruiting.length,0);
  scoped[4]={month:scoped[1].from,teamKey:'fuse',monthly:{booked:34,show:20}};
  assert.deepEqual(share.project(...scoped).recruiting,[{label:'12월',booked:34,show:20}]);
  const broken=fixture('fuse');broken[1].people[0].teamPays[broken[0].pays[0]]='youngwave';
  assert.throws(()=>share.project(...broken));
  const denied=fixture('fuse');denied[1].teamKey='presence';assert.throws(()=>share.project(...denied));
  const missing=fixture();missing[1].people.pop();assert.throws(()=>share.project(...missing));
  const partial=fixture('presence');partial[4].partial=true;assert.equal(share.project(...partial).recruiting.length,0);
  const limited=fixture('presence');limited[3]='2026-12-01';assert.deepEqual(share.project(...limited).recruiting,[{label:'1일',booked:4,show:3}]);
  const zero=fixture('fuse',1);Object.assign(zero[0].rows[0],{sales:0,fieldDays:0,weekly:[0,0,0,0],weeklyFieldDays:[0,0,0,0],performanceWeeks:0,rejects:0,resubmits:0});
  const empty=share.project(...zero);assert.equal(empty.totals.days,0);assert.equal(empty.rows.length,0);
  console.log('PASS native team share projection: 4 and 5 Fridays, all 3 scopes, calendar cutoff, zero, missing records, transfers, bad numbers, forbidden names and finance fields');
}
if(require.main===module)checks();
module.exports=fixture;
