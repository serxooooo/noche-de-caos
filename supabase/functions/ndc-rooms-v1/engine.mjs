// Noche de Caos, authoritative multiplayer state machine.
// Never send internal room objects, full decks or member capabilities to browsers.
export const DEFAULT = Object.freeze({seconds:60,rounds:2,mode:'mixed',chaos:65,packs:['Clásico','Vida cotidiana','Fiesta','Absurdo'],answerMode:'free',sound:true});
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
 return {seconds,rounds,mode,chaos,packs,answerMode,custom,sound:input.sound!==false}
}
export function createRoom(code,name,token,now=Date.now()){
 if(!validToken(token))fail('Sesión no válida.');
 const p=player(nameOf(name),token,now);
 return {code,host:p.id,players:[p],settings:sanitizeSettings(DEFAULT),phase:'lobby',turn:0,order:[],deck:[],cursor:0,card:null,cardId:null,buzz:null,deadline:null,cardDeadline:null,remaining:0,cardRemaining:null,hits:0,skips:0,fouls:0,rev:0,actions:{},createdAt:now};
}
export function joinRoom(room,name,token,now){
 if(!validToken(token))fail('Sesión no válida.');
 const existing=room.players.find(p=>p.token===token);
 if(existing){existing.seen=now;return existing}
 if(room.phase!=='lobby')fail('La partida ya ha empezado. Pide al anfitrión que abra otra sala.','STARTED',409);
 if(room.players.length>=8)fail('La sala está llena.','FULL',409);
 const n=nameOf(name);unique(room,n);const p=player(n,token,now);room.players.push(p);return p;
}
export function member(room,token){
 const p=validToken(token)&&room.players.find(p=>p.token===token);
 if(!p)fail('No estás en esta sala o el anfitrión te ha expulsado.','NOT_MEMBER',403);
 return p
}
const active=room=>room.order[room.turn%room.order.length]||null;
const isHost=(r,p)=>r.host===p.id;
const isActive=(r,p)=>active(r)===p.id;
const hostOnly=(r,p)=>{if(!isHost(r,p))fail('Solo puede hacerlo el anfitrión.','FORBIDDEN',403)};
const controls=(r,p)=>{if(!isHost(r,p)&&!isActive(r,p))fail('No es tu turno.','FORBIDDEN',403)};
const tellerOnly=(r,p)=>{if(!isActive(r,p))fail('Solo quien explica puede hacerlo.','FORBIDDEN',403)};
const phase=(r,...p)=>{if(!p.includes(r.phase))fail('Esta acción ya no está disponible.','STALE',409)};
const checkCard=(r,payload)=>{if(payload.cardId!==r.cardId)fail('La carta ha cambiado.','STALE',409)};
const cleanDeck=(cards,settings)=>{
 if(!Array.isArray(cards)||cards.length<1||cards.length>500)fail('No hay cartas suficientes o el mazo es demasiado grande.');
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
 if(r.phase==='playing'&&now>=r.deadline){finishTurn(r);r.rev++;return true;}
 if(r.phase==='playing'&&r.cardDeadline&&now>=r.cardDeadline){r.skips++;draw(r,now);r.rev++;return true;}
 return false;
}
export function applyAction(r,p,action,data={},now=Date.now()){
 if(r.phase==='closed')fail('Esta sala está cerrada.','CLOSED',410);
 switch(action){
  case 'state':return;
  case 'config':hostOnly(r,p);phase(r,'lobby');r.settings=sanitizeSettings(data.settings);break;
  case 'kick':hostOnly(r,p);phase(r,'lobby');if(data.id===r.host)fail('No puedes expulsarte a ti mismo.');r.players=r.players.filter(x=>x.id!==data.id);break;
  case 'start':hostOnly(r,p);phase(r,'lobby');if(r.players.length<2)fail('Necesitas al menos dos jugadores.');r.deck=cleanDeck(data.deck,r.settings);r.cursor=0;r.players.forEach(x=>{x.score=0;x.guessed=0;x.clues=0});r.turn=0;r.order=r.players.map(x=>x.id);r.phase='ready';r.card=null;r.cardId=null;r.hits=r.skips=r.fouls=0;r.remaining=r.settings.seconds*1000;break;
  case 'begin':controls(r,p);phase(r,'ready');r.phase='playing';r.deadline=now+r.settings.seconds*1000;r.hits=r.skips=r.fouls=0;draw(r,now);break;
  case 'buzz':phase(r,'playing');checkCard(r,data);if(r.settings.answerMode!=='buzzer'||isActive(r,p))fail('No puedes pulsar ahora.');if(!r.buzz)r.buzz=p.id;break;
  case 'release':tellerOnly(r,p);phase(r,'playing');checkCard(r,data);r.buzz=null;break;
  case 'award':{
   tellerOnly(r,p);phase(r,'playing');checkCard(r,data);
   const other=r.players.find(x=>x.id===data.id&&x.id!==p.id);
   if(!other)fail('Selecciona un jugador que pueda adivinar.');
   const mult=r.card.modifier?.mult||1;p.score+=mult;p.clues++;other.score+=mult;other.guessed++;r.hits++;draw(r,now);break;
  }
  case 'skip':case 'foul':tellerOnly(r,p);phase(r,'playing');checkCard(r,data);
   if(action==='foul'){r.fouls++;if(r.card.modifier?.penalty)p.score=Math.max(0,p.score-1)}else r.skips++;
   draw(r,now);break;
  case 'pause':controls(r,p);phase(r,'playing');r.remaining=Math.max(0,r.deadline-now);r.cardRemaining=r.cardDeadline?Math.max(0,r.cardDeadline-now):null;r.deadline=null;r.cardDeadline=null;r.phase='paused';break;
  case 'resume':controls(r,p);phase(r,'paused');r.deadline=now+r.remaining;r.cardDeadline=r.cardRemaining!==null?now+r.cardRemaining:null;r.phase='playing';break;
  case 'end':controls(r,p);phase(r,'playing','paused','ready');finishTurn(r);break;
  case 'next':controls(r,p);phase(r,'summary');r.turn++;if(r.turn>=r.order.length*r.settings.rounds)r.phase='finished';else{r.phase='ready';r.remaining=r.settings.seconds*1000;r.hits=r.skips=r.fouls=0}break;
  case 'adjust':{hostOnly(r,p);const target=r.players.find(x=>x.id===data.id);if(!target||![-1,1].includes(+data.delta))fail('Ajuste incorrecto.');target.score=Math.max(0,target.score+ +data.delta);break}
  case 'lobby':hostOnly(r,p);r.phase='lobby';r.order=[];r.turn=0;r.deck=[];r.card=null;r.cardId=null;r.buzz=null;r.deadline=null;r.cardDeadline=null;r.hits=r.skips=r.fouls=0;break;
  case 'close':hostOnly(r,p);r.phase='closed';r.card=null;r.deck=[];r.cardId=null;r.buzz=null;r.deadline=null;r.cardDeadline=null;break;
  default:fail('Acción desconocida.');
 }
 r.rev++;
}
export function snapshot(r,p,now=Date.now()){
 const mine=isActive(r,p);
 return {code:r.code,host:r.host,me:p.id,players:r.players.map(({id,name,score,guessed,clues,seen})=>({id,name,score,guessed,clues,online:now-seen<30000})),settings:isHost(r,p)?r.settings:{...r.settings,custom:''},phase:r.phase,turn:r.turn,active:active(r),maxTurns:r.order.length*r.settings.rounds,deadline:r.deadline,remaining:r.remaining,cardDeadline:r.cardDeadline,cardRemaining:r.cardRemaining,cardId:r.cardId,card:mine?r.card:null,buzz:r.buzz,hits:r.hits,skips:r.skips,fouls:r.fouls,rev:r.rev,serverNow:now}
}
// Process a request on a cloned row. The persistence layer uses CAS to prevent double scoring.
export function processRoom(r,req,now=Date.now()){
 const before=JSON.stringify(r);
 let p;
 if(req.action==='join'){if(r.phase==='closed')fail('Esta sala está cerrada.','CLOSED',410);p=joinRoom(r,req.name,req.token,now);r.rev++}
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
