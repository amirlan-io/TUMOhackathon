import {readFileSync} from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../data/tumo_demo_data.json', import.meta.url), 'utf8'));
export const today = '2026-12-22';
const people = new Map(data.learners.map(l => [l.learner_id, l]));
const workshops = new Map(data.workshops.map(w => [w.workshop_id, w]));
const fullName = l => l.first_name + ' ' + l.last_name;
const dayNames = ['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];

function acceptedFriends(id) {
  return data.friends.filter(f=>f.status==='accepted' && [f.learner_id,f.friend_id].includes(id))
    .map(f=>({id:f.learner_id===id?f.friend_id:f.learner_id, since:f.since}));
}

const normalizeName = value=>value.normalize('NFC').toLowerCase().replaceAll('ё','е');
export function searchStudents(owner, query) {
  const terms=normalizeName(query).trim().split(/\s+/);
  if(!terms[0]) return [];
  const friends=new Set(acceptedFriends(owner).map(f=>f.id));
  const results=[];
  for(const [id,learner] of people) {
    if(id===owner) continue;
    const name=fullName(learner);
    const text=normalizeName(name);
    if(terms.every(term=>text.includes(term))) results.push({name,isFriend:friends.has(id)});
  }
  return results.sort((a,b)=>Number(b.isFriend)-Number(a.isFriend)||a.name.localeCompare(b.name,'ru'));
}

function location(code) {
  const r = data.rooms.find(r => r.room === code);
  if (!r) throw Error('Missing room ' + code);
  return {room:code, floor:+r.floor, svgId:r.svg_id, map:'/maps/map_floor'+r.floor+'.svg',
    x:+r.cx,y:+r.cy,width:+r.w,height:+r.h,angle:+r.angle,directions:r.how_to_get};
}

export function attendanceSummary(rows, status) {
  const count = key => rows.filter(r => r.status === key).length;
  const present=count('present'), late=count('late'), absent=count('absent'), excused=count('excused');
  const total = present+late+absent;
  const recent = rows.some(r => r.date >= '2026-12-08' && r.date <= '2026-12-21'
    && ['present','late'].includes(r.status));
  const freezeReason = status === 'Freeze' ? 'account_frozen' : recent ? null : 'no_recent_visit';
  return {present,late,absent,excused,total,percentage:total ? Math.round(100*(present+late)/total) : null,
    freezeRisk:!!freezeReason,freezeReason};
}

function activityState(a, attempts) {
  const history = attempts.filter(t => t.activity_id === a.activity_id).sort((a,b)=>a.attempt-b.attempt);
  const last = history.at(-1);
  const passed = history.some(t => t.status === 'Award');
  const rejects = history.filter(t => t.status === 'Reject').length;
  return {id:a.activity_id,title:a.title,skill:a.skill,branch:a.branch,requiredFor:a.prerequisite_for||null,
    passed,blocked:!passed && rejects>=3,rejects,attempts:history.length,
    lastStatus:last?.status??null,feedback:last?.wl_feedback||null};
}

function workshopInfo(s, activities) {
  const w = workshops.get(s.workshop_id);
  const prerequisites = activities.filter(a => a.skill===w.skill && a.requiredFor==='Level '+w.level);
  return {id:w.workshop_id,title:w.title,skill:w.skill,level:w.level,status:s.status,leader:w.workshop_leader,
    startDate:w.start_date,endDate:w.end_date,days:w.days,time:w.time,...location(w.room),
    prerequisites,passed:prerequisites.filter(a=>a.passed).length,total:prerequisites.length};
}

// Scheduled dates are derived from workshop ranges and the learner's assigned days.
// No future attendance records are inferred.
function upcoming(l, current, next) {
  const result=[];
  const dates = Array.from({length:7}, (_,i)=>new Date(Date.parse(today)+i*86400000));
  for (const day of dates) {
    const date=day.toISOString().slice(0,10), weekday=dayNames[day.getUTCDay()];
    const w=[current,next].find(w=>w && w.startDate<=date && date<=w.endDate);
    const days=w?.days??l.pair_days;
    if (!days.split(',').map(d=>d.trim()).includes(weekday)) continue;
    result.push({date,weekday,days,time:w?.time??l.pair_time,mode:w?'Workshop':l.stage,
      title:w?.title??l.stage,...location(w?.room??'SL')});
  }
  return result;
}

export function dashboard(id) {
  const l=people.get(id);
  if (!l) throw Error('Unknown learner');
  const mine = rows => rows.filter(r=>r.learner_id===id);
  const records=mine(data.attendance);
  const {freezeRisk,freezeReason,...attendance}=attendanceSummary(records,l.status);
  const attempts=mine(data.activity_attempts);
  const activities=data.activities.map(a=>activityState(a,attempts));
  const list=mine(data.subscriptions).map(s=>workshopInfo(s,activities));
  const currentWorkshop=list.find(w=>w.status==='Ongoing')??null;
  const nextWorkshop=list.find(w=>w.status==='Subscribed')??null;
  const friends=acceptedFriends(id).map(f=>({name:fullName(people.get(f.id)),since:f.since}));
  const skills=l.skills.split(';').map(s=>s.trim()).filter(Boolean);
  const schedule=upcoming(l,currentWorkshop,nextWorkshop);
  return {today,profile:{id,name:fullName(l),stage:l.stage,status:l.status,skills,coach:l.learning_coach,
    days:l.pair_days,time:l.pair_time},attendance,freezeRisk,freezeReason,
    attendanceHistory:records.map(r=>({date:r.date,status:r.status,mode:r.mode})),
    monthlyAttendance:[...new Set(records.map(r=>r.date.slice(0,7)))].sort().map(month=>{
      const {freezeRisk,freezeReason,...stats}=attendanceSummary(records.filter(r=>r.date.startsWith(month)),l.status);
      return {month,...stats};
    }),
    currentWorkshop,nextWorkshop,prerequisites:nextWorkshop?.prerequisites??[],
    workshopHistory:list.filter(w=>!['Ongoing','Subscribed'].includes(w.status)),
    activities:activities.filter(a=>a.attempts || skills.includes(a.skill)),
    schedule, nextSession:schedule[0]??null,friends};
}

// Explicit allowlist. Never carry student session details, social data or feedback into a share.
export function parentSummary(id) {
  const d=dashboard(id);
  const summary=w=>w ? {title:w.title,passed:w.passed,total:w.total}:null;
  return {today, name:d.profile.name, attendancePercentage:d.attendance.percentage,
    completedWorkshops:d.workshopHistory.filter(w=>w.status==='Complete').length,
    currentWorkshop:summary(d.currentWorkshop),nextWorkshop:summary(d.nextWorkshop)};
}