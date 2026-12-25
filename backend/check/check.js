const $=id=>document.getElementById(id);
const errors={invalid_credentials:'Проверьте логин и пароль.',try_later:'Попробуйте через минуту.',
  link_unavailable:'Ссылка недоступна или отозвана.',revoke_a_link_first:'Сначала отзовите одну из пяти ссылок.'};
async function api(path,method='GET',body){
  const res=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  const data=await res.json();
  if(!res.ok) throw new Error(data.error);
  return data;
}
function showError(e){
  if(e.message==='sign_in_required'){location.replace('/');return;}
  $('notice').textContent=errors[e.message]||'Не удалось выполнить запрос. Проверьте соединение.';
}
function row(title,value,id='facts'){
  const el=document.createElement('div');
  el.className='fact';
  const label=document.createElement('span'); label.textContent=title;
  el.append(label);
  if(value instanceof HTMLElement)el.append(value);
  else {const b=document.createElement('b'); b.textContent=value;el.append(b);}
  $(id).append(el);
}
const workshop=w=>w ? w.title+' · '+w.passed+'/'+w.total : 'Нет';
async function links(){
  const data=await api('parent-links');
  $('links').replaceChildren();
  for(const l of data.links){
    const button=document.createElement('button');
    button.textContent='Отозвать';
    button.className='quiet';
    button.onclick=async()=>{
      try{
        await api('parent-links/'+l.id,'DELETE');
        if($('result').dataset.id===l.id)$('result').replaceChildren();
        $('notice').textContent='';
        await links();
      }catch(e){showError(e);}
    };
    row('До '+new Date(l.expiresAt).toLocaleString('ru-RU')+' · '+l.id.slice(-4),button,'links');
  }
}
async function start(){
  $('notice').textContent='';
  if(location.pathname==='/parent'){
    $('tag').textContent='Для родителей';
    $('title').textContent='Успехи ученика';
    const token=location.hash.slice(1);
    if(!/^[a-f0-9]{64}$/.test(token))throw Error('link_unavailable');
    const p=await api('parent/'+token);
    $('title').textContent=p.name;
    row('Данные на',p.today);
    row('Посещаемость',p.attendancePercentage+'%');
    row('Пройдено воркшопов',p.completedWorkshops);
    row('Сейчас',workshop(p.currentWorkshop));
    row('Далее',workshop(p.nextWorkshop));
    return;
  }
  let d;
  try{d=await api('me');}
  catch(e){if(e.message!=='sign_in_required')throw e;$('login').hidden=false;return;}
  $('login').hidden=true;
  $('title').textContent=d.profile.name;
  $('facts').replaceChildren();
  row('Аккаунт',d.profile.status);
  row('Коуч',d.profile.coach);
  row('Посещаемость',d.attendance.percentage+'%');
  row('Риск Freeze',d.freezeRisk?'Да':'Нет');
  row('Сейчас',workshop(d.currentWorkshop));
  row('Далее',workshop(d.nextWorkshop));
  if(d.nextSession)row('Занятие',d.nextSession.date+' · '+d.nextSession.time+' · '+d.nextSession.room);
  row('Друзья',d.friends.length);
  $('json').textContent=JSON.stringify(d,null,2);
  $('tools').hidden=false;
  await links();
}
$('login').onsubmit=async e=>{
  e.preventDefault();
  try{await api('login','POST',Object.fromEntries(new FormData(e.target)));e.target.reset();await start();}
  catch(e){showError(e);}
};
$('logout').onclick=async()=>{
  try{await api('logout','POST');location.replace('/');}catch(e){showError(e);}
};
$('share').onclick=async()=>{
  try{
    const l=await api('parent-links','POST');
    const a=document.createElement('a');
    a.href=l.path;a.target='_blank';a.rel='noopener noreferrer';
    a.textContent='Открыть сводку · '+l.id.slice(-4);
    const copy=document.createElement('button');
    copy.textContent='Копировать';copy.className='quiet';
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(a.href);copy.textContent='Скопировано';}catch{$('result').append(document.createTextNode(a.href));}};
    $('result').dataset.id=l.id;
    $('result').replaceChildren(a,document.createTextNode('  '),copy);
    $('notice').textContent='';
    await links();
  }catch(e){showError(e);}
};
window.addEventListener('hashchange',()=>location.reload());
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
start().catch(showError);