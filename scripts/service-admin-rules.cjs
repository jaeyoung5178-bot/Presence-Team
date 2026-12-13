'use strict';
// Transform an operator-supplied rules snapshot; never embed production data.
const fs=require('node:fs');
const ACTOR="root.child('authSessions').child(auth.uid).child('userUid').val()";
const IDKEY="root.child('authSessions').child(auth.uid).child('idKey').val()";
const SESSION="root.child('authSessions').child(auth.uid)";
const USER=`root.child('users').child(${ACTOR})`;
const GRANT=`root.child('serviceAdminAccess').child(${ACTOR})`;
const PRIVATE=`root.child('privateAuth').child('byId').child(${IDKEY})`;
const OWNER=`(auth != null && ${ACTOR} == 'admin' && root.child('users').child('admin').child('status').val() == 'active')`;
function passwordProof(s){let h=5381;for(const c of s)h=((h<<5)+h+c.charCodeAt(0))>>>0;return h.toString(36);}
const INITIAL_PROOF=passwordProof('0000');
const SERVICE=`(auth != null && ${ACTOR} != null && ${IDKEY} != null && ${USER}.child('status').val() == 'active' && ${USER}.child('mustChangePw').val() != true && ${GRANT}.child('enabled').val() == true && !${GRANT}.child('revokedAt').exists() && (!${GRANT}.child('expiresAt').exists() || (${GRANT}.child('expiresAt').isNumber() && ${GRANT}.child('expiresAt').val() > now)) && ${GRANT}.child('loginKey').val() == ${IDKEY} && ${PRIVATE}.child('uid').val() == ${ACTOR} && ${PRIVATE}.child('pwHash').isString() && ${PRIVATE}.child('pwHash').val() != '${INITIAL_PROOF}' && ${PRIVATE}.child('pwHash').val() == ${SESSION}.child('proof').val())`;
const ACTOR_OWNER=/root\.child\(['"]authSessions['"]\)\.child\(auth\.uid\)\.child\(['"]userUid['"]\)\.val\(\)\s*===?\s*['"]admin['"]/g;

function transform(input){
  const doc=JSON.parse(JSON.stringify(input));
  const rules=doc.rules||doc;
  if(rules.serviceAdminAccess)throw Error('serviceAdminAccess already exists; inspect current rules before regenerating');
  const changes=[];
  function walk(node,path=[]){
    for(const [key,value] of Object.entries(node)){
      if(value&&typeof value==='object')walk(value,path.concat(key));
      else if(['.read','.write','.validate'].includes(key)&&typeof value==='string'){
        let count=0;
        const next=value.replace(ACTOR_OWNER,match=>{count++;return `(${match} || ${SERVICE})`;});
        if(count){node[key]=next;changes.push({path:path.concat(key).join('/'),actorChecks:count});}
      }
    }
  }
  walk(rules);
  if(changes.length<100)throw Error('unexpected owner-rule footprint');
  const users=rules.users&&rules.users.$uid;
  const byId=rules.privateAuth&&rules.privateAuth.byId&&rules.privateAuth.byId.$idKey;
  const index=rules.loginIndex&&rules.loginIndex.$idKey;
  if(!users||!byId||!index)throw Error('account rules schema changed');
  // At the first write grant, preserve the root owner and the service identity.
  // Descendant .write=false cannot revoke a parent .write=true in RTDB.
  const identityStable="newData.exists() && newData.child('uid').val() == data.child('uid').val() && newData.child('id').val() == data.child('id').val() && newData.child('name').val() == data.child('name').val() && newData.child('serviceAccount').val() == true && newData.child('excludeFromRoster').val() == true";
  const markerStable="newData.child('serviceAccount').val() == data.child('serviceAccount').val() && newData.child('excludeFromRoster').val() == data.child('excludeFromRoster').val()";
  users['.write']=`(${users['.write']}) && ($uid != 'admin' || ${OWNER}) && (${OWNER} || (${markerStable})) && (${OWNER} || !root.child('serviceAdminAccess').child($uid).exists() || (${identityStable}))`;
  byId['.write']=`(${byId['.write']}) && ((data.child('uid').val() != 'admin' && newData.child('uid').val() != 'admin') || ${OWNER})`;
  index['.write']=`(${index['.write']}) && ((data.val() != 'admin' && newData.val() != 'admin') || ${OWNER})`;
  rules.serviceAdminAccess={
    '.read':OWNER,
    '$uid':{
      '.read':`${OWNER} || (${SERVICE} && ${ACTOR} == $uid) || (auth != null && ${ACTOR} == $uid && ${USER}.child('status').val() == 'active' && ${PRIVATE}.child('uid').val() == $uid && ${PRIVATE}.child('pwHash').val() == ${SESSION}.child('proof').val())`,
      '.write':OWNER,
      '.validate':"!newData.exists() || (newData.hasChildren(['enabled','loginKey','createdAt','createdBy']) && newData.child('enabled').isBoolean() && newData.child('loginKey').isString() && newData.child('loginKey').val() == root.child('users').child($uid).child('loginKey').val() && root.child('privateAuth').child('byId').child(newData.child('loginKey').val()).child('uid').val() == $uid && root.child('users').child($uid).child('serviceAccount').val() == true && root.child('users').child($uid).child('excludeFromRoster').val() == true && newData.child('createdAt').isNumber() && newData.child('createdBy').val() == 'admin' && (newData.child('enabled').val() != true || (root.child('users').child($uid).child('mustChangePw').val() != true && root.child('privateAuth').child('byId').child(newData.child('loginKey').val()).child('pwHash').val() != '"+INITIAL_PROOF+"')))"
    }
  };
  // Protect the projected staff list even when an older workbook syncs it.
  const prefs=rules.userPreferences.$uid;
  rules.memberDirectory.$uid={'.validate':"root.child('users').child($uid).child('serviceAccount').val() != true && root.child('users').child($uid).child('excludeFromRoster').val() != true"};
  // Read only the TL records the representative can see, never their preferences.
  prefs.weeklyCatchups['.read']=`(${prefs.weeklyCatchups['.read']}) || ($uid == 'admin' && ${SERVICE})`;
  prefs.recruitingCamp={candidates:{'.read':`$uid == 'admin' && ${SERVICE}`}};
  const event=rules.teamCalendarEvents.$eventId;
  event['.write']=`(${event['.write']}) || (${SERVICE} && ((!data.exists() && newData.child('createdBy').val() == ${ACTOR}) || (data.child('createdBy').val() == ${ACTOR} && (!newData.exists() || (newData.child('createdBy').val() == ${ACTOR} && newData.child('teamKey').val() == data.child('teamKey').val())))))`;
  // A service actor can edit one member/day at a time. Do not inherit the
  // legacy active-user grant at /sales, which also permits bulk deletions.
  const regular=`(${USER}.child('serviceAccount').val() != true && !${GRANT}.exists())`;
  rules.sales['.write']=`(${rules.sales['.write']}) && ${regular}`;
  rules.sales.$date={$name:{
    '.write':`${SERVICE} && $date.matches(/^\\d{4}-\\d{2}-\\d{2}$/) && newData.exists() && newData.child('name').val() == $name && $name != ${USER}.child('name').val() && newData.child('count').isNumber() && newData.child('count').val() >= 0 && newData.child('count').val() <= 300 && newData.child('count').val() % 1 == 0 && newData.child('updatedBy').val() == ${ACTOR}`,
    '.validate':"$name != 'testbot' && newData.child('name').val() != 'testbot'"
  }};
  rules.salesGoals.$uid['.write']=`(${rules.salesGoals.$uid['.write']}) && root.child('users').child($uid).child('serviceAccount').val() != true`;
  rules.presenceUsageDays=require('./update-usage-node.cjs')(rules.presenceUsageDays);
  return {doc,changes};
}
module.exports={transform,OWNER,SERVICE,INITIAL_PROOF};
if(require.main===module){
  const [source,destination]=process.argv.slice(2);
  if(!source||!destination)throw Error('usage: node service-admin-rules.cjs before.json after.json');
  const {doc,changes}=transform(JSON.parse(fs.readFileSync(source,'utf8')));
  fs.writeFileSync(destination,JSON.stringify(doc,null,2)+'\n',{mode:0o600});
  console.log(JSON.stringify({changedPaths:changes.length,actorChecks:changes.reduce((n,c)=>n+c.actorChecks,0),output:destination}));
}
