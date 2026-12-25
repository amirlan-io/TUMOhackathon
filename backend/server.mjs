import {createServer} from 'node:http';
import {randomBytes,createHash,scryptSync,scrypt,timingSafeEqual} from 'node:crypto';
import {readFileSync,statSync,realpathSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,sep,extname,basename} from 'node:path';
import {promisify} from 'node:util';
import {dashboard,parentSummary,searchStudents} from './learning.mjs';

const derive=promisify(scrypt);
const root=fileURLToPath(new URL('../',import.meta.url));
const bytes=()=>randomBytes(32).toString('hex');
const digest=s=>createHash('sha256').update(s).digest('hex');
const sessionTTL=6*3600, idleMs=15*60*1000, linkTTL=24*3600;
const accounts=new Map();
function loadAccounts(){
  // Supplied CSV contains three unquoted fields. Reject unexpected formats.
  const [header,...lines]=readFileSync(resolve(root,'data/accounts.csv'),'utf8').trim().split(/\r?\n/);
  if(header!=='learner_id,username,password') throw Error('Unexpected accounts format');
  for(const line of lines){
    const [id,name,password,...extra]=line.split(',');
    if(!id||!name||!password||extra.length||line.includes('"')) throw Error('Unexpected account row');
    const salt=randomBytes(16);
    accounts.set(name.toLowerCase(),{id,salt,hash:scryptSync(password,salt,32)});
  }
}
const httpError=(status,code)=>Object.assign(Error(code),{status,code});
async function jsonBody(req){
  if(req.headers['content-type']?.split(';')[0].trim()!=='application/json') throw httpError(415,'json_required');
  const chunks=[];
  let size=0;
  for await(const chunk of req){
    size+=chunk.length;
    if(size>4096) throw httpError(413,'body_too_large');
    chunks.push(chunk);
  }
  let b;
  try {b=JSON.parse(Buffer.concat(chunks).toString('utf8'));} catch {throw httpError(400,'invalid_json');}
  return b;
}
async function loginBody(req){
  const b=await jsonBody(req);
  if(typeof b?.username!=='string'||typeof b?.password!=='string'||!b.username.trim()||!b.password||
    b.username.length>128||b.password.length>256) throw httpError(400,'invalid_input');
  return b;
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.jpg':'image/jpeg','.jpeg':'image/jpeg',
  '.webp':'image/webp','.woff2':'font/woff2','.woff':'font/woff','.webmanifest':'application/manifest+json'};
function staticFile(path,res){
  let file;
  if(/^\/maps\/map_floor[23]\.(svg|png)$/.test(path)) file=resolve(root,'data',basename(path));
  else {
    const dist=resolve(root,'dist');
    const exists=f=>statSync(f,{throwIfNoEntry:false})?.isFile();
    if(!exists(resolve(dist,'index.html'))){
      if(!['/','/parent','/check.js','/check.css'].includes(path)) throw httpError(404,'not_found');
      file=resolve(root,'backend/check',path==='/'||path==='/parent'?'index.html':basename(path));
    }else{
      file=resolve(dist,path.slice(1));
      if(!extname(path)) file=resolve(dist,'index.html');
      if(!file.startsWith(dist+sep)||!exists(file)||!realpathSync(file).startsWith(realpathSync(dist)+sep))
        throw httpError(404,'not_found');
    }
  }
  const type=mime[extname(file)];
  if(!type) throw httpError(404,'not_found');
  const data=readFileSync(file);
  res.writeHead(200,{'Content-Type':type});
  res.end(data);
}

// HTTPS terminates at a local reverse proxy that preserves the public Host.
// Never infer the allowed origin from forwarded headers.
export function makeServer({now=Date.now, publicOrigin=''}={}){
  if(publicOrigin){
    const configured=new URL(publicOrigin);
    if(configured.protocol!=='https:' || configured.origin!==publicOrigin)
      throw Error('TUMO_PUBLIC_ORIGIN must be an exact HTTPS origin without a trailing slash');
  }
  if(!accounts.size) loadAccounts();
  const sessions=new Map(),links=new Map(),limits=new Map();
  function clean(){
    for(const map of [sessions,links,limits]) for(const [k,v] of map) if(v.until<=now()) map.delete(k);
  }
  const srv=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:");
    function json(code,obj){
      res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(obj));
    }
    try {
      clean();
      const method=req.method;
      const host=req.headers.host||'';
      const origin=publicOrigin || 'http://'+host;
      const allowed=publicOrigin ? 'https://'+host===publicOrigin : /^(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(host);
      if(!allowed) throw httpError(403,'invalid_host');
      const url=new URL(req.url,origin), path=url.pathname;
      if(url.origin!==origin || path.includes('%') || path.startsWith('//')) throw httpError(400,'invalid_path');
      if(method!=='GET'){
        if(req.headers.origin && req.headers.origin!==origin) throw httpError(403,'invalid_origin');
        if(req.headers['sec-fetch-site']==='cross-site') throw httpError(403,'invalid_origin');
        if(req.headers['content-type']?.split(';')[0].trim()!=='application/json') throw httpError(415,'json_required');
      }
      if(!path.startsWith('/api/')){
        if(method!=='GET'||/^\/(data|backend|tests|node_modules)(\/|$)/.test(path)) throw httpError(404,'not_found');
        return staticFile(path,res);
      }
      if(url.search) throw httpError(400,'unexpected_query');
      if(path==='/api/health' && method==='GET') return json(200,{ok:true});
      const cookie=req.headers.cookie?.match(/(?:^|;\s*)tumo_session=([a-f0-9]{64})(?:;|$)/)?.[1];
      const key=digest(cookie||'');
      function setCookie(value,age){
        res.setHeader('Set-Cookie','tumo_session='+value+'; HttpOnly; SameSite=Strict; Path=/api; Max-Age='+age+(publicOrigin?'; Secure':''));
      }
      if(path==='/api/login' && method==='POST'){
        const b=await loginBody(req);
        const name=b.username.trim().toLowerCase();
        const addr=req.socket.remoteAddress;
        const keys=['ip:'+addr,'login:'+addr+':'+name];
        const attempts=keys.map(k=>limits.get(k)??{n:0,until:now()+60000});
        if(attempts[0].n>=30||attempts[1].n>=5) {
          res.setHeader('Retry-After','60');
          throw httpError(429,'try_later');
        }
        keys.forEach((k,i)=>{attempts[i].n++;limits.set(k,attempts[i]);});
        const account=accounts.get(name);
        const check=account??accounts.values().next().value;
        const hash=await derive(b.password,check.salt,32);
        if(!timingSafeEqual(hash,check.hash)||!account) throw httpError(401,'invalid_credentials');
        limits.delete(keys[1]);
        attempts[0].n--;
        sessions.delete(key);
        const sid=bytes();
        const start=now();
        sessions.set(digest(sid),{id:account.id,until:start+idleMs,absolute:start+sessionTTL*1000});
        setCookie(sid,sessionTTL);
        return json(200,{ok:true});
      }
      if(path==='/api/logout'&&method==='POST'){
        sessions.delete(key);setCookie('',0);return json(200,{ok:true});
      }
      if(path.startsWith('/api/parent/')&&method==='GET'){
        const token=path.slice('/api/parent/'.length);
        const link=links.get(digest(token));
        if(!link) throw httpError(404,'link_unavailable');
        return json(200,parentSummary(link.owner));
      }
      const session=sessions.get(key);
      if(!session) throw httpError(401,'sign_in_required');
      const owner=session.id;
      if(path==='/api/students/search' && method==='POST'){
        const body=await jsonBody(req);
        if(typeof body?.query!=='string'||body.query.length>80||!body.query.trim()||
          Object.keys(body).length!==1) throw httpError(400,'invalid_input');
        return json(200,{students:searchStudents(owner,body.query)});
      }
      if(path==='/api/me'&&method==='GET'){
        // Only a deliberate foreground action extends idle time. Polling is read-only.
        const time=now();
        if(time>=session.until) throw httpError(401,'sign_in_required');
        if(req.headers['x-tumo-activity']==='1'){
          session.until=Math.min(time+idleMs,session.absolute);
        }
        res.setHeader('X-TUMO-Session-Remaining-Ms',String(session.until-time));
        return json(200,dashboard(owner));
      }
      const mine=[...links.values()].filter(l=>l.owner===owner);
      const metadata=l=>({id:l.id,expiresAt:new Date(l.until).toISOString()});
      if(path==='/api/parent-links'){
        if(method==='GET') return json(200,{links:mine.map(metadata)});
        if(method==='POST'){
          if(mine.length>=5) throw httpError(409,'revoke_a_link_first');
          const token=bytes();
          const link={id:randomBytes(12).toString('hex'),owner,until:now()+linkTTL*1000};
          links.set(digest(token),link);
          return json(201,{...metadata(link),path:'/parent#'+token});
        }
      }
      if(path.startsWith('/api/parent-links/')&&method==='DELETE'){
        const id=path.slice('/api/parent-links/'.length);
        for(const [k,l] of links){
          if(l.owner===owner&&l.id===id){links.delete(k);return json(200,{ok:true});}
        }
        throw httpError(404,'link_unavailable');
      }
      throw httpError(404,'not_found');
    }catch(err){
      if(!res.headersSent) json(err.status||500,{error:err.status?err.code:'internal_error'});
      else res.end();
    }
  });
  srv.requestTimeout=15000;
  return srv;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const port=Number(process.env.PORT||8787);
  const publicOrigin=process.env.TUMO_PUBLIC_ORIGIN || '';
  makeServer({publicOrigin}).listen(port,'127.0.0.1',()=>console.log('TUMO API ready at '+(publicOrigin||'http://127.0.0.1:'+port)));
}