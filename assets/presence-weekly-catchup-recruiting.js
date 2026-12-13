(function(root,factory){
  'use strict';
  var fallback=root.PresenceWorkspaceCore;
  if(typeof module==='object'&&module.exports&&typeof require==='function')fallback=require('./presence-workspace-core.js');
  var api=factory(root,fallback);root.PresenceWeeklyCatchupRecruiting=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='object'?window:globalThis,function(root,fallback){
  'use strict';
  var CAMP_TYPES=['opened','booked','showed','starter','absent','rejected','noShow','cancelled'];
  var DISPLAY_TYPES=['opened','booked','showed','starter','absent','rejected'];
  function allowed(scope){return !!(scope&&(scope.actorUid==='admin'||scope.serviceActor?.uid===scope.actorUid&&root.PresenceAdminAccess?.isService?.(scope.serviceActor)===true)&&scope.recordOwnerUid==='admin'&&scope.teamKey==='presence');}
  function projectCandidates(raw){
    if(raw===null||raw===undefined)return {};
    if(typeof raw!=='object'||Array.isArray(raw))throw Error('리쿠르팅 원본 형식을 확인해 주세요.');
    var projected={};
    Object.keys(raw).forEach(function(id){
      var candidate=raw[id];if(!candidate||typeof candidate!=='object'||Array.isArray(candidate))return;
      var events={};Object.keys(candidate.events&&typeof candidate.events==='object'?candidate.events:{}).forEach(function(eventId){var event=candidate.events[eventId];if(event&&typeof event==='object'&&CAMP_TYPES.indexOf(event.type)>=0)events[eventId]={type:event.type,day:typeof event.day==='string'?event.day:'',at:Number(event.at)};});
      projected[id]={deleted:!!candidate.deleted,events:events};
    });
    return projected;
  }
  function summarize(daily,period,scope,core){
    scope=scope||{};
    // Gate before touching source: neither a leader nor an admin viewing another
    // team receives any of the personal admin recruiting source through this API.
    if(!allowed(scope))return {enabled:false,status:'disabled',total:null,knownDays:0,missingDays:0,ownerName:''};
    var C=core||root.PresenceWorkspaceCore||fallback;
    if(!C||!C.validDate(period&&period.start)||!C.validDate(period&&period.end)||C.add(period.start,6)!==period.end)throw Error('리쿠르팅 집계 주간을 확인해 주세요.');
    var status=scope.sourceStatus==='ready'?'ready':scope.sourceStatus==='error'?'error':'loading';
    if(status!=='ready')return {enabled:true,status:status,total:null,knownDays:0,missingDays:7,ownerName:'임재영'};
    var total=0,knownDays=0;
    for(var i=0;i<7;i++){
      var date=C.add(period.start,i),cell=daily&&daily[date]&&daily[date].admin,value=cell&&cell.recruit;
      // A missing cell, null, numeric string, or update timestamp is not a zero.
      if(typeof value==='number'&&Number.isFinite(value)&&Number.isSafeInteger(value)&&value>=0){total+=value;knownDays++;}
    }
    if(!Number.isSafeInteger(total))throw Error('리쿠르팅 수치를 확인해 주세요.');
    return {enabled:true,status:'ready',total:knownDays?total:null,knownDays:knownDays,missingDays:7-knownDays,ownerName:'임재영'};
  }
  function summarizeCamp(candidates,period,scope,core,additional){
    if(!allowed(scope))return {enabled:false,status:'disabled',total:null,knownDays:0,missingDays:0,ownerName:''};
    var C=core||root.PresenceWorkspaceCore||fallback;
    if(!C||!C.validDate(period&&period.start)||!C.validDate(period&&period.end)||C.add(period.start,6)!==period.end)throw Error('리쿠르팅 집계 주간을 확인해 주세요.');
    var status=scope.sourceStatus==='ready'?'ready':scope.sourceStatus==='error'?'error':'loading',fields={},units={opened:'건',booked:'명',showed:'명',starter:'명',absent:'명',rejected:'명'},invalid=0;
    DISPLAY_TYPES.forEach(function(type){fields[type]={total:status==='ready'?0:null,status:status,unit:units[type],source:'Crew Camp',invalidEvents:0};});
    if(status==='ready'){
      if(candidates!==null&&candidates!==undefined&&(typeof candidates!=='object'||Array.isArray(candidates)))throw Error('리쿠르팅 원본 형식을 확인해 주세요.');
      Object.keys(candidates||{}).forEach(function(id){
        var candidate=candidates[id];if(!candidate||candidate.deleted)return;
        var events=Object.values(candidate.events||{}),seen=new Set();events.forEach(function(event){
          if(!event||CAMP_TYPES.indexOf(event.type)<0)return;
          if(!C.validDate(event.day)){if(fields[event.type])fields[event.type].invalidEvents++;invalid++;return;}
          var key=event.type+'|'+event.day;if(seen.has(key))return;seen.add(key);
          if(event.day<period.start||event.day>period.end)return;
          if(['opened','booked','showed','starter'].indexOf(event.type)>=0)fields[event.type].total++;
          // Match Crew Camp's growth report: absent/rejected are the latest
          // contact result of a resume opened on the same candidate and day.
          if(event.type==='opened'){
            var outcome=events.filter(function(value){return value&&value.day===event.day&&['absent','rejected','booked'].indexOf(value.type)>=0;}).sort(function(a,b){return b.at-a.at||events.indexOf(b)-events.indexOf(a);})[0];
            if(outcome&&(outcome.type==='absent'||outcome.type==='rejected'))fields[outcome.type].total++;
          }
        });
      });
    }
    var daily=[];additional=additional||{};
    if(additional.dailyStatus==='ready'){
      ['recruit','showup','starter'].forEach(function(key){var total=0,known=0;for(var i=0;i<7;i++){var date=C.add(period.start,i),cell=additional.daily&&additional.daily[date]&&additional.daily[date].admin,value=cell&&cell[key];if(typeof value==='number'&&Number.isSafeInteger(value)&&value>=0){total+=value;known++;}}if(!Number.isSafeInteger(total))throw Error('일별 리쿠르팅 수치를 확인해 주세요.');if(known)daily.push({key:key,total:total,knownDays:known,missingDays:7-known,source:'일별 리쿠르팅'});});
    }
    return {enabled:true,status:status,mode:'camp',ownerName:'임재영',fields:fields,daily:daily,invalidEvents:invalid};
  }
  return {summarize:summarize,projectCandidates:projectCandidates,summarizeCamp:summarizeCamp};
});
