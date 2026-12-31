import test from 'node:test';import assert from 'node:assert/strict';
import {createRoom,processRoom} from '../supabase/functions/ndc-rooms-v1/engine.mjs';

function party(n){
 const t=Array.from({length:n},()=>crypto.randomUUID()),r=createRoom('ABCDEF','P0',t[0],1000);
 const call=(i,action,payload,at=1000)=>processRoom(r,{action,token:t[i],name:'P'+i,requestId:crypto.randomUUID(),payload},at).value;
 for(let i=1;i<n;i++)call(i,'join');
 call(0,'game',{game:'rondas'});
 return {r,t,call,seat:id=>r.players.findIndex(p=>p.id===id)};
}
const write=(call,r,n)=>{for(let i=0;i<n;i++)call(i,'rd_submit',{id:r.rd.id,words:[0,1,2,3].map(k=>'P'+i+' personaje '+k)})};

test('five players: two teams of 3 and 2, three rounds over the same deck, teams alternate turns',()=>{
 const {r,call,seat}=party(5);call(0,'start',{seconds:30,per:4});
 assert.deepEqual([0,1].map(t=>Object.values(r.rd.teams).filter(x=>x===t).length).sort(),[2,3]);
 write(call,r,5);call(0,'rd_go',{id:r.rd.id});
 assert.equal(r.rd.cards.length,20);
 const rounds=new Set();let guard=0,last=null;
 while(r.phase!=='rd_end'&&guard++<50){
  const d=r.rd,who=seat(d.describer),base={id:d.id,turn:d.turn};
  assert.equal(r.rd.teams[d.describer],d.team);if(last!==null)assert.notEqual(d.team,last);last=d.team;
  call(who,'rd_begin',base);
  for(let i=0;i<5;i++)assert.equal(!!call(i,'state').rd.card,i===who);
  if(d.round===1)assert.throws(()=>call(who,'rd_pass',{...base,card:d.deck[0]}),/no se puede pasar/);
  else{const first=d.deck[0];call(who,'rd_pass',{...base,card:first});if(d.deck.length>1)assert.notEqual(d.deck[0],first)}
  rounds.add(d.round);
  for(let k=0;k<7&&r.phase==='rd_playing';k++)call(who,'rd_hit',{...base,card:r.rd.deck[0]});
  if(r.phase==='rd_playing')call(who,'rd_end',base);
  call(who,'rd_next',base);
 }
 assert.equal(r.phase,'rd_end');assert.equal(rounds.size,3);
 assert.equal(r.rd.scores.flat().reduce((a,b)=>a+b,0),60);
});

test('time runs out, mistakes can be undone and leaving never blocks',()=>{
 const {r,call,seat}=party(4);call(0,'start',{seconds:30,per:4});write(call,r,4);call(0,'rd_go',{id:r.rd.id});
 let d=r.rd;const who=seat(d.describer),base={id:d.id,turn:d.turn};
 call(who,'rd_begin',base);const card=d.deck[0];call(who,'rd_hit',{...base,card});
 assert.equal(call(0,'state',undefined,31500).phase,'rd_playing');
 assert.equal(call(0,'state',undefined,32100).phase,'rd_summary');
 let s=call(0,'rd_toggle',{...base,card},32200);assert.equal(s.rd.got,0);assert.equal(s.rd.left,16);
 call(0,'rd_next',base,32300);d=r.rd;
 if(!seat(d.describer)){const b={id:d.id,turn:d.turn};call(0,'rd_begin',b,32350);call(0,'rd_end',b,32360);call(0,'rd_next',b,32370);d=r.rd}
 const out=seat(d.describer);
 call(out,'leave',undefined,32400);
 assert.notEqual(r.rd.describer,r.players[out].id);
});
