(function(root,factory){
  'use strict';
  var fallback=root.PresenceWorkspaceCore;
  if(typeof module==='object'&&module.exports&&typeof require==='function')fallback=require('./presence-workspace-core.js');
  var api=factory(root,fallback);root.PresenceWeeklyCatchupRecruiting=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='object'?window:globalThis,function(root,fallback){
  'use strict';
  function summarize(daily,period,scope,core){
    scope=scope||{};
    // Gate before touching source: neither a leader nor an admin viewing another
    // team receives any of the personal admin recruiting source through this API.
    if(scope.actorUid!=='admin'||scope.recordOwnerUid!=='admin'||scope.teamKey!=='presence')return {enabled:false,status:'disabled',total:null,knownDays:0,missingDays:0,ownerName:''};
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
  return {summarize:summarize};
});
