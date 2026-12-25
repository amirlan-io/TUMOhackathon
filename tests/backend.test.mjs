import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeServer} from '../backend/server.mjs';
import {attendanceSummary,dashboard,searchStudents} from '../backend/learning.mjs';

const read=file=>readFileSync(new URL('../data/'+file,import.meta.url),'utf8');
const rows=read('accounts.csv').trim().split(/\r?\n/).slice(1).map(line=>line.split(','));
const sample=rows.find(([id])=>id==='TA-2018');
const data=JSON.parse(read('tumo_demo_data.json'));
test('Student search covers the supplied roster and only marks accepted friends',()=>{
  const owner=sample[0];
  const accepted=new Set(dashboard(owner).friends.map(f=>f.name));
  for(const l of data.learners){
    const name=l.first_name+' '+l.last_name;
    const query='  '+l.last_name.toUpperCase()+'   '+l.first_name.toLowerCase()+' ';
    const match=searchStudents(owner,query).find(s=>s.name===name);
    if(l.learner_id===owner) assert.equal(match,undefined);
    else assert.deepEqual(match,{name,isFriend:accepted.has(name)});
  }
  assert.deepEqual(searchStudents(owner,' '),[]);
  assert.deepEqual(searchStudents(owner,'***'),[]);
});
test('Official account and both map locations',()=>{
  const d=dashboard(sample[0]);
  assert.deepEqual([d.profile.name,d.attendance.percentage,d.attendance.total,d.friends.length,d.freezeRisk],
    ['Жасмин Утебаева',100,14,5,false]);
  assert.deepEqual([d.currentWorkshop.id,d.currentWorkshop.svgId,d.currentWorkshop.passed],['W18','room-6',3]);
  assert.deepEqual([d.nextWorkshop.id,d.nextWorkshop.svgId,d.nextWorkshop.passed],['W33','room-12',3]);
  assert.equal(d.nextSession.date,'2026-12-22');
  assert.equal(d.nextSession.time,'14:30-16:30');
});
test('Inclusive freeze boundaries and non-excused denominator',()=>{
  for(const date of ['2026-12-08','2026-12-21']){
    const summary=attendanceSummary([{date,status:'late'},{date,status:'excused'},{date,status:'absent'}],'Active');
    assert.equal(summary.percentage,50);
    assert.equal(summary.freezeRisk,false);
    assert.equal(attendanceSummary([{date,status:'present'}],'Freeze').freezeRisk,true);
  }
  assert.equal( attendanceSummary([{date:'2026-12-07',status:'present'}],'Active').freezeRisk,true);
});
test('All learner totals, workshop requirements, friend edges, rooms and empty states',()=>{
  const risks=[],blocked=new Set();
  let onboard=0, noCurrent=0, noNext=0;
  for(const [id] of rows) {
    const d=dashboard(id);
    if(d.freezeRisk)risks.push(id);
    if(!d.profile.skills.length)onboard++;
    if(!d.currentWorkshop)noCurrent++;
    if(!d.nextWorkshop)noNext++;
    const counted=data.attendance.filter(a=>a.learner_id===id&&a.status!=='excused');
    assert.equal(d.attendance.percentage,Math.round(100*counted.filter(a=>a.status!=='absent').length/counted.length));
    assert.equal(d.friends.length,data.friends.filter(f=>[f.learner_id,f.friend_id].includes(id)&&f.status==='accepted').length);
    for(const a of d.activities)if(a.blocked)blocked.add(id+a.id);
    for(const w of [d.currentWorkshop,d.nextWorkshop,...d.workshopHistory].filter(Boolean)){
      const expected=data.activities.filter(a=>a.skill===w.skill&&a.branch===(w.level===1?'Level I':'Level II'));
      assert.equal(w.total,expected.length);
      assert.equal(w.passed,expected.filter(a=>data.activity_attempts.some(t=>t.learner_id===id&&t.activity_id===a.activity_id&&t.status==='Award')).length);
    }
    for(const s of d.schedule){
      assert.ok(read('map_floor'+s.floor+'.svg').includes('id="'+s.svgId+'"'));
      if(s.mode!=='Workshop')assert.equal(s.room,'SL');
    }
  }
  assert.deepEqual([rows.length,onboard,noCurrent,noNext,blocked.size],[60,4,28,27,3]);
  assert.deepEqual(risks.sort(),['TA-2005','TA-2046','TA-2053','TA-2057','TA-2059']);
});
test('HTTP sessions, access boundaries, link expiry, revocation, rate limit and 60 logins',async t=>{
  let clock=Date.now();
  const srv=makeServer({now:()=>clock});
  await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  t.after(()=>{srv.close();srv.closeAllConnections();});
  const origin='http://127.0.0.1:'+srv.address().port;
  async function call(path,status=200,method='GET',cookie='',body,headers={}){
    const res=await fetch(origin+path,{method,headers:{cookie,'Content-Type':'application/json',...headers},body:body&&JSON.stringify(body)});
    assert.equal(res.status,status,path);
    return res;
  }
  async function login([id,username,password]){
    const res=await call('/api/login',200,'POST','',{username,password});
    const cookie=res.headers.get('set-cookie');
    assert.match(cookie,/HttpOnly/);
    return cookie.split(';')[0];
  }
  await call('/api/health');
  await call('/api/me',401);
  await call('/api/login',403,'POST','',{}, {origin:'https://other.invalid'});
  await call('/api/login',415,'POST','',{}, {'Content-Type':'text/plain'});
  for(const p of ['/data/accounts.csv','/data/tumo_demo_data.json','/backend/server.mjs','/README.md']) await call(p,404);
  await call('/maps/map_floor3.svg');
  await call('/maps/map_floor2.png');
  for(const row of rows){
    const cookie=await login(row);
    const me=await (await call('/api/me',200,'GET',cookie)).json();
    assert.equal(me.profile.id,row[0]);
    assert.ok(!JSON.stringify(me).includes(row[2]));
  }
  const a=await login(sample), b=await login(rows[0]);
  await call('/api/me?learner_id=TA-2001',400,'GET',a);
  const search='/api/students/search';
  const query=data.learners.find(l=>l.learner_id!==sample[0]).first_name.slice(0,2);
  await call(search,401,'POST','',{query});
  await call(search,400,'POST',a,{query:'  '});
  await call(search,400,'POST',a,{query:'x'.repeat(81)});
  await call(search,400,'POST',a,{query,learner_id:rows[0][0]});
  const matches=await (await call(search,200,'POST',a,{query})).json();
  assert.ok(matches.students.length);
  assert.deepEqual(matches.students,searchStudents(sample[0],query));
  const create=async()=> (await call('/api/parent-links',201,'POST',a)).json();
  const link=await create(), route='/api/parent/'+link.path.split('#')[1];
  const shared=await (await call(route)).json();
  assert.deepEqual(Object.keys(shared).sort(),['attendancePercentage','completedWorkshops','currentWorkshop','name','nextWorkshop','today']);
  assert.equal(shared.name,'Жасмин Утебаева');
  assert.equal((await (await call('/api/parent-links',200,'GET',b)).json()).links.length,0);
  await call('/api/parent-links/'+link.id,404,'DELETE',b);
  await call('/api/parent-links/'+link.id,200,'DELETE',a);
  await call(route,404);
  const expires=await create();
  await call('/api/logout',200,'POST',a);
  await call('/api/me',401,'GET',a);
  clock+=25*3600*1000;
  await call('/api/parent/'+expires.path.split('#')[1],404);
  await call('/api/me',401,'GET',b);
  for(let n=1;n<=6;n++)await call('/api/login',n>5?429:401,'POST','',{username:sample[1],password:'wrong'});
});
test('Idle expiry is server-enforced, passive reads never extend it, and activity cannot exceed six hours',async t=>{
  let clock=Date.UTC(2026,11,22,8);
  const start=clock, minute=60_000;
  const server=makeServer({now:()=>clock});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>{server.close();server.closeAllConnections();});
  const base='http://127.0.0.1:'+server.address().port+'/api/';
  const [,username,password]=sample;
  const login=async()=>{
    const r=await fetch(base+'login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});
    assert.equal(r.status,200);
    return r.headers.get('set-cookie').split(';')[0];
  };
  const read=async(cookie,active=false,expected=200)=>{
    const headers={cookie};
    if(active) headers['X-TUMO-Activity']='1';
    const r=await fetch(base+'me',{headers});
    assert.equal(r.status,expected);
    const body=await r.json();
    if(expected===200)assert.equal(body.profile.id,sample[0]);
    return Number(r.headers.get('X-TUMO-Session-Remaining-Ms'));
  };
  const idle=await login(), active=await login();
  assert.equal(await read(idle),15*minute);
  clock+=14*minute;
  assert.equal(await read(idle),minute);
  assert.equal(await read(active,true),15*minute);
  clock+=minute;
  await read(idle,true,401);
  assert.equal((await fetch(base+'parent-links',{headers:{cookie:idle}})).status,401);
  assert.equal(await read(active),14*minute);
  for(let elapsed=25;elapsed<=355;elapsed+=10){
    clock=start+elapsed*minute;
    assert.equal(await read(active,true),Math.min(15,360-elapsed)*minute);
  }
  clock=start+360*minute;
  await read(active,true,401);
});

test('Configured HTTPS origin keeps links on the trusted site and cookies Secure', async t=>{
  const publicOrigin='https://school.example';
  assert.throws(()=>makeServer({publicOrigin:'http://school.example'}));
  assert.throws(()=>makeServer({publicOrigin:publicOrigin+'/unexpected'}));
  const {request}=await import('node:http');
  const srv=makeServer({publicOrigin});
  await new Promise(resolve=>srv.listen(0,'127.0.0.1',resolve));
  t.after(()=>{srv.close();srv.closeAllConnections();});
  function send(path,method='GET',body={},cookie='',origin=publicOrigin,host='school.example') {
    return new Promise((resolve,reject)=>{
      const req=request({hostname:'127.0.0.1',port:srv.address().port,path,method,
        headers:{host,origin,cookie,'Content-Type':'application/json'}},res=>{
        let raw='';
        res.on('data',chunk=>{raw+=chunk;});
        res.on('end',()=>resolve({status:res.statusCode,body:JSON.parse(raw),headers:res.headers}));
      });
      req.on('error',reject);
      req.end(method==='GET'?undefined:JSON.stringify(body));
    });
  }
  assert.equal((await send('/api/health','GET',{},'',publicOrigin,'localhost')).status,403);
  assert.equal((await send('/api/login','POST',{},'','http://school.example')).status,403);
  const [,username,password]=sample;
  const login=await send('/api/login','POST',{username,password});
  assert.equal(login.status,200);
  const header=login.headers['set-cookie'][0];
  assert.match(header,/; Secure/);
  assert.match(header,/HttpOnly; SameSite=Strict/);
  const cookie=header.split(';')[0];
  const link=await send('/api/parent-links','POST',{},cookie);
  assert.equal(link.status,201);
  const url=new URL(link.body.path,publicOrigin);
  assert.equal(url.origin,publicOrigin);
  assert.equal(url.pathname,'/parent');
  const route='/api/parent/'+url.hash.slice(1);
  const parent=await send(route);
  assert.equal(parent.status,200);
  assert.equal(parent.body.name,dashboard(sample[0]).profile.name);
  assert.equal((await send('/api/me')).status,401);
  assert.equal((await send('/api/parent-links/'+link.body.id,'DELETE',{},cookie)).status,200);
  assert.equal((await send(route)).status,404);
});
