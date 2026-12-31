// El Impostor, authoritative state machine for shared rooms.
// Default (voting off): lobby -> imp_clues -> imp_result -> next word. The group talks and decides out loud.
// Voting on: lobby -> imp_reveal -> imp_clues -> imp_voting -> (imp_guess) -> imp_result -> finished.
// Who the impostors are, and the word, never leave the server before they should.

export const IMP_DEFAULT = Object.freeze({impostors:1,voting:false,rounds:3,debate:0,hint:true,lastChance:true,packs:['Comida','Animales','Objetos','Lugares'],custom:''});
export const IMP_PACKS = ['Comida','Animales','Objetos','Lugares','Profesiones','Fiesta','Sin filtro'];
export const MIN_PLAYERS = 3;

export function sanitizeImpostor(input={},h){
 const pick=(v,list,def)=>list.includes(+v)?+v:def;
 const packs=Array.isArray(input.packs)?[...new Set(input.packs.filter(p=>IMP_PACKS.includes(p)))]:[...IMP_DEFAULT.packs];
 const custom=h.text(input.custom,3000);
 if(!packs.length&&!custom)h.fail('Selecciona al menos una categoría o escribe tus palabras.');
 return {impostors:pick(input.impostors,[1,2],1),rounds:pick(input.rounds,[1,3,5,7],3),voting:input.voting===true,debate:pick(input.debate,[0,60,120,180],0),hint:input.hint!==false,lastChance:input.lastChance!==false,packs,custom};
}

function cleanWords(words,settings,h){
 if(!Array.isArray(words)||words.length>800)h.fail('La lista de palabras no es válida.');
 const seen=new Set(),out=[];
 for(const raw of words){
  if(!raw||typeof raw!=='object')continue;
  const word=h.text(raw.word,60),pack=h.text(raw.pack,30);
  if(!word||(!settings.packs.includes(pack)&&pack!=='Personalizado')||seen.has(word.toLowerCase()))continue;
  seen.add(word.toLowerCase());out.push({word,pack});
 }
 if(out.length<6)h.fail('Hacen falta al menos seis palabras distintas.');
 return out;
}

function deal(r,now,h){
 const s=r.impSettings,m=r.imp,here=r.players.filter(p=>!p.left);
 let fresh=m.words.filter(w=>!m.used.includes(w.word));
 if(!fresh.length){m.used=[];fresh=m.words}
 const chosen=fresh[h.rand(fresh.length)];
 m.used.push(chosen.word);
 m.word=chosen.word;m.pack=chosen.pack;
 m.spies=h.shuffle(here.map(p=>p.id)).slice(0,s.impostors);
 const start=h.rand(here.length);
 m.order=here.map((_,i)=>here[(start+i)%here.length].id);
 // Decoys for the impostor's last chance: same pack first.
 const same=h.shuffle(m.words.filter(w=>w.pack===chosen.pack&&w.word!==chosen.word));
 const other=h.shuffle(m.words.filter(w=>w.pack!==chosen.pack&&w.word!==chosen.word));
 m.options=h.shuffle([chosen.word,...[...same,...other].slice(0,5).map(w=>w.word)]);
 m.ready=[];m.votes={};m.guesses={};m.result=null;m.lap=1;
 r.deadline=null;
 if(s.voting)r.phase='imp_reveal';else startClues(r,now);
}

function startClues(r,now){
 r.phase='imp_clues';
 r.deadline=r.impSettings.voting&&r.impSettings.debate?now+r.impSettings.debate*1000:null;
}
function startVoting(r){r.phase='imp_voting';r.deadline=null}

// Accused: voted players that fit inside the N most voted. A tie on the cut-off saves everyone tied.
function tally(r){
 const m=r.imp,counts={};
 r.players.forEach(p=>counts[p.id]=0);
 Object.values(m.votes).forEach(list=>list.forEach(id=>{if(id in counts)counts[id]++}));
 const accused=Object.keys(counts).filter(id=>counts[id]>0&&Object.values(counts).filter(c=>c>=counts[id]).length<=m.spies.length);
 return {counts,accused};
}

function resolveVotes(r){
 const m=r.imp,{counts,accused}=tally(r);
 const caught=m.spies.filter(id=>accused.includes(id));
 m.result={counts,caught,gained:{}};
 if(r.impSettings.lastChance&&caught.length){r.phase='imp_guess';return}
 score(r);
}

function score(r){
 const m=r.imp,res=m.result,gain=(id,n)=>{const p=r.players.find(x=>x.id===id);if(!p)return;p.score+=n;res.gained[id]=(res.gained[id]||0)+n};
 for(const spy of m.spies){
  if(!res.caught.includes(spy))gain(spy,2);
  else if(m.guesses[spy]===m.word)gain(spy,1);
 }
 for(const [voter,list] of Object.entries(m.votes)){
  if(m.spies.includes(voter))continue;
  const hits=list.filter(id=>res.caught.includes(id)).length;
  if(hits)gain(voter,hits);
 }
 r.phase='imp_result';r.deadline=null;
}

export function normalizeImpostor(r,now){
 if(r.phase==='imp_clues'&&r.deadline&&now>=r.deadline){startVoting(r);return true}
 return false;
}

export function startImpostor(r,data,now,h){
 if(r.players.length<MIN_PLAYERS)h.fail('El impostor necesita al menos tres jugadores.');
 if(r.impSettings.impostors===2&&r.players.length<5)h.fail('Para dos impostores hacen falta al menos cinco jugadores.');
 const words=cleanWords(data.words,r.impSettings,h);
 r.players.forEach(p=>p.score=0);
 r.imp={round:1,words,used:[]};
 deal(r,now,h);
}

const left=(r,id)=>!!r.players.find(x=>x.id===id)?.left;
const allReady=r=>r.players.every(x=>x.left||r.imp.ready.includes(x.id));
const allVoted=r=>r.players.every(x=>x.left||r.imp.votes[x.id]);
const allGuessed=r=>r.imp.result.caught.every(id=>left(r,id)||r.imp.guesses[id]!==undefined);
export function impostorLeft(r,now){
 if(!r.imp)return;
 if(r.phase==='imp_reveal'&&allReady(r))startClues(r,now);
 else if(r.phase==='imp_voting'&&allVoted(r))resolveVotes(r);
 else if(r.phase==='imp_guess'&&allGuessed(r))score(r);
}

// Every round-specific action carries the round number so a delayed tap cannot affect the next one.
export function impostorAction(r,p,action,data,now,h){
 const m=r.imp;
 const phase=name=>{if(r.phase!==name)h.fail('Esta acción ya no está disponible.','STALE',409)};
 const hostOnly=()=>{if(r.host!==p.id)h.fail('Solo puede hacerlo el anfitrión.','FORBIDDEN',403)};
 if(!m||data.round!==m.round)h.fail('La ronda ha cambiado.','STALE',409);
 switch(action){
  case 'imp_ready':phase('imp_reveal');if(!m.ready.includes(p.id))m.ready.push(p.id);if(allReady(r))startClues(r,now);break;
  case 'imp_skip_ready':hostOnly();phase('imp_reveal');startClues(r,now);break;
  case 'imp_more':hostOnly();phase('imp_clues');m.lap++;startClues(r,now);break;
  case 'imp_unmask':hostOnly();phase('imp_clues');if(r.impSettings.voting)h.fail('Hay que votar primero.');m.result={counts:{},caught:[],gained:{}};r.phase='imp_result';break;
  case 'imp_open_vote':hostOnly();phase('imp_clues');if(!r.impSettings.voting)h.fail('La votación está desactivada.');startVoting(r);break;
  case 'imp_vote':{
   phase('imp_voting');
   if(m.votes[p.id])h.fail('Ya has votado.','STALE',409);
   const targets=Array.isArray(data.targets)?[...new Set(data.targets)]:[];
   if(targets.length!==m.spies.length||targets.some(id=>id===p.id||!r.players.some(x=>x.id===id)))h.fail(m.spies.length>1?'Elige a dos sospechosos.':'Elige a un sospechoso.');
   m.votes[p.id]=targets;
   if(allVoted(r))resolveVotes(r);
   break;
  }
  case 'imp_close_vote':hostOnly();phase('imp_voting');resolveVotes(r);break;
  case 'imp_guess':
   phase('imp_guess');
   if(!m.result.caught.includes(p.id)||m.guesses[p.id]!==undefined)h.fail('No puedes adivinar ahora.','FORBIDDEN',403);
   if(!m.options.includes(data.word))h.fail('Elige una de las palabras.');
   m.guesses[p.id]=data.word;
   if(allGuessed(r))score(r);
   break;
  case 'imp_skip_guess':hostOnly();phase('imp_guess');score(r);break;
  case 'imp_next':
   hostOnly();phase('imp_result');
   if(r.impSettings.voting&&m.round>=r.impSettings.rounds){r.phase='finished';break}
   m.round++;deal(r,now,h);break;
  default:h.fail('Acción desconocida.');
 }
}

export function impostorSnapshot(r,p){
 const m=r.imp;
 if(!m||!r.phase.startsWith('imp_')&&r.phase!=='finished')return null;
 const spy=m.spies.includes(p.id),open=r.phase==='imp_result'||r.phase==='finished';
 const caught=m.result?.caught||[];
 return {
  round:m.round,rounds:r.impSettings.rounds,voting:r.impSettings.voting,lap:m.lap,impostors:m.spies.length,order:m.order,
  isImpostor:spy,
  word:open||!spy?m.word:null,
  hint:spy&&r.impSettings.hint?m.pack:null,
  ready:m.ready,voted:Object.keys(m.votes),myVote:m.votes[p.id]||null,
  // While a caught impostor is guessing, the word stays off the screens that might be shown around.
  caught:r.phase==='imp_guess'||open?caught:[],
  options:r.phase==='imp_guess'&&caught.includes(p.id)&&m.guesses[p.id]===undefined?m.options:null,
  spies:open?m.spies:null,
  counts:open?m.result.counts:null,
  gained:open?m.result.gained:null,
  guesses:open?m.guesses:null
 };
}
