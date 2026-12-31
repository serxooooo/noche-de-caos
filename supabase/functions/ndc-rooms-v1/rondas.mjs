// Tres rondas: everyone writes characters, two teams guess the same deck three times.
// 1: describe (no passing). 2: a single word. 3: gestures only.

export const RD_MIN = 4;
export const RD_SECONDS = [30,45,60];
export const RD_PER = [4,5,6];
const MIN_CARDS = 8;
const GRACE = 1000; // a swipe made on the last second still has time to arrive

const here=(r,team)=>r.players.filter(p=>!p.left&&r.rd.teams[p.id]===team).map(p=>p.id);
const present=r=>r.players.filter(p=>!p.left);

function deal(r,h){
 const ids=h.shuffle(r.players.map(p=>p.id));
 r.rd.teams={};ids.forEach((id,i)=>r.rd.teams[id]=i%2);
}

export function startRondas(r,data,h){
 if(present(r).length<RD_MIN)h.fail('Tres rondas necesita al menos cuatro jugadores.');
 r.rd={id:(r.rev||0)+1,seconds:RD_SECONDS.includes(data.seconds)?data.seconds:30,per:RD_PER.includes(data.per)?data.per:5,
  words:{},teams:{},cards:[],deck:[],turnCards:[],round:1,turn:0,team:0,played:[0,0],scores:[[0,0,0],[0,0,0]],describer:null};
 deal(r,h);
 r.phase='rd_write';r.deadline=null;
}

// Teams alternate turns. One describes (rotating) and the rest of that team guesses.
function pick(r){
 const d=r.rd;
 if(!here(r,d.team).length)d.team=1-d.team;
 const m=here(r,d.team);
 d.describer=m.length?m[d.played[d.team]%m.length]:null;
}

function summary(r){r.phase='rd_summary';r.deadline=null}

export function normalizeRondas(r,now){
 if(r.phase!=='rd_playing'||!r.deadline||now<r.deadline+GRACE)return false;
 summary(r);return true;
}

export function rondasLeft(r){
 const d=r.rd;
 if(!d)return;
 const gone=id=>!!r.players.find(x=>x.id===id)?.left;
 if(r.phase==='rd_ready'&&gone(d.describer))pick(r);
 if(r.phase==='rd_playing'&&gone(d.describer))summary(r);
}

export function rondasAction(r,p,action,data,h,now){
 const d=r.rd;
 if(!d||data.id!==d.id)h.fail('La partida ha cambiado.','STALE',409);
 const phase=(...names)=>{if(!names.includes(r.phase))h.fail('Esta acción ya no está disponible.','STALE',409)};
 const hostOnly=()=>{if(r.host!==p.id)h.fail('Solo puede hacerlo el anfitrión.','FORBIDDEN',403)};
 const narrator=(hostToo)=>{if(d.describer!==p.id&&!(hostToo&&r.host===p.id))h.fail('No es tu turno.','FORBIDDEN',403)};
 const sameTurn=()=>{if(data.turn!==d.turn)h.fail('Ese turno ya ha terminado.','STALE',409)};
 const score=n=>{d.scores[d.team][d.round-1]+=n};
 switch(action){
  case 'rd_submit':{
   phase('rd_write');
   const words=Array.isArray(data.words)?data.words.slice(0,d.per).map(w=>h.text(w,40)).filter(Boolean):[];
   if(words.length!==d.per)h.fail('Escribe los '+d.per+' personajes.');
   d.words[p.id]=words;break;
  }
  case 'rd_team':hostOnly();phase('rd_write');if(!(data.player in d.teams))h.fail('Jugador no encontrado.');d.teams[data.player]=1-d.teams[data.player];break;
  case 'rd_shuffle':hostOnly();phase('rd_write');deal(r,h);break;
  case 'rd_go':{
   hostOnly();phase('rd_write');
   if(here(r,0).length<2||here(r,1).length<2)h.fail('Cada equipo necesita al menos dos jugadores.');
   const seen=new Set();
   d.cards=Object.values(d.words).flat().filter(w=>{const k=w.toLowerCase();if(seen.has(k))return false;seen.add(k);return true});
   if(d.cards.length<MIN_CARDS)h.fail('Faltan personajes: hacen falta al menos '+MIN_CARDS+'.');
   d.deck=d.cards.map((_,i)=>i);d.team=h.rand(2);pick(r);r.phase='rd_ready';break;
  }
  case 'rd_begin':narrator(true);phase('rd_ready');sameTurn();d.deck=h.shuffle(d.deck);d.turnCards=[];r.phase='rd_playing';r.deadline=now+d.seconds*1000;break;
  case 'rd_hit':case 'rd_pass':{
   narrator(false);phase('rd_playing');sameTurn();
   if(data.card!==d.deck[0])h.fail('La carta ha cambiado.','STALE',409);
   if(action==='rd_pass'){if(d.round===1)h.fail('En la primera ronda no se puede pasar.');d.deck.push(d.deck.shift());break}
   d.turnCards.push({i:d.deck.shift(),ok:true});score(1);
   if(!d.deck.length)summary(r);
   break;
  }
  case 'rd_end':narrator(true);phase('rd_playing');sameTurn();summary(r);break;
  // A swipe by mistake can be corrected before moving on.
  case 'rd_toggle':{
   narrator(true);phase('rd_summary');sameTurn();
   const c=d.turnCards.find(x=>x.i===data.card);if(!c)h.fail('Esa carta no es de este turno.');
   c.ok=!c.ok;score(c.ok?1:-1);
   if(c.ok)d.deck=d.deck.filter(i=>i!==c.i);else d.deck.push(c.i);
   break;
  }
  case 'rd_next':{
   narrator(true);phase('rd_summary');sameTurn();
   if(!d.deck.length){
    if(d.round===3){r.phase='rd_end';break}
    d.round++;d.deck=d.cards.map((_,i)=>i);
   }
   d.played[d.team]++;d.team=1-d.team;d.turn++;d.turnCards=[];pick(r);r.phase='rd_ready';break;
  }
  default:h.fail('Acción desconocida.');
 }
}

export function rondasSnapshot(r,p){
 const d=r.rd;
 if(!d||!r.phase.startsWith('rd_'))return null;
 const playing=r.phase==='rd_playing',top=d.deck[0];
 return {
  id:d.id,seconds:d.seconds,per:d.per,round:d.round,turn:d.turn,team:d.team,teams:d.teams,
  describer:d.describer,left:d.deck.length,total:d.cards.length,scores:d.scores,
  mine:d.words[p.id]||null,submitted:Object.keys(d.words),
  // Only the phone of whoever is describing ever receives the card.
  card:playing&&d.describer===p.id?{i:top,text:d.cards[top]}:null,
  got:d.turnCards.filter(c=>c.ok).length,
  turnCards:r.phase==='rd_summary'?d.turnCards.map(c=>({i:c.i,ok:c.ok,text:d.cards[c.i]})):null
 };
}
