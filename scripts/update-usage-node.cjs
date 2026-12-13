'use strict';
const fs = require('node:fs');
const {features} = require('../assets/presence-admin-usage.js');
// Extend only the analytics schema. Retain the deployed administrator read rule.
function updateUsageNode(source) {
  const node = structuredClone(source);
  const visit = node.$day.$uid.$sid;
  const whitelist = visit.features.$feature;
  const allowed = whitelist['.validate'].match(/\^\(([a-z|]+)\)\$/)?.[1];
  if (!allowed || !visit.$other || visit.$other['.validate']!==false) throw Error('Unexpected usage rules');
  const keys = new Set(allowed.split('|'));
  for (const name of Object.keys(features)) {
    if (!/^[a-z]+$/.test(name)) throw Error('Unsupported feature key');
    if (keys.has(name)) continue;
    const field = "child('features/" + name + "')";
    visit['.write'] += ' && (!data.'+field+'.exists() || (newData.'+field+'.isNumber() && newData.'+field+'.val() >= data.'+field+'.val()))';
    keys.add(name);
  }
  whitelist['.validate']=whitelist['.validate'].replace(allowed,[...keys].join('|'));
  if (!visit.firstSeen) {
    visit['.write'] += " && (!data.child('firstSeen').exists() || newData.child('firstSeen').val() == data.child('firstSeen').val()) && root.child('users').child($uid).child('serviceAccount').val() != true && root.child('users').child($uid).child('excludeFromRoster').val() != true";
    visit.firstSeen={'.validate':"newData.isNumber() && ((!data.parent().exists() && newData.val() == now) || (data.exists() && data.val() == newData.val()))"};
  }
  return node;
}
module.exports=updateUsageNode;
if(require.main===module) {
  const file=__dirname+'/presence-admin-usage.node.json';
  fs.writeFileSync(file,JSON.stringify(updateUsageNode(JSON.parse(fs.readFileSync(file))),null,2)+'\n');
}
