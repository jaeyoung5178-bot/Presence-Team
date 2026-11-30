// Independent hand-calculated expectations for the synthetic base fixture.
// These are deliberately not calculated by the production summarize function.
export const MEMBER_EXPECTATIONS = {
  admin: [
    {uid:'admin',name:'임재영',sales:3,fieldDays:2,avg:1.5},
    {uid:'umqn54ujf',name:'고윤경',sales:3,fieldDays:2,avg:1.5},
    {uid:'qa-hero',name:'권영웅',sales:2,fieldDays:2,avg:1},
    {uid:'qa-seohee',name:'장서희',sales:1,fieldDays:1,avg:1},
    {uid:'umqna7jpj',name:'윤채영',sales:3,fieldDays:2,avg:1.5},
    {uid:'qa-wave-member',name:'합성 웨이브 팀원',sales:4,fieldDays:1,avg:4},
  ],
  leader: [
    {uid:'umqn54ujf',name:'고윤경',sales:3,fieldDays:2,avg:1.5},
    {uid:'qa-hero',name:'권영웅',sales:2,fieldDays:2,avg:1},
    {uid:'qa-seohee',name:'장서희',sales:1,fieldDays:1,avg:1},
  ],
  youngwave: [
    {uid:'umqna7jpj',name:'윤채영',sales:3,fieldDays:2,avg:1.5},
    {uid:'qa-wave-member',name:'합성 웨이브 팀원',sales:4,fieldDays:1,avg:4},
  ],
};

export const LONG_TEAM_NAME='합성 프레젠스 함께 성장하는 긴 이름 테스트팀';
export const LONG_MEMBER_NAME='합성 긴 이름을 가진 캐치업 검수 팀원';
export const RECRUITING_DAYS=['2026-11-23','2026-11-24','2026-11-25','2026-11-26','2026-11-27','2026-11-28','2026-11-29'];
export const RECRUITING_COUNTS=[1,0,2,3,0,1,2];
export const RECRUITING_TOTAL=9;
export function recruitingRecords({missingDay}={}){
  const records={daisoRecruitDaily:{}};
  for(const [index,date]of RECRUITING_DAYS.entries()){
    const row=date===missingDay?null:{recruit:RECRUITING_COUNTS[index]};
    records['daisoRecruitDaily/'+date+'/admin']=row;
    records['daisoRecruitDaily/'+date]=row?{admin:row,'synthetic-unrelated-owner':{recruit:999999}}:{};
    records.daisoRecruitDaily[date]=records['daisoRecruitDaily/'+date];
  }
  records.daisoRecruitDaily['2026-11-16']={admin:{recruit:700}};
  records.daisoRecruitDaily['2026-11-30']={admin:{recruit:800}};
  return records;
}
export const LONG_NOTES={
  good:'처음 만나는 동료와도 서로의 강점을 찾고, 좋은 피드백은 구체적인 행동으로 남겼습니다. '.repeat(8)+'좋았던 점 마지막 문장 끝.',
  regret:'준비가 부족했던 순간을 함께 돌아보고, 다음 주에는 시작 전에 역할과 시간을 먼저 맞추겠습니다. '.repeat(8)+'아쉬웠던 점 마지막 문장 끝.',
  people:'합성 팀원은 첫 필드 이후 천천히 자신감을 쌓고 있습니다. 숫자만 보지 않고 현장의 대화와 적응 과정도 함께 확인합니다. '.repeat(6)+'인원 케어 마지막 문장 끝.',
  request:'팀이 스스로 판단할 수 있도록 필요한 기준과 자료를 요청합니다. 서로 다른 의견도 충분히 듣고 현실적인 방향을 함께 정하겠습니다. '.repeat(6)+'오너 요청 마지막 문장 끝.',
  action:'월요일 준비 내용을 함께 점검하고, 수요일에는 실행 과정을 확인하고, 주말에는 배운 내용을 짧게 나누겠습니다. '.repeat(7)+'액션플랜 마지막 문장 끝.',
};

export function expectedRows(role){return structuredClone(MEMBER_EXPECTATIONS[role]||[]);}

export function assertIndependentRowTotals(assert,rows,expected){
  const sales=rows.reduce((sum,row)=>sum+row.sales,0),fieldDays=rows.reduce((sum,row)=>sum+row.fieldDays,0);
  assert.equal(sales,expected.sales,'sum of member source sales equals automatic aggregate');
  assert.equal(fieldDays,expected.fieldDays,'sum of member source person-days equals automatic aggregate');
  assert(Math.abs(sales/fieldDays-expected.avg)<1e-10,'weighted AVG uses total sales / total person-days');
}
