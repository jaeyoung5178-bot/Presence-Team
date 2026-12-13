(function(root){
  function plan(graph,items,people,key,undo){
    const choices=new Map();
    for(const u of people){
      const k=key(u.name);
      if(choices.has(k))choices.set(k,null);else choices.set(k,u);
    }
    const resolve=n=>{
      if(!n)return '';
      const p=choices.get(key(n));
      if(!p||!p.uid)throw Error('미등록 또는 동명이인입니다. 계정 식별 확인이 필요합니다.');
      return p.uid;
    };
    const changes=[],parents=new Map(Object.entries(graph).map(([k,v])=>[k,key(v.upline)]));
    for(const {name,team,up} of items){
      const k=key(name),d=graph[k]||{};
      const before={team:d.teamName||'',up:d.upline||''};
      if(before.team===team&&before.up===up)continue;
      const uid=resolve(name),to=resolve(up);
      if(undo&&(undo.uid!==uid||undo.after.team!==before.team||undo.after.up!==before.up||undo.id!==d.orgLast||undo.from!==to))throw Error('후속 변경 또는 계정 변경으로 복원할 수 없습니다.');
      changes.push({key:k,uid,name,before,after:{team,up},from:resolve(before.up),to,version:d.orgLast||''});
      parents.set(k,key(up));
    }
    for(const row of changes){
      const seen=new Set();
      for(let k=row.key;k;k=parents.get(k)){
        if(seen.has(k))throw Error('상위 리더 순환 관계를 저장할 수 없습니다.');
        seen.add(k);
      }
    }
    return changes;
  }
  function apply(graph,changes,actor,id,at,undoId){
    graph=graph||{};
    const next={...graph};
    for(const x of changes){
      const d=graph[x.key]||{};
      if((d.orgLast||'')!==x.version||(d.upline||'')!==x.before.up||(d.teamName||'')!==x.before.team)return;
      const entry={...x,actor,id,at,undoId:undoId||''};
      next[x.key]={...d,upline:x.after.up,teamName:x.after.team,orgLast:id,orgHistory:{...d.orgHistory,[id]:entry}};
    }
    const key=n=>String(n||'').trim().replace(/[.#$\/\[\]]/g,'_');
    for(const row of changes){
      const seen=new Set();
      for(let k=row.key;k;k=key(next[k]?.upline)){
        if(seen.has(k))return;
        seen.add(k);
      }
    }
    return next;
  }
  root.OrgReview={plan,apply};
})(globalThis);
