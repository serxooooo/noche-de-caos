import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoom,processRoom} from '../supabase/functions/ndc-rooms-v1/engine.mjs';
const t=()=>crypto.randomUUID();
const words=Array.from({length:12},(_,i)=>({word:'Palabra'+i,pack:'Comida'}));
const NOW=100000;
function fixture(count=5,settings={}){
 const tokens=Array.from({length:count},t),r=createRoom('ABC234','Host',tokens[0],NOW);
 for(let i=1;i<count;i++)processRoom(r,{action:'join',name:'P'+i,token:tokens[i]},NOW);
 const call=(i,action,payload={},at=NOW)=>processRoom(r,{action,token:tokens[i],payload,requestId:t()},at).value;
 call(0,'game',{game:'impostor'});call(0,'imp_config',{settings:{packs:['Comida'],voting:true,rounds:3,...settings}});
 const act=(i,action,data={},at=NOW)=>call(i,action,{round:r.imp.round,...data},at);
 const spies=()=>r.imp.spies.map(id=>r.players.findIndex(p=>p.id===id));
 return {r,tokens,call,act,spies};
}
const vote=(f,choose)=>f.r.players.forEach((_,i)=>f.act(i,'imp_vote',{targets:choose(i)}));
const othersThan=(f,i,list)=>[...list,...f.r.players.map(p=>p.id)].filter((id,j,a)=>id!==f.r.players[i].id&&a.indexOf(id)===j).slice(0,f.r.imp.spies.length);

test('only the host picks the game and settings; needs three players, five for two impostors',()=>{
 const f=fixture(2);assert.throws(()=>f.call(1,'game',{game:'boca'}),/anfitrión/);assert.throws(()=>f.call(0,'start',{words}),/tres/);
 assert.throws(()=>fixture(4,{impostors:2}).call(0,'start',{words}),/cinco/);
 const g=fixture(3,{custom:'secreto'});assert.equal(g.call(1,'state').impSettings.custom,'');assert.equal(g.call(1,'state').game,'impostor');
});
test('impostor never receives the word or the identity of others before the result',()=>{
 const f=fixture(5);f.call(0,'start',{words});const [spy]=f.spies();
 f.r.players.forEach((_,i)=>{const s=f.call(i,'state');assert.equal(s.imp.spies,null);assert.equal(s.imp.isImpostor,i===spy);assert.equal(s.imp.word,i===spy?null:f.r.imp.word);if(i===spy)assert(!JSON.stringify(s).includes(f.r.imp.word));assert(!JSON.stringify(s).includes('"words"'))});
 assert.equal(f.call(spy,'state').imp.hint,'Comida');
});
test('full round: ready, debate timer, secret vote, last chance and scoring',()=>{
 const f=fixture(5,{debate:60});f.call(0,'start',{words});const [spy]=f.spies(),spyId=f.r.players[spy].id;
 for(let i=0;i<5;i++)f.act(i,'imp_ready');assert.equal(f.r.phase,'imp_clues');
 assert.equal(f.call(1,'state',{},NOW+60001).phase,'imp_voting');
 assert.throws(()=>f.act(0,'imp_vote',{targets:[f.r.players[0].id]},NOW+60001),/sospechoso/);
 vote(f,i=>othersThan(f,i,[spyId]));assert.equal(f.r.phase,'imp_guess');
 const civil=(spy+1)%5,seen=f.call(civil,'state');assert.equal(seen.imp.options,null);assert.equal(seen.imp.spies,null);
 assert.throws(()=>f.act(civil,'imp_guess',{word:f.r.imp.word}),/adivinar/);
 assert(f.call(spy,'state').imp.options.includes(f.r.imp.word));
 f.act(spy,'imp_guess',{word:f.r.imp.word});assert.equal(f.r.phase,'imp_result');
 assert.deepEqual(f.r.players.map(p=>p.score),[0,1,2,3,4].map(()=>1));
 const old=f.r.imp.round,word=f.r.imp.word;f.act(0,'imp_next');assert.equal(f.r.phase,'imp_reveal');assert.notEqual(f.r.imp.word,word);
 assert.throws(()=>f.call(0,'imp_ready',{round:old}),/ronda/);
});
test('tie saves the impostor (+2); host can close an incomplete vote and finish the match',()=>{
 const f=fixture(4,{rounds:1,lastChance:false});f.call(0,'start',{words});const [spy]=f.spies();
 f.act(0,'imp_skip_ready');f.act(0,'imp_open_vote');assert.throws(()=>f.act(1,'imp_close_vote'),/anfitrión/);
 f.act(0,'imp_close_vote');assert.equal(f.r.phase,'imp_result');assert.equal(f.r.players[spy].score,2);
 f.act(0,'imp_next');assert.equal(f.r.phase,'finished');assert(f.call(1,'state').imp.spies);
 f.call(0,'lobby');assert.equal(f.r.imp,null);f.call(0,'game',{game:'boca'});
 f.call(0,'start',{deck:[{word:'Uno',ban:['a'],pack:'Clásico'}]});assert.equal(f.r.phase,'ready');
});
test('two impostors: catching both pays each correct pick',()=>{
 const f=fixture(6,{impostors:2,lastChance:false});f.call(0,'start',{words});const ids=f.r.imp.spies;
 f.act(0,'imp_skip_ready');f.act(0,'imp_open_vote');vote(f,i=>othersThan(f,i,ids));
 assert.equal(f.r.phase,'imp_result');assert.equal(f.r.imp.result.caught.length,2);
 f.r.players.forEach(p=>assert.equal(p.score,ids.includes(p.id)?0:2));
});
test('default mode is just a guide: laps, unmask, next word without end',()=>{
 const f=fixture(4,{voting:false,debate:60});f.call(0,'start',{words});assert.equal(f.r.phase,'imp_clues');assert.equal(f.r.deadline,null);
 assert.throws(()=>f.act(1,'imp_more'),/anfitrión/);f.act(0,'imp_more');assert.equal(f.call(1,'state').imp.lap,2);assert.equal(f.call(1,'state').imp.spies,null);
 assert.throws(()=>f.act(0,'imp_open_vote'),/desactivada/);
 for(let i=0;i<5;i++){f.act(0,'imp_unmask');assert(f.call(1,'state').imp.spies);assert(f.r.players.every(p=>p.score===0));f.act(0,'imp_next');assert.equal(f.r.phase,'imp_clues');assert.equal(f.r.imp.lap,1)}
});
