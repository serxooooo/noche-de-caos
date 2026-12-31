// Noche de Caos, authoritative multiplayer state machine.
// Never send internal room objects, full decks or member capabilities to browsers.
import {IMP_DEFAULT,sanitizeImpostor,startImpostor,impostorAction,impostorSnapshot,normalizeImpostor,impostorLeft} from './impostor.mjs';
import {startBingo,dealCard,toggleSong,updateWins,bingoSnapshot,syncBingo,toggleOwn} from './bingo.mjs';
import {startTel,telAction,telSnapshot,telLeft,normalizeTel} from './telefono.mjs';
import {startRondas,rondasAction,rondasSnapshot,rondasLeft,normalizeRondas} from './rondas.mjs';
export {syncBingo};
export const DEFAULT = Object.freeze({seconds:60,rounds:2,mode:'mixed',chaos:65,packs:['Clásico','Vida cotidiana','Fiesta','Absurdo'],answerMode:'free',referee:false,sound:true});
const choices=['Clásico','Vida cotidiana','Fiesta','Absurdo','Sin filtro'];
const opts=[
  {type:'Interpretación',rule:'Explica como si estuvieras muy enfadado.'},
  {type:'Interpretación',rule:'Explica como un comentarista deportivo.'},
  {type:'Interpretación',rule:'Explica como si fuera el anuncio más importante del mundo.'},
  {type:'Interpretación',rule:'Explica como si fueras un robot anticuado.'},
  {type:'Interpretación',rule:'Explica como si contaras un secreto.'},
  {type:'Interpretación',rule:'Explica con una solemnidad exagerada.'},
  {type:'Restricción',rule:'Solo puedes usar frases de tres palabras.'},
  {type:'Restricción',rule:'Solo puedes hacer preguntas.'},
  {type:'Restricción',rule:'No puedes utilizar las manos.'},
  {type:'Restricción',rule:'No puedes decir «es» ni «tiene».'},
  {type:'Restricción',rule:'Incluye «croqueta» en cada explicación.'},
  {type:'Restricción',rule:'Incluye «señoría» en cada explicación.'},
  {type:'Restricción',rule:'Explica con una sola palabra cada vez, haciendo una pausa.'},
  {type:'Restricción',rule:'No puedes utilizar números.'},
  {type:'Mímica',rule:'Solo gestos. Ni palabras ni sonidos.',mime:true},
  {type:'Mímica',rule:'Solo gestos. Mantén una mano detrás de la espalda.',mime:true},
  {type:'Tarareo',rule:'Solo puedes tararear sonidos inventados. Nada de palabras, letras ni gestos.',mime:true},
  {type:'Baile',rule:'Explica la palabra únicamente bailando. Sin hablar, señalar ni hacer sonidos.',mime:true},
  {type:'Sonidos',rule:'Usa solo ruidos y efectos sonoros inventados. No puedes decir palabras.',mime:true},
  {type:'Cámara lenta',rule:'Haz mímica a cámara lentísima. Nada de palabras ni sonidos.',mime:true},
  {type:'Cara de póker',rule:'Explica con la cara completamente inexpresiva y sin mover las manos.'},
  {type:'Alienígena',rule:'Habla con una voz de alienígena, alterna palabras con sonidos raros.'},
  {type:'Museo',rule:'Adopta poses de estatua para dar pistas. Cambia de pose cada tres segundos. Sin hablar.',mime:true},
  {type:'Teatro de calcetines',rule:'Explica como si tus dos manos fueran personajes discutiendo entre ellos.'},
  {type:'Difícil',rule:'Solo puedes decir tres palabras en total. Aprovéchalas bien.',mult:2},
  {type:'Difícil',rule:'Por cada pista debes dar una vuelta sobre ti mismo, sin prisa. No repitas pistas.',mult:2},
  {type:'Difícil',rule:'Solo puedes utilizar verbos, nunca sustantivos ni adjetivos.',mult:2},
  {type:'Difícil',rule:'Solo puedes hablar en preguntas que empiecen por «¿Y si…?».',mult:2},
  {type:'Mímica',rule:'Solo puedes mover la cara. Prohibido hablar y mover las manos.',mime:true},
  {type:'Contrarreloj',rule:'¡Tienes 5 segundos! Esta carta vale doble.',limit:5,mult:2},
  {type:'Contrarreloj',rule:'¡Tienes 8 segundos! Esta carta vale doble.',limit:8,mult:2},
  {type:'Doble o nada',rule:'Acierto: doble puntuación. Si dices una prohibida, pierdes un punto.',mult:2,penalty:true},
  {type:'Tiempo extra',rule:'Ganas 5 segundos en el turno.',extra:5},
  {type:'Reto absurdo',rule:'Explica como si fuera una noticia de última hora.'},
  {type:'Reto absurdo',rule:'Empieza las pistas con «Mi abuela dice que…».'},
  {type:'Reto absurdo',rule:'Explica sin dejar de sonreír.'},
  {type:'Reto absurdo',rule:'Describe esta palabra como si fuese un invento del futuro.'}
];
export class GameError extends Error {constructor(message,code='INVALID',status=400){super(message);this.code=code;this.status=status;}}
const fail=(msg,code,status)=>{throw new GameError(msg,code,status)};
const text=(v,max=24)=>typeof v==='string'?v.trim().slice(0,max):'';
const uuid=()=>crypto.randomUUID();
const rand=(n)=>crypto.getRandomValues(new Uint32Array(1))[0]%n;
export const roomCode=()=>{const a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';return Array.from({length:6},()=>a[rand(a.length)]).join('')};
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const player=(name,token,now)=>({id:uuid(),token,name,score:0,guessed:0,clues:0,seen:now});
const validToken=t=>typeof t==='string'&&/^[a-f0-9-]{36}$/i.test(t);
const nameOf=x=>{const n=text(x);if(!n)fail('Escribe tu nombre.');return n};
const unique=(room,n)=>{if(room.players.some(p=>p.name.toLowerCase()===n.toLowerCase()))fail('Ese nombre ya está en la sala. Prueba otro.','NAME_TAKEN',409)};
export function sanitizeSettings(input={}){
 const seconds=[30,45,60,90].includes(+input.seconds)?+input.seconds:60;
 const rounds=[1,2,3,4].includes(+input.rounds)?+input.rounds:2;
 const mode=['classic','mixed','chaos'].includes(input.mode)?input.mode:'mixed';
 const chaos=Number.isFinite(+input.chaos)?Math.max(0,Math.min(100,+input.chaos)):65;
 const packs=Array.isArray(input.packs)?[...new Set(input.packs.filter(p=>choices.includes(p)))]:[...DEFAULT.packs];
 if(!packs.length)fail('Selecciona al menos un paquete.');
 const answerMode=input.answerMode==='buzzer'?'buzzer':'free';
 const custom=text(input.custom,5000);
 return {seconds,rounds,mode,chaos,packs,answerMode,referee:input.referee===true,custom,sound:input.sound!==false}
}
const helpers={fail,text,rand,shuffle};
const GAMES=['boca','impostor','telefono','rondas'];
export const MAX_PLAYERS=30;
// People who arrive mid-game wait in `pending`: they can play bingo, and join the games at the next lobby.
const members=r=>[...r.players,...(r.pending||[])];
const seat=(r,p)=>{r.number=Math.max(r.number||0,...members(r).map(x=>x.number||0));for(const x of members(r))if(!x.number)x.number=++r.number;if(p&&r.bingo){dealCard(r,p.id,helpers);updateWins(r)}};
const admit=r=>{r.players=r.players.filter(p=>!p.left);if(r.pending?.length){r.players.push(...r.pending);r.pending=[]}};
const forget=(r,id)=>{const b=r.bingo;if(!b)return;delete b.cards[id];if(b.own)delete b.own[id];b.lines=b.lines.filter(x=>x!==id);b.fulls=b.fulls.filter(x=>x!==id)};
// Leaving mid-game keeps the seat (marked as gone) so the turn order does not break.
function leave(r,p,now){
 if(p.id===r.host)fail('El anfitrión no puede salir: cierra la sala.','FORBIDDEN',403);
 forget(r,p.id);p.token=null;
 r.pending=(r.pending||[]).filter(x=>x.id!==p.id);
 if(r.phase==='lobby'){r.players=r.players.filter(x=>x.id!==p.id);return}
 if(!r.players.includes(p))return;
 const busyTurn=gameOf(r)==='boca'&&['ready','playing','paused'].includes(r.phase)&&(active(r)===p.id||referee(r)===p.id);
 p.left=true;
 if(busyTurn)finishTurn(r);
 if(gameOf(r)==='impostor')impostorLeft(r,now);
 if(gameOf(r)==='telefono')telLeft(r,now);
 if(gameOf(r)==='rondas')rondasLeft(r);
}
const gameOf=r=>r.game||'boca';
const impSettingsOf=r=>r.impSettings||{...IMP_DEFAULT,packs:[...IMP_DEFAULT.packs]};
export function createRoom(code,name,token,now=Date.now()){
 if(!validToken(token))fail('Sesión no válida.');
 const p=player(nameOf(name),token,now);p.number=1;
 return {code,host:p.id,players:[p],settings:sanitizeSettings(DEFAULT),game:'boca',impSettings:{...IMP_DEFAULT,packs:[...IMP_DEFAULT.packs]},imp:null,phase:'lobby',turn:0,order:[],deck:[],cursor:0,card:null,cardId:null,buzz:null,deadline:null,cardDeadline:null,remaining:0,cardRemaining:null,hits:0,skips:0,fouls:0,rev:0,actions:{},createdAt:now};
}
export function joinRoom(room,name,token,now){
 if(!validToken(token))fail('Sesión no válida.');
 const existing=members(room).find(p=>p.token===token);
 if(existing){existing.seen=now;return existing}
 // Someone who left during a game gets their seat and points back by using the same name.
 const ghost=room.players.find(p=>p.left&&p.name.toLowerCase()===text(name).toLowerCase());
 if(ghost){ghost.left=false;ghost.token=token;ghost.seen=now;seat(room,ghost);return ghost}
 if(members(room).length>=MAX_PLAYERS)fail('La sala está llena.','FULL',409);
 const n=nameOf(name);
 if(members(room).some(p=>p.name.toLowerCase()===n.toLowerCase()))fail('Ese nombre ya está en la sala. Si eres tú, pide al anfitrión el enlace para recuperar tu sitio.','NAME_TAKEN',409);
 const p=player(n,token,now);
 if(room.phase==='lobby')room.players.push(p);else (room.pending||(room.pending=[])).push(p);
 seat(room,p);return p;
}
// The host can hand someone's seat (name, points and card) to a new phone with a one-time code.
export function claimSeat(room,code,token,now){
 if(!validToken(token))fail('Sesión no válida.');
 const claim=room.claim;
 const p=claim&&claim.code===code&&claim.until>now&&members(room).find(x=>x.id===claim.id);
 if(!p)fail('Este enlace de recuperación ya no sirve. Pide otro al anfitrión.','CLAIM',410);
 p.token=token;p.seen=now;room.claim=null;return p;
}
export function member(room,token){
 const p=validToken(token)&&members(room).find(p=>p.token===token);
 if(!p)fail('No estás en esta sala o el anfitrión te ha expulsado.','NOT_MEMBER',403);
 return p
}
const active=room=>room.order[room.turn%room.order.length]||null;
const referee=r=>{
 if(r.settings.referee!==true||r.order.length<3||r.turn>=r.order.length*r.settings.rounds)return null;
 for(let k=1;k<r.order.length;k++){const id=r.order[(r.turn+k)%r.order.length];if(!r.players.find(x=>x.id===id)?.left)return id}
 return null;
};
const isReferee=(r,p)=>referee(r)===p.id;
const canGuess=(r,p)=>!p.left&&!isActive(r,p)&&!isReferee(r,p);
const isHost=(r,p)=>r.host===p.id;
const isActive=(r,p)=>active(r)===p.id;
const hostOnly=(r,p)=>{if(!isHost(r,p))fail('Solo puede hacerlo el anfitrión.','FORBIDDEN',403)};
const controls=(r,p)=>{if(!isHost(r,p)&&!isActive(r,p)&&!isReferee(r,p))fail('No es tu turno.','FORBIDDEN',403)};
const judgeOnly=(r,p)=>{if(referee(r)){if(!isReferee(r,p))fail('Solo el vigilante puede hacerlo.','FORBIDDEN',403)}else if(!isActive(r,p))fail('Solo quien explica puede hacerlo.','FORBIDDEN',403)};
const phase=(r,...p)=>{if(!p.includes(r.phase))fail('Esta acción ya no está disponible.','STALE',409)};
const checkCard=(r,payload)=>{if(payload.cardId!==r.cardId)fail('La carta ha cambiado.','STALE',409)};
const cleanDeck=(cards,settings)=>{
 if(!Array.isArray(cards)||cards.length<1||cards.length>800)fail('No hay cartas suficientes o el mazo es demasiado grande.');
 const seen=new Set(),out=[];
 for(const raw of cards){
  if(!raw||typeof raw!=='object')continue;
  const word=text(raw.word,100),pack=text(raw.pack,30);
  const ban=Array.isArray(raw.ban)?raw.ban.map(b=>text(b,60)).filter(Boolean).slice(0,5):[];
  if(!word||!ban.length||(!settings.packs.includes(pack)&&pack!=='Personalizado')||seen.has(word.toLowerCase()))continue;
  seen.add(word.toLowerCase());out.push({word,ban,pack});
 }
 if(out.length<1)fail('No hay cartas válidas.');
 return shuffle(out)
};
function draw(r,now){
 if(r.cursor>=r.deck.length){
  const previous=r.card?.word;r.deck=shuffle(r.deck);r.cursor=0;
  if(r.deck.length>1&&r.deck[0].word===previous)[r.deck[0],r.deck[1]]=[r.deck[1],r.deck[0]]
 }
 const base=r.deck[r.cursor++],s=r.settings;
 const chance=s.mode==='classic'?0:s.mode==='chaos'?Math.max(.7,s.chaos/100):s.chaos/100*.65;
 const modifier=rand(10000)<chance*10000?{...opts[rand(opts.length)]}:null;
 r.card={...base,modifier};r.cardId=uuid();r.buzz=null;
 r.cardDeadline=modifier?.limit?now+modifier.limit*1000:null;
 if(modifier?.extra)r.deadline+=modifier.extra*1000;
}
function finishTurn(r){r.phase='summary';r.deadline=null;r.cardDeadline=null;r.cardRemaining=null;r.remaining=0;r.buzz=null;r.card=null;r.cardId=null;}
export function normalize(r,now=Date.now()){
 if(normalizeImpostor(r,now)||normalizeTel(r,now)||normalizeRondas(r,now)){r.rev++;return true;}
 if(r.phase==='playing'&&now>=r.deadline){finishTurn(r);r.rev++;return true;}
 if(r.phase==='playing'&&r.cardDeadline&&now>=r.cardDeadline){r.skips++;draw(r,now);r.rev++;return true;}
 return false;
}
export function applyAction(r,p,action,data={},now=Date.now()){
 if(r.phase==='closed')fail('Esta sala está cerrada.','CLOSED',410);
 if(action!=='state'&&action!=='leave'&&!action.startsWith('bingo_')&&!r.players.includes(p))fail('Entrarás en la siguiente partida.','WAITING',409);
 switch(action){
  case 'state':return;
  case 'bingo_start':hostOnly(r,p);seat(r);startBingo(r,members(r),data,now,helpers);break;
  case 'bingo_mark':hostOnly(r,p);if(!r.bingo)fail('No hay bingo en marcha.','STALE',409);toggleSong(r,data.i,helpers);break;
  case 'bingo_heard':{if(!r.bingo||data.round!==r.bingo.startedAt)fail('No hay bingo en marcha.','STALE',409);const track=x=>({name:text(x?.name,200),artist:text(x?.artist,200)});syncBingo(r,Array.isArray(data.tracks)?data.tracks.slice(-101).map(track):[],now,'',data.playing?track(data.playing):null);break}
  case 'bingo_own':if(!r.bingo||data.round!==r.bingo.startedAt)fail('No hay bingo en marcha.','STALE',409);toggleOwn(r,p.id,data.cell,helpers);break;
  case 'leave':leave(r,p,now);break;
  case 'bingo_stop':hostOnly(r,p);r.bingo=null;break;
  case 'reseat':{hostOnly(r,p);const target=members(r).find(x=>x.id===data.id&&x.id!==r.host);if(!target)fail('Jugador no encontrado.');r.claim={id:target.id,code:roomCode()+roomCode(),until:now+10*60*1000};break}
  case 'tel_submit':case 'tel_skip':case 'tel_next':telAction(r,p,action,data,helpers,now);break;
  case 'rd_submit':case 'rd_team':case 'rd_shuffle':case 'rd_go':case 'rd_begin':case 'rd_hit':case 'rd_pass':case 'rd_end':case 'rd_toggle':case 'rd_next':rondasAction(r,p,action,data,helpers,now);break;
  case 'game':hostOnly(r,p);phase(r,'lobby');if(!GAMES.includes(data.game))fail('Juego desconocido.');r.game=data.game;break;
  case 'imp_config':hostOnly(r,p);phase(r,'lobby');r.impSettings=sanitizeImpostor(data.settings,helpers);break;
  case 'imp_ready':case 'imp_skip_ready':case 'imp_more':case 'imp_unmask':case 'imp_open_vote':case 'imp_vote':case 'imp_close_vote':case 'imp_guess':case 'imp_skip_guess':case 'imp_next':impostorAction(r,p,action,data,now,helpers);break;
  case 'config':hostOnly(r,p);phase(r,'lobby');r.settings=sanitizeSettings(data.settings);break;
  case 'kick':hostOnly(r,p);phase(r,'lobby');if(data.id===r.host)fail('No puedes expulsarte a ti mismo.');r.players=r.players.filter(x=>x.id!==data.id);r.pending=(r.pending||[]).filter(x=>x.id!==data.id);forget(r,data.id);break;
  case 'start':hostOnly(r,p);phase(r,'lobby');admit(r);r.rd=null;if(gameOf(r)==='rondas'){r.imp=null;r.tel=null;r.order=[];r.turn=0;startRondas(r,data,helpers);break}if(gameOf(r)==='telefono'){r.imp=null;r.order=[];r.turn=0;startTel(r,helpers,data.seconds);break}if(gameOf(r)==='impostor'){r.impSettings=impSettingsOf(r);r.order=[];r.turn=0;startImpostor(r,data,now,helpers);break}r.imp=null;if(r.players.length<2)fail('Necesitas al menos dos jugadores.');if(r.settings.referee&&r.players.length<3)fail('Con vigilante necesitas al menos tres jugadores.');r.deck=cleanDeck(data.deck,r.settings);r.cursor=0;r.players.forEach(x=>{x.score=0;x.guessed=0;x.clues=0});r.turn=0;r.order=r.players.map(x=>x.id);r.phase='ready';r.card=null;r.cardId=null;r.hits=r.skips=r.fouls=0;r.remaining=r.settings.seconds*1000;break;
  case 'begin':controls(r,p);phase(r,'ready');r.phase='playing';r.deadline=now+r.settings.seconds*1000;r.hits=r.skips=r.fouls=0;draw(r,now);break;
  case 'buzz':phase(r,'playing');checkCard(r,data);if(r.settings.answerMode!=='buzzer'||!canGuess(r,p))fail('No puedes pulsar ahora.');if(!r.buzz)r.buzz=p.id;break;
  case 'release':judgeOnly(r,p);phase(r,'playing');checkCard(r,data);r.buzz=null;break;
  case 'award':{
   judgeOnly(r,p);phase(r,'playing');checkCard(r,data);
   const other=r.players.find(x=>x.id===data.id&&canGuess(r,x));
   const teller=r.players.find(x=>x.id===active(r));
   if(!other||!teller)fail('Selecciona un jugador que pueda adivinar.');
   if(referee(r)&&r.settings.answerMode==='buzzer'&&r.buzz!==other.id)fail('Solo puede puntuar quien tiene el pulsador.','FORBIDDEN',403);
   const mult=r.card.modifier?.mult||1;teller.score+=mult;teller.clues++;other.score+=mult;other.guessed++;r.hits++;draw(r,now);break;
  }
  case 'skip':case 'foul':judgeOnly(r,p);phase(r,'playing');checkCard(r,data);
   if(action==='foul'){r.fouls++;const teller=r.players.find(x=>x.id===active(r));if(r.settings.referee)teller.score--;else if(r.card.modifier?.penalty)teller.score=Math.max(0,teller.score-1)}else r.skips++;
   draw(r,now);break;
  case 'pause':controls(r,p);phase(r,'playing');r.remaining=Math.max(0,r.deadline-now);r.cardRemaining=r.cardDeadline?Math.max(0,r.cardDeadline-now):null;r.deadline=null;r.cardDeadline=null;r.phase='paused';break;
  case 'resume':controls(r,p);phase(r,'paused');r.deadline=now+r.remaining;r.cardDeadline=r.cardRemaining!==null?now+r.cardRemaining:null;r.phase='playing';break;
  case 'end':controls(r,p);phase(r,'playing','paused','ready');finishTurn(r);break;
  case 'next':controls(r,p);phase(r,'summary');r.turn++;while(r.turn<r.order.length*r.settings.rounds&&r.players.find(x=>x.id===active(r))?.left)r.turn++;if(r.turn>=r.order.length*r.settings.rounds)r.phase='finished';else{r.phase='ready';r.remaining=r.settings.seconds*1000;r.hits=r.skips=r.fouls=0}break;
  case 'adjust':{hostOnly(r,p);const target=r.players.find(x=>x.id===data.id);if(!target||![-1,1].includes(+data.delta))fail('Ajuste incorrecto.');target.score=r.settings.referee&&gameOf(r)==='boca'?target.score+ +data.delta:Math.max(0,target.score+ +data.delta);break}
  case 'lobby':hostOnly(r,p);admit(r);r.phase='lobby';r.tel=null;r.rd=null;r.imp=null;r.order=[];r.turn=0;r.deck=[];r.card=null;r.cardId=null;r.buzz=null;r.deadline=null;r.cardDeadline=null;r.hits=r.skips=r.fouls=0;break;
  case 'close':hostOnly(r,p);r.phase='closed';r.imp=null;r.tel=null;r.rd=null;r.bingo=null;r.claim=null;r.card=null;r.deck=[];r.cardId=null;r.buzz=null;r.deadline=null;r.cardDeadline=null;break;
  default:fail('Acción desconocida.');
 }
 r.rev++;
}
export function snapshot(r,p,now=Date.now()){
 const mine=isActive(r,p)||isReferee(r,p);
 const imp=impSettingsOf(r);
 const all=members(r);
 return {waiting:!r.players.includes(p),queue:(r.pending||[]).map(x=>({id:x.id,name:x.name})),number:p.number||0,bingo:bingoSnapshot(r,p,all,isHost(r,p)),tel:gameOf(r)==='telefono'&&r.players.includes(p)?telSnapshot(r,p):null,rd:gameOf(r)==='rondas'&&r.players.includes(p)?rondasSnapshot(r,p):null,claim:isHost(r,p)&&r.claim?.until>now?r.claim:null,game:gameOf(r),impSettings:isHost(r,p)?imp:{...imp,custom:''},imp:gameOf(r)==='impostor'&&r.players.includes(p)?impostorSnapshot(r,p):null,code:r.code,host:r.host,me:p.id,players:r.players.map(({id,name,score,guessed,clues,seen,left})=>({id,name,score,guessed,clues,left:!!left,online:!left&&now-seen<30000})),settings:isHost(r,p)?r.settings:{...r.settings,custom:''},phase:r.phase,turn:r.turn,active:active(r),referee:referee(r),role:r.order.length&&r.turn<r.order.length*r.settings.rounds?(isReferee(r,p)?'referee':isActive(r,p)?'teller':'guesser'):null,maxTurns:r.order.length*r.settings.rounds,deadline:r.deadline,remaining:r.remaining,cardDeadline:r.cardDeadline,cardRemaining:r.cardRemaining,cardId:r.cardId,card:mine?r.card:null,challenge:r.phase==='playing'&&r.card?.modifier?{type:r.card.modifier.type,rule:r.card.modifier.rule,mult:r.card.modifier.mult||1}:null,buzz:r.buzz,hits:r.hits,skips:r.skips,fouls:r.fouls,rev:r.rev,serverNow:now}
}
// Process a request on a cloned row. The persistence layer uses CAS to prevent double scoring.
export function processRoom(r,req,now=Date.now()){
 const before=JSON.stringify(r);
 let p;
 if(req.action==='join'||req.action==='claim'){if(r.phase==='closed')fail('Esta sala está cerrada.','CLOSED',410);p=req.action==='join'?joinRoom(r,req.name,req.token,now):claimSeat(r,req.claim,req.token,now);r.rev++}
 else {
  p=member(r,req.token);
  if(r.phase==='closed'&&req.action!=='state')fail('Esta sala está cerrada.','CLOSED',410);
  normalize(r,now);
  if(now-p.seen>12000)p.seen=now;
  const rid=text(req.requestId,36);
  // A replay of an acknowledged mutation returns state, never scores twice.
  if(req.action!=='state'&&!(r.actions[p.id]||[]).includes(rid)){
   if(!validToken(rid))fail('Solicitud no válida.');
   applyAction(r,p,req.action,req.payload||{},now);
   r.actions[p.id]=[...(r.actions[p.id]||[]),rid].slice(-24); 
  }
 }
 return {changed:before!==JSON.stringify(r),value:snapshot(r,p,now)}
}
