import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoom,processRoom,member,snapshot,normalize,GameError} from '../supabase/functions/ndc-rooms-v1/engine.mjs';
let time=100000;
const t=()=>crypto.randomUUID();
const deck=Array.from({length:50},(_,i)=>({word:'Carta '+i,ban:['pista','prohibida'],pack:'Clásico'}));
function fixture(answerMode='buzzer',rounds=1){
 const tokens=Array.from({length:5},t),r=createRoom('ABC234','Anfitrión',tokens[0],time);
 for(let i=1;i<5;i++)processRoom(r,{action:'join',name:'Persona '+i,token:tokens[i]},time);
 const call=(i,action,payload={},at=time,requestId=t())=>processRoom(r,{action,token:tokens[i],payload,requestId},at).value;
 call(0,'config',{settings:{seconds:30,rounds,mode:'classic',packs:['Clásico'],answerMode}});return {r,tokens,call}
}
test('five members, unique player IDs, host permissions and private tokens',()=>{
 const {r,tokens,call}=fixture();assert.equal(r.players.length,5);
 assert.equal(new Set(r.players.map(p=>p.id)).size,5);
 for(let i=0;i<5;i++)assert.equal(call(i,'state').me,r.players[i].id);
 assert(!JSON.stringify(call(1,'state')).includes(tokens[0]));
 assert.throws(()=>call(1,'config',{settings:{}}),/anfitrión/);
 assert.throws(()=>call(2,'kick',{id:r.players[1].id}),/anfitrión/);
 assert.throws(()=>processRoom(r,{action:'join',name:'Persona 1',token:t()},time),/nombre/);
 assert.throws(()=>processRoom(r,{action:'state',token:t()},time),/No estás/);
 assert.equal(processRoom(r,{action:'join',name:'Persona 1',token:tokens[1]},time).value.me,r.players[1].id);
 assert.equal(r.players.length,5)
});
test('start, hidden word, buzzer race and exactly-once scoring',()=>{
 const {r,call}=fixture();
 assert.throws(()=>call(1,'start',{deck}),/anfitrión/);
 call(0,'start',{deck});call(0,'begin');const cardId=r.cardId;
 assert(r.card.word);assert.equal(call(0,'state').card.word,r.card.word);
 for(let i=1;i<5;i++){const s=call(i,'state');assert.equal(s.card,null);assert(!('deck'in s));}
 assert.throws(()=>call(2,'skip',{cardId}),/explica/);
 assert.throws(()=>call(0,'buzz',{cardId}),/pulsar/);
 call(2,'buzz',{cardId});call(1,'buzz',{cardId});assert.equal(r.buzz,r.players[2].id);
 const req=t();const awarded=call(0,'award',{cardId,id:r.players[2].id},time,req);
 assert.equal(awarded.hits,1);assert.equal(r.players[0].score,1);assert.equal(r.players[2].score,1);assert.notEqual(r.cardId,cardId);assert.equal(r.buzz,null);
 call(0,'award',{cardId,id:r.players[2].id},time,req);assert.equal(r.players[0].score,1);
 assert.throws(()=>call(0,'award',{cardId,id:r.players[2].id}),/cambiado/);
 const second=call(0,'state').cardId;call(0,'skip',{cardId:second});assert.equal(r.skips,1);
 call(0,'foul',{cardId:r.cardId});assert.equal(r.fouls,1)
});
test('free-answer mode, pause/resume preserves countdown, expiry and rotation',()=>{
 const {r,call}=fixture('free',1);call(0,'start',{deck});call(0,'begin',{},time);
 assert.throws(()=>call(1,'buzz',{cardId:r.cardId}),/pulsar/);
 call(0,'pause',{},time+7000);assert.equal(r.remaining,23000);
 assert.equal(call(2,'state',{},time+100000).phase,'paused');
 call(0,'resume',{},time+100000);assert.equal(r.deadline,time+123000);
 assert.equal(call(2,'state',{},time+123000).phase,'summary');
 call(0,'next',{},time+123000);assert.equal(r.order[r.turn],r.players[1].id);
 const now=time+125000;call(1,'begin',{},now);assert.equal(call(0,'state',{},now).card,null);assert(call(1,'state',{},now).card);
 call(0,'end',{},now+1);call(0,'next',{},now+2);
 for(let i=2;i<5;i++){call(i,'begin',{},now+3);call(0,'end',{},now+4);call(0,'next',{},now+5);}
 assert.equal(r.phase,'finished');assert.equal(r.turn,5);
 call(0,'lobby');assert.equal(r.phase,'lobby');assert.equal(r.players.length,5)
});
test('timeout on card, double points, close, lobby kick',()=>{
 const {r,call,tokens}=fixture();
 call(0,'kick',{id:r.players[4].id});assert.equal(r.players.length,4);assert.throws(()=>processRoom(r,{action:'state',token:tokens[4]},time),/expulsado/);
 processRoom(r,{action:'join',token:tokens[4],name:'Nuevo'},time);
 call(0,'start',{deck});call(0,'begin');r.cardDeadline=time+1000;
 const old=r.cardId;assert(normalize(r,time+1001));assert.notEqual(r.cardId,old);assert.equal(r.skips,1);
 r.card.modifier={mult:2};call(0,'award',{cardId:r.cardId,id:r.players[1].id},time+1001);assert.equal(r.players[0].score,2);assert.equal(r.players[1].score,2);
 call(0,'adjust',{id:r.players[1].id,delta:-1});assert.equal(r.players[1].score,1);
 call(0,'close');assert.equal(call(2,'state').phase,'closed');assert.throws(()=>call(2,'buzz',{cardId:r.cardId}),/cerrada/);
});
test('parallel buzzer requests retry against the authoritative committed state',()=>{
 const {r,tokens,call}=fixture();call(0,'start',{deck});call(0,'begin');
 const a=structuredClone(r),b=structuredClone(r);const req1={action:'buzz',token:tokens[1],payload:{cardId:r.cardId},requestId:t()},req2={action:'buzz',token:tokens[2],payload:{cardId:r.cardId},requestId:t()};
 processRoom(a,req1,time);processRoom(b,req2,time);
 const winner=a;processRoom(winner,req2,time);assert.equal(winner.buzz,r.players[1].id);
 assert.notEqual(a.buzz,b.buzz)
});
test('room capacity, expired request, no hidden custom words',()=>{
 const {r,call}=fixture();call(0,'config',{settings:{...r.settings,custom:'secreto | prueba'}});
 assert.equal(call(1,'state').settings.custom,'');
 for(let i=0;r.players.length<30;i++)processRoom(r,{action:'join',token:t(),name:'Extra '+i},time);
 assert.throws(()=>processRoom(r,{action:'join',token:t(),name:'Uno más'},time),/llena/);
});

test('referee rotation: two rounds, permissions, one-touch awarding, fouls, and hidden cards',()=>{
 const {r,call}=fixture('free',2);call(0,'config',{settings:{...r.settings,referee:true}});call(0,'start',{deck});
 const counts=Array.from({length:5},()=>({teller:0,referee:0,guesser:0}));
 for(let turn=0;turn<10;turn++){
  const a=turn%5,j=(turn+1)%5,g=(turn+2)%5;
  call(a,'begin');let states=Array.from({length:5},(_,i)=>call(i,'state'));
  for(let i=0;i<5;i++){const expected=i===a?'teller':i===j?'referee':'guesser';assert.equal(states[i].role,expected);counts[i][expected]++;assert.equal(!!states[i].card,i===a||i===j);assert.equal(states[i].referee,r.players[j].id);assert(!('deck' in states[i]));}
  assert.deepEqual(states[a].card,states[j].card);
  let cardId=r.cardId;assert.throws(()=>call(a,'award',{cardId,id:r.players[g].id}),/vigilante/);assert.throws(()=>call(g,'foul',{cardId}),/vigilante/);assert.throws(()=>call(j,'award',{cardId,id:r.players[j].id}),/adivinar/);assert.throws(()=>call(j,'award',{cardId,id:r.players[a].id}),/adivinar/);
  const before=r.players.map(p=>p.score);const rid=t();r.card.modifier={mult:2};call(j,'award',{cardId,id:r.players[g].id},time,rid);call(j,'award',{cardId,id:r.players[g].id},time,rid);assert.equal(r.players[a].score,before[a]+2);assert.equal(r.players[g].score,before[g]+2);assert.equal(r.players[j].score,before[j]);assert.throws(()=>call(j,'foul',{cardId}),/cambiado/);
  call(j,'foul',{cardId:r.cardId});assert.equal(r.players[a].score,before[a]+1);call(j,'skip',{cardId:r.cardId});assert.equal(r.fouls,1);assert.equal(r.skips,1);call(j,'pause');assert.equal(call(g,'state').phase,'paused');call(j,'resume');call(j,'end');call(j,'next');
 }
 assert.equal(r.phase,'finished');for(const c of counts)assert.deepEqual(c,{teller:2,referee:2,guesser:6});assert.deepEqual(r.players.map(p=>p.score),[6,6,6,6,6]);assert.equal(call(1,'state').role,null);
});
test('referee buzzer honors priority; referee can sanction from zero; minimum players',()=>{
 const {r,call}=fixture('buzzer');call(0,'config',{settings:{...r.settings,referee:true}});call(0,'kick',{id:r.players[4].id});call(0,'kick',{id:r.players[3].id});call(0,'kick',{id:r.players[2].id});assert.throws(()=>call(0,'start',{deck}),/tres/);
 const other=t();processRoom(r,{action:'join',token:other,name:'Tercero'},time);call(0,'start',{deck});call(0,'begin');let id=r.cardId;
 assert.throws(()=>call(1,'buzz',{cardId:id}),/pulsar/);assert.throws(()=>call(1,'award',{cardId:id,id:r.players[2].id}),/pulsador/);
 call(1,'foul',{cardId:id});assert.equal(r.players[0].score,-1);id=r.cardId;
 processRoom(r,{action:'buzz',token:other,requestId:t(),payload:{cardId:id}},time);call(1,'award',{cardId:id,id:r.buzz});assert.equal(r.players[0].score,0);assert.equal(r.players[2].score,1);
});

test('public challenge shows rule but not target or forbidden words to guessers',()=>{
 const {r,call}=fixture('free');call(0,'config',{settings:{...r.settings,referee:true}});call(0,'start',{deck});call(0,'begin');r.card.modifier={type:'Baile',rule:'Solo puedes bailar.',mime:true,mult:2};
 const g=call(2,'state');assert.equal(g.card,null);assert.deepEqual(g.challenge,{type:'Baile',rule:'Solo puedes bailar.',mult:2});assert(!JSON.stringify(g).includes(r.card.word));assert.equal(call(1,'state').card.word,r.card.word);
});
