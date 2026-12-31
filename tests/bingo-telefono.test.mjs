import test from 'node:test';import assert from 'node:assert/strict';
import {createRoom,processRoom,syncBingo} from '../supabase/functions/ndc-rooms-v1/engine.mjs';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {matches} from '../supabase/functions/ndc-rooms-v1/bingo.mjs';
const now=1_000_000;
function room(n=4){
 const tokens=[crypto.randomUUID()];const r=createRoom('ABCDEF','P0',tokens[0],now);
 const join=name=>{const t=crypto.randomUUID();tokens.push(t);processRoom(r,{action:'join',token:t,name},now);return tokens.length-1};
 for(let i=1;i<n;i++)join('P'+i);
 const call=(i,action,payload={})=>processRoom(r,{action,token:tokens[i],payload,requestId:crypto.randomUUID()},now).value;
 return {r,tokens,call,join};
}
const songs=Array.from({length:24},(_,i)=>({t:'Canción '+i,a:'Artista '+i}));

test('bingo: numbered private cards, manual and automatic marking, late arrivals',()=>{
 const {r,call,join}=room();
 assert.throws(()=>call(1,'bingo_start',{songs}),/anfitrión/);
 assert.throws(()=>call(0,'bingo_start',{songs:songs.slice(0,10),size:12}),/24/);
 let host=call(0,'bingo_start',{songs,size:12});
 assert.deepEqual(host.bingo.board.map(x=>x.number).sort(),[1,2,3,4]);
 assert.equal(host.bingo.card.length,12);assert.equal(host.bingo.songs.length,24);
 assert.equal(call(1,'state').bingo.songs,null);
 call(0,'bingo_mark',{i:0});assert.equal(call(1,'state').bingo.count,1);
 syncBingo(r,[{name:'cancion 1 - Remastered 2011',artist:'ARTISTA 1'},{name:'Otra',artist:'x'}],now);
 assert.equal(call(0,'state').bingo.count,2);
 call(0,'bingo_mark',{i:1});syncBingo(r,[{name:'Canción 1',artist:'Artista 1'}],now);
 assert.equal(call(0,'state').bingo.count,1,'a song unmarked by the host stays unmarked');
 call(0,'game',{game:'impostor'});call(0,'start',{words:Array.from({length:8},(_,i)=>({word:'w'+i,pack:'Comida'}))});
 const late=join('Tarde');let s=call(late,'state');
 assert.equal(s.waiting,true);assert.equal(s.number,5);assert.equal(s.bingo.card.length,12);assert.equal(s.imp,null);
 assert.throws(()=>call(late,'imp_ready',{round:1}),/siguiente partida/);
 s=call(0,'lobby');assert.equal(s.players.length,5);assert.equal(s.bingo.card.length,12,'bingo survives game changes');
 songs.forEach((_,i)=>{if(i!==0)call(0,'bingo_mark',{i})});
 s=call(0,'state');assert.equal(s.bingo.fulls.length,5);assert.equal(s.bingo.lines.length,5);
});

test('bingo: a 6-song card is 3x3 with one covered square per row',()=>{
 const {call}=room(5);
 let s=call(0,'bingo_start',{songs:songs.slice(0,18),size:6});
 assert.equal(s.bingo.card.length,9);
 for(let row=0;row<3;row++)assert.equal(s.bingo.card.slice(row*3,row*3+3).filter(x=>x===null).length,1);
 assert.equal(s.bingo.card.findIndex(x=>x===null)<3,true);
 const index=x=>songs.findIndex(y=>y.t===x.t);
 s.bingo.card.slice(0,3).filter(Boolean).forEach(x=>s=call(0,'bingo_mark',{i:index(x)}));
 assert.equal(s.bingo.lines.includes('P0'),true);assert.equal(s.bingo.board.find(x=>x.name==='P0').hits,2);
 assert.equal(s.bingo.card.filter(x=>x?.now).length,1,'the last marked song is the one playing');
 s.bingo.card.slice(3).filter(Boolean).forEach(x=>s=call(0,'bingo_mark',{i:index(x)}));
 assert.equal(s.bingo.fulls.includes('P0'),true);
});

test('matching needs the same title and main artist',()=>{
 const song={t:'La Bicicleta',a:'Carlos Vives, Shakira'};
 assert(matches(song,{name:'La Bicicleta',artist:'Carlos Vives'}));
 assert(!matches(song,{name:'La Bicicleta',artist:'Otro'}));
});

test('seat recovery with a one-time code',()=>{
 const {r,call}=room(3);const before=call(1,'state');
 assert.throws(()=>call(1,'reseat',{id:before.me}),/anfitrión/);
 const {claim}=call(0,'reseat',{id:before.me});assert.equal(call(2,'state').claim,null);
 const t=crypto.randomUUID();
 const after=processRoom(r,{action:'claim',token:t,claim:claim.code},now).value;
 assert.equal(after.me,before.me);assert.throws(()=>call(1,'state'),/No estás/);
 assert.throws(()=>processRoom(r,{action:'claim',token:crypto.randomUUID(),claim:claim.code},now),/ya no sirve/);
});

test('teléfono dibujado: full chain, privacy, skip and reveal',()=>{
 const {call}=room(4);call(0,'game',{game:'telefono'});let s=call(0,'start');
 assert.equal(s.phase,'tel_write');const id=s.tel.id,draw=[{c:0,w:1,p:[1,2,3,4]}];
 for(let i=0;i<4;i++)s=call(i,'tel_submit',{id,step:0,text:'frase '+i});
 assert.equal(s.phase,'tel_draw');
 const prompts=[0,1,2,3].map(i=>call(i,'state').tel.prompt.text);
 assert.equal(new Set(prompts).size,4);prompts.forEach((p,i)=>assert.notEqual(p,'frase '+i));
 assert.throws(()=>call(0,'tel_submit',{id,step:1,draw:[{p:[999,0]}]}),/no válido/);
 for(let i=0;i<4;i++)s=call(i,'tel_submit',{id,step:1,draw});
 assert.equal(s.phase,'tel_guess');assert.deepEqual(s.tel.prompt.draw,draw);
 call(0,'tel_submit',{id,step:2,text:'x'});s=call(0,'tel_skip',{id,step:2});assert.equal(s.phase,'tel_draw');
 s=call(0,'tel_skip',{id,step:3});assert.equal(s.phase,'tel_show');assert.equal(s.tel.items.length,1);
 for(let k=0;k<30;k++)s=call(0,'tel_next',{id,album:s.tel.album,shown:s.tel.shown});
 assert.equal(s.tel.album,3);assert.equal(s.tel.items.length,4);
});

test('ListenBrainz: the phone reports only what played since the bingo started',async()=>{
 const window={};vm.runInNewContext(readFileSync(new URL('../bingo-online.js',import.meta.url),'utf8'),{window,localStorage:{getItem:()=>null},AbortSignal,clearTimeout,setTimeout});
 const listen=(name,at)=>({listened_at:at,track_metadata:{track_name:name,artist_name:'A'}});
 const reply=listens=>({ok:true,status:200,json:async()=>({payload:{listens}})});
 const get=async url=>reply(url.includes('playing-now')?[listen('Ahora')]:[listen('Nueva',2000),listen('Vieja',10)]);
 let got;await window.NDCBingo.listen({listener:'x',round:1_000_000},async d=>{got=d;return true},get);
 assert.equal(got.tracks.map(t=>t.name).join(),'Nueva,Ahora');assert.equal(got.playing.name,'Ahora');
});

test('what a phone heard marks the card, only for the bingo in progress',()=>{
 const host=crypto.randomUUID(),room=createRoom('ABCDEF','Ana',host,1000);
 const send=(action,payload)=>processRoom(room,{action,token:host,requestId:crypto.randomUUID(),payload},5000).value;
 const songs=Array.from({length:12},(_,i)=>({t:'Tema '+i,a:'Grupo'}));
 let s=send('bingo_start',{songs,size:6,listener:'x'});
 assert.throws(()=>send('bingo_heard',{round:1,tracks:[]}),/No hay bingo/);
 s=send('bingo_heard',{round:s.bingo.round,tracks:[{name:'Tema 3',artist:'Grupo'}],playing:{name:'Tema 3',artist:'Grupo'}});
 assert.equal(s.bingo.count,1);assert.equal(s.bingo.recent[0].t,'Tema 3');
});
