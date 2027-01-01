'use strict';
// Offline only. Patch the three interview nodes on a CURRENT server rules snapshot.
// Never deploy a historical snapshot or overwrite unrelated nodes.
const fs=require('node:fs');
const {OWNER,SERVICE}=require('./service-admin-rules.cjs');
const session="root.child('authSessions').child(auth.uid)";
const actor=session+".child('userUid').val()";
const id=session+".child('idKey').val()";
const principal="root.child('privateAuth').child('byId').child("+id+")";
const owner="("+OWNER+" && "+id+" != null && "+principal+".child('uid').val() == 'admin' && "+principal+".child('pwHash').isString() && "+principal+".child('pwHash').val() == "+session+".child('proof').val())";
const service="("+SERVICE+" && "+id+" == 'testbot' && root.child('users').child("+actor+").child('serviceAccount').val() == true)";
const access=owner+" || "+service;
const limit="root.child('interviewActivity').child('summary').child('starterLimits').child($key)";
const starterChecks={
 '.read':access,
 '.write':false,
 '$key':{
   '.write':owner+" && newData.exists() && "+limit+".exists() && "+limit+".child('from').val() <= now && root.child('interviewActivity/summary/failed').val() != true && newData.child('snapshot').val() == root.child('interviewActivity/summary/success').val()",
   '.validate':"newData.hasChildren(['count','by','at','revision','snapshot']) && newData.child('at').val() >= now-60000 && newData.child('at').val() <= now+60000 && ((!data.exists() && newData.child('count').val() == 1 && newData.child('revision').val() == 1) || (data.exists() && newData.child('revision').val() == data.child('revision').val()+1 && (newData.child('count').val() == data.child('count').val()+1 || newData.child('count').val() == data.child('count').val()-1)))",
   count:{'.validate':"newData.isNumber() && newData.val() % 1 == 0 && newData.val() >= 0 && newData.val() <= "+limit+".child('max').val() && ((!data.exists() && newData.val() == 1) || (data.exists() && (newData.val() == data.val()+1 || newData.val() == data.val()-1)))"},
   by:{'.validate':"newData.val() == 'admin'"},
   at:{'.validate':"newData.isNumber() && newData.val() >= now-60000 && newData.val() <= now+60000"},
   revision:{'.validate':"newData.isNumber() && ((!data.exists() && newData.val() == 1) || (data.exists() && newData.val() == data.val()+1))"},
   snapshot:{'.validate':"newData.isNumber()"},
   '$other':{'.validate':false}
 }
};
function restrict(doc){
 const rules=doc.rules;
 if(!rules||!rules.authSessions||!rules.privateAuth?.byId||!rules.users||!rules.serviceAdminAccess)throw Error('Expected the current service-admin rules snapshot');
 for(const k of ['.read','.write'])if(![undefined,false,'false'].includes(rules[k]))throw Error('Ancestor permission must be reviewed');
 if(Object.keys(rules).some(k=>k.startsWith('$')))throw Error('Review top-level wildcard grants');
 for(const [name,keys] of [['interviewActivity',['.read','.write','summary','audit','schedule']],['interviewAliases',['.read','.write']]]){
  if(Object.keys(rules[name]||{}).some(k=>!keys.includes(k)))throw Error('Review custom rules in '+name);
 }
 const days=rules.interviewActivity?.summary?.days;
 if(days!==undefined&&!require('node:util').isDeepStrictEqual(days,require('./monthly-interview-rules.cjs').scopedDays))throw Error('Review current day rules first');
 for(const k of ['summary','audit','schedule']){
  if(Object.keys(rules.interviewActivity?.[k]||{}).some(c=>!['.read','.write'].includes(c)&&!(k==='summary'&&c==='days')))throw Error('Review custom rules in '+k);
 }
 if(rules.interviewStarters&&JSON.stringify(rules.interviewStarters)!==JSON.stringify(starterChecks))throw Error('Review existing starter permissions');
 const activity={'.read':false,'.write':false};
 for(const k of ['summary','schedule','audit'])activity[k]={'.read':access,'.write':false};
 if(days)activity.summary.days=days;
 return {...doc,rules:{...rules,interviewStarters:starterChecks,interviewActivity:activity,interviewAliases:{'.read':false,'.write':false}}};
}
module.exports={restrict};
if(require.main===module){
 const [before,after]=process.argv.slice(2);
 if(!before||!after)throw Error('Provide source and new destination paths');
 fs.writeFileSync(after,JSON.stringify(restrict(JSON.parse(fs.readFileSync(before,'utf8'))),null,2)+'\n',{flag:'wx',mode:0o600});
}
