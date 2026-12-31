// Teléfono dibujado: write a phrase, the next person draws it, the next guesses the
// drawing, and so on. At the end every chain is revealed step by step.

export const TEL_MIN = 3;
export const TEL_MAX = 12;
const MAX_STEPS = 8;
const MAX_NUMBERS = 2600; // keeps one drawing around 10 KB

const typeOf = step => step===0?'write':step%2?'draw':'guess';

// A drawing is a list of strokes: {c: colour, w: width, p: [x0,y0,x1,y1,...]} on a 256x256 grid.
function cleanDrawing(input,h){
 if(!Array.isArray(input)||input.length>200)h.fail('El dibujo es demasiado grande.');
 let total=0;
 const out=input.map(s=>{
  const p=Array.isArray(s?.p)?s.p:[];
  total+=p.length;
  if(total>MAX_NUMBERS)h.fail('El dibujo es demasiado grande. Borra algún trazo.');
  if(p.length<2||p.length%2||p.some(v=>!Number.isInteger(v)||v<0||v>255))h.fail('Dibujo no válido.');
  return {c:Number.isInteger(s.c)&&s.c>=0&&s.c<8?s.c:0,w:Number.isInteger(s.w)&&s.w>=0&&s.w<3?s.w:1,p};
 });
 if(!out.length)h.fail('Dibuja algo antes de enviar.');
 return out;
}

export const DRAW_SECONDS = [0,30,45,60];
const GRACE = 5000; // the phone sends its drawing when the clock hits zero

export function startTel(r,h,seconds){
 const n=r.players.length;
 if(n<TEL_MIN)h.fail('El teléfono dibujado necesita al menos tres jugadores.');
 if(n>TEL_MAX)h.fail('El teléfono dibujado admite hasta '+TEL_MAX+' jugadores.');
 const order=h.shuffle(r.players.map(p=>p.id));
 r.tel={seconds:DRAW_SECONDS.includes(seconds)?seconds:45,id:(r.rev||0)+1,step:0,steps:Math.min(n,MAX_STEPS),order,chains:order.map(()=>[]),done:[],album:0,shown:1};
 r.phase='tel_write';r.deadline=null;
}

// Player i works on chain (i - step) so nobody sees the same chain twice.
const chainFor=(t,i)=>((i-t.step)%t.order.length+t.order.length)%t.order.length;

// Whoever has left the room never blocks a turn.
function skip(r,who){
 const t=r.tel;
 t.order.forEach((id,i)=>{if(!t.done.includes(id)&&who(id)){t.chains[chainFor(t,i)].push({by:id,type:typeOf(t.step),skipped:true});t.done.push(id)}});
}
const gone=r=>id=>!!r.players.find(x=>x.id===id)?.left;

function advance(r,now){
 const t=r.tel;
 t.step++;t.done=[];
 r.phase=t.step>=t.steps?'tel_show':'tel_'+typeOf(t.step);
 r.deadline=r.phase==='tel_draw'&&t.seconds?now+t.seconds*1000:null;
 if(r.phase!=='tel_show'){skip(r,gone(r));if(t.done.length===t.order.length)advance(r,now)}
}

export function telLeft(r,now){
 if(!r.tel||!['tel_write','tel_draw','tel_guess'].includes(r.phase))return;
 skip(r,gone(r));
 if(r.tel.done.length===r.tel.order.length)advance(r,now);
}

export function normalizeTel(r,now){
 if(r.phase!=='tel_draw'||!r.deadline||now<r.deadline+GRACE)return false;
 skip(r,()=>true);advance(r,now);return true;
}

export function telAction(r,p,action,data,h,now){
 const t=r.tel;
 if(!t||data.id!==t.id)h.fail('La partida ha cambiado.','STALE',409);
 const host=()=>{if(r.host!==p.id)h.fail('Solo puede hacerlo el anfitrión.','FORBIDDEN',403)};
 if(action==='tel_next'){
  host();if(r.phase!=='tel_show'||data.album!==t.album||data.shown!==t.shown)h.fail('Esta acción ya no está disponible.','STALE',409);
  if(t.shown<t.chains[t.album].length)t.shown++;
  else if(t.album<t.chains.length-1){t.album++;t.shown=1}
  return;
 }
 if(!['tel_write','tel_draw','tel_guess'].includes(r.phase)||data.step!==t.step)h.fail('Ese turno ya ha terminado.','STALE',409);
 if(action==='tel_skip'){
  host();
  skip(r,()=>true);
  advance(r,now);return;
 }
 const i=t.order.indexOf(p.id);
 if(i<0||t.done.includes(p.id))h.fail('Ya has enviado este turno.','STALE',409);
 const type=typeOf(t.step),item={by:p.id,type};
 if(type==='draw')item.draw=cleanDrawing(data.draw,h);
 else {item.text=h.text(data.text,90);if(!item.text)h.fail('Escribe algo antes de enviar.')}
 t.chains[chainFor(t,i)].push(item);t.done.push(p.id);
 if(t.done.length===t.order.length)advance(r,now);
}

export function telSnapshot(r,p){
 const t=r.tel;
 if(!t||!r.phase.startsWith('tel_'))return null;
 const name=id=>r.players.find(x=>x.id===id)?.name||'Jugador';
 const view=item=>({by:name(item.by),type:item.type,text:item.text||'',draw:item.draw||null,skipped:!!item.skipped});
 const base={seconds:t.seconds,id:t.id,step:t.step,steps:t.steps,done:t.done,order:t.order};
 if(r.phase==='tel_show')return {...base,album:t.album,albums:t.chains.length,shown:t.shown,length:t.chains[t.album].length,owner:name(t.order[t.album]),items:t.chains[t.album].slice(0,t.shown).map(view)};
 const i=t.order.indexOf(p.id),waiting=i<0||t.done.includes(p.id);
 // Only the single item you have to answer ever reaches your phone.
 const chain=i<0?null:t.chains[chainFor(t,i)],prev=waiting||!chain||t.step===0?null:chain[t.step-1];
 return {...base,submitted:waiting,prompt:prev?{...view(prev),by:''}:null};
}
