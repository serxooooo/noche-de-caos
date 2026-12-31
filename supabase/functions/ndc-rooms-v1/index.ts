import {listened} from './bingo.mjs';
import {createRoom,roomCode,member,processRoom,snapshot,syncBingo,GameError} from './engine.mjs';
const table='ndc_rooms_v1';
const base=(Deno.env.get('SUPABASE_URL')||'').replace(/\/$/,'');
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const ttl=12*60*60*1000;
const allowedOrigin='https://serxooooo.github.io';
const cors={'Access-Control-Allow-Origin':allowedOrigin,'Access-Control-Allow-Headers':'apikey, authorization, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'};
function json(value:unknown,status=200){return new Response(JSON.stringify(value),{status,headers:{...cors,'Content-Type':'application/json'}})}
const err=(msg:string,code:string,status:number)=>new GameError(msg,code,status);
function checkKey(req:Request){
 const key=req.headers.get('apikey')||'';
 let keys:string[]=[];
 try{keys=Object.values(JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}')).filter((v):v is string=>typeof v==='string')}catch{}
 const anon=Deno.env.get('SUPABASE_ANON_KEY')||'';
 const known='sb_publishable_OwnmmsXsPfp5exHmgikncA_kff1JRVB'; // Publishable key, not an administrative secret.
 return !!key&&(key===known||key===anon||keys.includes(key));
}
function path(q:Record<string,string>){return new URLSearchParams(q).toString()}
async function db(method:string,q:Record<string,string>={},body?:unknown,prefer?:string){
 if(!service||!base)throw new Error('Backend not configured');
 const r=await fetch(base+'/rest/v1/'+table+'?'+path(q),{method,headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json',Prefer:prefer||'return=representation'},body:body===undefined?undefined:JSON.stringify(body)});
 if(!r.ok){const desc=await r.json().catch(()=>({}));if(r.status===409)return null;console.error('Storage operation failed',method,r.status,desc.code||'');throw new Error('Storage unavailable')}
 const raw=await r.text();return {data:raw?JSON.parse(raw):[],count:r.headers.get('content-range')?.split('/').pop()};
}
async function load(code:string){const result=await db('GET',{code:'eq.'+code,select:'code,version,room,expires_at',limit:'1'});const row=result?.data[0];if(!row||Date.parse(row.expires_at)<Date.now())throw err('La sala no existe o ha caducado.','NOT_FOUND',404);return row;}
const pause=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
async function create(req:any){
 const code=typeof req.code==='string'&&/^[A-Z0-9]{6}$/.test(req.code)?req.code:roomCode();
 // A repeated create after a lost response is idempotent.
 let existing;
 try{existing=await load(code)}catch(e){if(!(e instanceof GameError)||e.code!=='NOT_FOUND')throw e;}
 if(existing){const p=existing.room.players.find((x:any)=>x.token===req.token&&x.id===existing.room.host);if(p)return snapshot(existing.room,p);throw err('Ese código ya existe.','CODE_TAKEN',409)}
 const now=Date.now(),room=createRoom(code,req.name,req.token,now);
 // Only this dedicated table is accessed; no existing application tables are queried.
 const expired=await db('DELETE',{expires_at:'lt.'+new Date(now).toISOString()},undefined,'return=minimal'); void expired;
 const count=await db('GET',{select:'code',limit:'1'},undefined,'count=exact');
 if(Number(count?.count||'0')>=60)throw err('Hay demasiadas salas activas. Inténtalo más tarde.','CAPACITY',429);
 const result=await db('POST',{}, {code,version:0,room,expires_at:new Date(now+ttl).toISOString()});
 if(!result)throw err('Ese código ya existe.','CODE_TAKEN',409);
 return snapshot(room,room.players[0],now)
}
async function handle(req:any){
 if(req.action==='create')return await create(req);
 const code=typeof req.code==='string'?req.code.toUpperCase():'';
 if(!/^[A-Z0-9]{6}$/.test(code))throw err('Introduce un código de seis caracteres.','INVALID',400);
 let heard:any=null;
 for(let attempt=0;attempt<7;attempt++){
  const row=await load(code);const room=row.room;const now=Date.now();
  // Only members trigger a lookup, at most every 20 seconds per room.
  let synced=false;
  if(room.bingo?.listener&&now-room.bingo.checkedAt>8000&&[...room.players,...(room.pending||[])].some((p:any)=>p.token===req.token)){
   heard=heard||await listened(room.bingo);synced=syncBingo(room,heard.tracks,now,heard.error,heard.playing);
  }
  const result=processRoom(room,req,now);
  if(!result.changed&&!synced)return result.value;
  // The room stays alive for 12 hours after its last activity, so a long night does not expire it.
  const updated=await db('PATCH',{code:'eq.'+code,version:'eq.'+row.version}, {room,version:Number(row.version)+1,expires_at:new Date(now+ttl).toISOString()});
  if(updated?.data?.length===1)return result.value;
  await pause(15+Math.floor(Math.random()*60));
 }
 throw err('Hay varias acciones simultáneas. Vuelve a intentarlo.','RETRY',409)
}
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return json({error:'Método no permitido.',code:'METHOD'},405);
 if(req.headers.get('origin')&&req.headers.get('origin')!==allowedOrigin)return json({error:'Origen no autorizado.',code:'ORIGIN'},403);
 if(!checkKey(req))return json({error:'Acceso no autorizado.',code:'API_KEY'},401);
 try{
  const raw=await req.text(); if(raw.length>150000)throw err('Solicitud demasiado grande.','SIZE',413);
  const input=JSON.parse(raw);
  if(!input||typeof input!=='object'||Array.isArray(input)||typeof input.action!=='string')throw err('Solicitud no válida.','INVALID',400);
  const value=await handle(input);return json(value);
 }catch(e){if(e instanceof GameError)return json({error:e.message,code:e.code},e.status);if(e instanceof SyntaxError)return json({error:'Solicitud no válida.',code:'INVALID'},400);console.error('NDC request failed',e instanceof Error?e.message:'Unknown error');return json({error:'No se pudo conectar a la sala. Inténtalo de nuevo.',code:'SERVER'},503)}
});
