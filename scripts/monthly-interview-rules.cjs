'use strict';
// Patch only the aggregate day query on a freshly exported database ruleset.
const fs=require('node:fs');
const {isDeepStrictEqual}=require('node:util');
const session="root.child('authSessions').child(auth.uid)";
const uid=session+".child('userUid').val()",id=session+".child('idKey').val()";
const privateUser="root.child('privateAuth').child('byId').child("+id+")";
const profile="root.child('users').child("+uid+")";
const grant="root.child('tlWorkspaceGrants').child("+uid+")";
const viewer="root.child('recapStudioAccess').child('viewers').child("+uid+")";
const roster="root.child('tlWorkspaceMembers').child(query.equalTo).child("+uid+")";
const isCurrent=path=>"(!"+path+".child('revokedAt').exists() && (!"+path+".child('expiresAt').exists() || ("+path+".child('expiresAt').isNumber() && "+path+".child('expiresAt').val() > now)))";
const conditions=[
  "auth != null",uid+" != null",id+" != null",
  "query.orderByChild == 'team'",
  "(("+uid+" == 'umqn54ujf' && query.equalTo == 'fuse') || ("+uid+" == 'umqna7jpj' && query.equalTo == 'youngwave'))",
  privateUser+".child('uid').val() == "+uid,
  privateUser+".child('pwHash').isString()",privateUser+".child('pwHash').val() == "+session+".child('proof').val()",
  profile+".child('status').val() == 'active'",profile+".child('role').val().matches(/^(TL|AOP|OP|O|OWNER)$/)",
  profile+".child('mustChangePw').val() != true",profile+".child('serviceAccount').val() != true",
  grant+".child('active').val() == true",grant+".child('capabilities/recap').val() == true",
  grant+".child('teamKey').val() == query.equalTo",isCurrent(grant),
  viewer+".child('scope').val() == 'team'",viewer+".child('teamKey').val() == query.equalTo",
  viewer+".child('active').val() != false",isCurrent(viewer),
  roster+".child('status').val() == 'active'",
  "data.parent().child('sourceSchema').val() == 2","data.parent().child('failed').val() == false",
  "data.parent().child('success').isNumber()","data.parent().child('success').val() > 0"
];
const scopedDays={'.indexOn':['team'],'.read':conditions.join(' && ')};
function patch(doc){
  const r=doc.rules,activity=r?.interviewActivity,s=activity?.summary;
  if(!s||!r.tlWorkspaceMembers||!r.tlWorkspaceGrants||!r.recapStudioAccess?.viewers||!r.privateAuth?.byId||!r.authSessions||!r.users)throw Error('Current rules snapshot required');
  for(const parent of [r,activity]){
    if(Object.keys(parent).some(key=>key.startsWith('$'))||['.write','.read'].some(k=>![undefined,false,'false'].includes(parent[k])))throw Error('Unexpected parent permission');
  }
  if(Object.keys(s).some(key=>!['.read','.write','days'].includes(key))||s['.write']!==false||typeof s['.read']!=='string')throw Error('Review summary rules');
  if(Object.hasOwn(s,'days')&&!isDeepStrictEqual(s.days,scopedDays))throw Error('Review current day rules first');
  const expected=require('./interview-admin-rules.cjs').restrict(doc);
  if(s['.read']!==expected.rules.interviewActivity.summary['.read'])throw Error('Unexpected interview admin scope');
  return {...doc,rules:{...r,interviewActivity:{...activity,summary:{...s,days:scopedDays}}}};
}
module.exports={patch,scopedDays};
if(require.main===module){
  const [before,dest]=process.argv.slice(2);
  if(!before||!dest)throw Error('Specify source and destination files');
  fs.writeFileSync(dest,JSON.stringify(patch(JSON.parse(fs.readFileSync(before,'utf8'))),null,2)+'\n',{mode:0o600,flag:'wx'});
}
