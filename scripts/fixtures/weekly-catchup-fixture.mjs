// Synthetic data only. The familiar display names test the requested team scopes;
// every sales figure, note, credential-shaped value and non-leader ID is invented.
export const FIXED_NOW = '2026-11-30T00:00:00.000Z';
export const WEEK_START = '2026-11-23';
export const WEEK_END = '2026-11-29';
export const ACTORS = {
  admin: {uid:'admin',name:'임재영',role:'AOP',status:'active'},
  leader: {uid:'umqn54ujf',name:'고윤경',role:'TL',status:'active'},
  youngwave: {uid:'umqna7jpj',name:'윤채영',role:'TL',status:'active'},
  member: {uid:'qa-hero',name:'권영웅',role:'IC',status:'active'},
};
export const CONFIGS = {
  admin: {uid:'admin',teamKey:'presence',teamName:'Presence',leaderName:'임재영',kind:'all'},
  leader: {uid:'umqn54ujf',teamKey:'fuse',teamName:'퓨즈',leaderName:'고윤경',kind:'team'},
  youngwave: {uid:'umqna7jpj',teamKey:'youngwave',teamName:'YoungWave',leaderName:'윤채영',kind:'team'},
};
export const ACCESS_SCOPES = [
  {teamKey:'presence',teamName:'Presence',ownerUid:'admin'},
  {teamKey:'fuse',teamName:'FUSE',ownerUid:'umqn54ujf'},
  {teamKey:'youngwave',teamName:'YOUNG WAVE',ownerUid:'umqna7jpj'},
];

export function catchupRecord(teamKey,weekStart=WEEK_START,patch={}) {
  const scope=ACCESS_SCOPES.find(item=>item.teamKey===teamKey);
  const weekEnd=new Date(Date.parse(weekStart+'T00:00:00Z')+6*86400000).toISOString().slice(0,10);
  return {
    version:1,ownerUid:scope.ownerUid,teamKey,weekStart,weekEnd,
    notes:{good:'합성 '+teamKey+' 좋은 점',regret:'합성 '+teamKey+' 보완점',people:'합성 '+teamKey+' 인원 케어',request:'',action:'합성 '+teamKey+' 다음 액션'},
    manualOverride:{sales:null,fieldDays:null,avg:null},revision:2,
    ...patch,
  };
}

export function catchupStore() {
  return Object.fromEntries(ACCESS_SCOPES.map(scope=>['userPreferences/'+scope.ownerUid+'/weeklyCatchups/'+WEEK_START,catchupRecord(scope.teamKey)]));
}

export function fixture() {
  const people = [
    {...ACTORS.admin,firstField:'2026-09-01',teamKey:'presence'},
    {...ACTORS.leader,firstField:'2026-09-01',teamKey:'fuse'},
    {...ACTORS.member,firstField:'2026-09-01',teamKey:'fuse'},
    {uid:'qa-seohee',name:'장서희',role:'IC',status:'active',firstField:'2026-11-26',teamKey:'fuse'},
    {...ACTORS.youngwave,firstField:'2026-09-01',teamKey:'youngwave'},
    {uid:'qa-wave-member',name:'합성 웨이브 팀원',role:'IC',status:'active',firstField:'2026-09-01',teamKey:'youngwave'},
  ].map(person=>({...person,surveys:{start:{answers:{firstField:person.firstField}}}}));
  const users = Object.fromEntries(people.map(person=>[person.uid,person]));
  const dossier = Object.fromEntries(people.map(person=>[person.name,{
    teamName:person.teamKey==='fuse'?'Fuse':person.teamKey==='youngwave'?'Young wave':'Presence',
    upline:person.uid==='admin'?'':person.uid==='umqn54ujf'||person.uid==='umqna7jpj'?'임재영':person.teamKey==='fuse'?'고윤경':'윤채영',
  }]));
  const teams = Object.fromEntries(['presence','fuse','youngwave'].map(teamKey=>[teamKey,{roster:Object.fromEntries(people.filter(person=>person.teamKey===teamKey).map(person=>[person.uid,{
    uid:person.uid,name:person.name,role:person.role,
    intervals:{approved:{uid:person.uid,name:person.name,role:person.role,teamKey,activeFrom:person.firstField,activeTo:'2027-12-31'}},
  }]))}]));
  const sales = {};
  const add=(id,uid,date,count,extra={})=>{sales[id]={uid,name:users[uid].name,date,count,checked:true,t:2,...extra};};
  add('owner-1','admin','2026-11-23',3); add('owner-zero','admin','2026-11-24',0);
  add('fuse-lead-1','umqn54ujf','2026-11-23',2); add('fuse-lead-2','umqn54ujf','2026-11-24',1);
  add('hero-zero','qa-hero','2026-11-23',0); add('hero-2','qa-hero','2026-11-24',2);
  add('before-first-field','qa-seohee','2026-11-24',99); add('first-field','qa-seohee','2026-11-26',1);
  add('wave-lead-1','umqna7jpj','2026-11-23',2); add('wave-lead-2','umqna7jpj','2026-11-24',1);
  add('wave-member-1','qa-wave-member','2026-11-23',4); add('not-working','qa-wave-member','2026-11-24',0,{na:true});
  add('previous-week','qa-hero','2026-11-16',70);
  add('future-week','qa-hero','2026-11-30',80);
  // An older competing record must not double count or replace the newer one.
  add('old-competing-row','umqn54ujf','2026-11-23',88,{t:1});
  return {
    people,users,dossier,teams,sales,
    expected:{admin:{sales:16,fieldDays:10,avg:1.6},leader:{sales:6,fieldDays:5,avg:1.2},youngwave:{sales:7,fieldDays:3,avg:7/3}},
  };
}
