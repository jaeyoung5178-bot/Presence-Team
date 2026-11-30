// These are fictional candidates, never production records. Expectations are
// hand-counted against Crew Camp's event grain, not the catch-up implementation.
export const CAMP_PATH='userPreferences/admin/recruitingCamp/candidates';
export const HUB_MODEL_PATH='/Users/jaeyoung5178/Documents/ChatGPT/리캡/output/recruiting-reminder-20261130/repo/recruiting/model.js';
export const HUB_APP_PATH='/Users/jaeyoung5178/Documents/ChatGPT/리캡/output/recruiting-reminder-20261130/repo/recruiting/app.js';
export const PERIOD={start:'2026-11-23',end:'2026-11-29'};
export const EXPECTED_FUNNEL={opened:7,booked:3,showed:3,starter:1,absent:1,rejected:1};
export const LABELS={opened:'이력서 열람',booked:'부킹',showed:'쇼업',starter:'스타터',absent:'부재',rejected:'거절'};
const events=(...entries)=>Object.fromEntries(entries.map(([type,day,at=1],index)=>['synthetic-event-'+index,{id:'synthetic-event-'+index,type,day,at}]));
const candidate=(id,status,eventEntries,extra={})=>({id,name:'합성 후보 '+id,mobile:'01000000000',note:'절대로 export/log 하면 안 되는 합성 개인정보',url:'https://example.invalid/private/'+id,status,events:events(...eventEntries),...extra});
export function campCandidates(){return {
  // Two opened days count twice; duplicate same-type/day records count once.
  alpha:candidate('alpha','starter',[
    ['opened','2026-11-23',1],['opened','2026-11-23',2],['opened','2026-11-24',3],
    ['booked','2026-11-24',4],['booked','2026-11-24',5],['showed','2026-11-26',6],['starter','2026-11-29',7],
  ]),
  // A later booking replaces same-day absent outcome, not its history.
  beta:candidate('beta','cancelled',[
    ['opened','2026-11-25',1],['absent','2026-11-25',2],['booked','2026-11-25',3],['cancelled','2026-11-27',4],
  ]),
  gamma:candidate('gamma','absent',[
    ['opened','2026-11-26',1],['rejected','2026-11-26',9],['absent','2026-11-26',10],
  ]),
  delta:candidate('delta','rejected',[
    ['opened','2026-11-27',1],['absent','2026-11-27',9],['rejected','2026-11-27',10],
  ]),
  // Imported status/scalar dates do not fabricate a booked event.
  imported:candidate('imported','booked',[['imported','2026-11-28',1]],{
    createdAt:1795392000000,bookedDate:'2026-11-24',showedDate:'2026-11-25',starterDate:'2026-11-26',
    interviewDate:'2026-11-27',trainingDate:'2026-11-28',plannedWorkDate:'2026-11-29',
  }),
  deleted:candidate('deleted','starter',[
    ['opened','2026-11-23'],['booked','2026-11-24'],['showed','2026-11-25'],['starter','2026-11-26'],
  ],{deleted:true}),
  edges:candidate('edges','showed',[
    ['opened','2026-11-22'],['booked','2026-11-22'],['opened','2026-11-29'],
    ['booked','2026-11-29'],['showed','2026-11-29'],['opened','2026-11-30'],['showed','2026-11-30'],
  ]),
  sheet:candidate('sheet','showed',[
    ['booked','2026-11-16'],['showed','2026-11-27',4],
  ],{interviewDate:'2026-11-27',sheetState:{showed:true}}),
  // Absent/rejected require an opened event on the same date in Hub metrics.
  noOpened:candidate('noOpened','absent',[['absent','2026-11-24'],['rejected','2026-11-24']]),
  pending:candidate('pending','new',[['opened','2026-11-28']]),
};}
export function funnelRecords(){
  const daily=Object.fromEntries(Array.from({length:7},(_,i)=>['2026-11-'+String(23+i),{admin:{recruit:900+i,showup:800+i,starter:700+i},foreign:{recruit:999999,showup:999999,starter:999999}}]));
  // Equivalent old sources are deliberately huge: no summing/mirroring into the
  // Crew Camp event funnel is permitted. The optional daily block is separate.
  return {[CAMP_PATH]:campCandidates(),daisoRecruitDaily:daily,recruit:{admin:{'2026-11':{bk_d:999999,su_d:999999,st_d:999999}}}};
}
export function yearBoundaryCandidates(){return {
  boundary:candidate('boundary','starter',[
    ['opened','2026-12-27'],['opened','2026-12-28'],['booked','2026-12-31'],
    ['showed','2027-01-01'],['starter','2027-01-03'],['starter','2027-01-04'],
  ]),
};}
export const EXPECTED_YEAR={opened:1,booked:1,showed:1,starter:1,absent:0,rejected:0};
