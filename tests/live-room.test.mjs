import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
if(!process.env.NDC_LIVE_TEST)throw Error('Set NDC_LIVE_TEST=1 to create one disposable room on the live backend.');
const ctx={window:{}};vm.runInNewContext(fs.readFileSync('online-config.js','utf8'),ctx);const cfg=ctx.window.NDC_CONFIG;
const tokens=Array.from({length:5},()=>crypto.randomUUID());const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>chars[v%chars.length]).join('');
async function rpc(i,action,extra={},requestId=crypto.randomUUID()){
 const r=await fetch(cfg.endpoint,{method:'POST',headers:{apikey:cfg.key,'Content-Type':'application/json',Origin:'https://serxooooo.github.io'},body:JSON.stringify({code,token:tokens[i],action,requestId,...extra}),signal:AbortSignal.timeout(20000)});
 const body=await r.json();if(!r.ok||body.error){const e=new Error(action+' '+r.status+': '+body.error);e.code=body.code;throw e;}return body
}
const deck=Array.from({length:40},(_,i)=>({word:'Test '+i,ban:['pista','carta'],pack:'Clásico'}));let created=false;
try{
 let host=await rpc(0,'create',{name:'TEST Host'});created=true;assert.equal(host.phase,'lobby');console.log('PASS sala nueva, anfitrión');
 const joined=await Promise.all(tokens.slice(1).map((_,i)=>rpc(i+1,'join',{name:'TEST '+(i+1)})));
 host=await rpc(0,'state');assert.equal(host.players.length,5);assert.equal(new Set(joined.map(x=>x.me)).size,4);console.log('PASS cinco móviles (4 conexiones concurrentes)');
 await assert.rejects(rpc(1,'config',{payload:{settings:{seconds:30}}}),/anfitrión/);
 host=await rpc(0,'config',{payload:{settings:{seconds:30,rounds:1,mode:'classic',packs:['Clásico'],answerMode:'buzzer'}}});
 host=await rpc(0,'start',{payload:{deck}});assert.equal(host.maxTurns,5);
 host=await rpc(0,'begin');assert(host.card?.word);assert.equal(host.phase,'playing');
 const otherStates=await Promise.all(tokens.slice(1).map((_,i)=>rpc(i+1,'state')));
 for(const s of otherStates){assert.equal(s.card,null);assert(!('deck'in s));assert.equal(s.cardId,host.cardId);assert(!JSON.stringify(s).includes(tokens[0]))}
 console.log('PASS palabra secreta y permisos');
 const results=await Promise.all([rpc(1,'buzz',{payload:{cardId:host.cardId}}),rpc(2,'buzz',{payload:{cardId:host.cardId}})]);
 let s=await rpc(0,'state');assert(s.buzz);assert([joined[0].me,joined[1].me].includes(s.buzz));assert.equal(results[0].buzz,results[1].buzz);
 const old=s.cardId,id=crypto.randomUUID(),target=s.buzz;
 s=await rpc(0,'award',{payload:{cardId:old,id:target}},id);assert.equal(s.hits,1);
 s=await rpc(0,'award',{payload:{cardId:old,id:target}},id);assert.equal(s.hits,1);assert.equal(s.players.find(p=>p.id===target).score,1);
 console.log('PASS pulsador concurrente y acierto sin duplicación');
 s=await rpc(0,'pause');assert.equal(s.phase,'paused');assert(s.remaining>0);
 const reconnected=await rpc(3,'state');assert.equal(reconnected.me,joined[2].me);assert.equal(reconnected.phase,'paused');s=await rpc(0,'resume');assert.equal(s.phase,'playing');
 console.log('PASS pausa, reanudación, reconexión');
 await rpc(0,'end');s=await rpc(0,'next');
 // Concurrent joins arrive in any order, so follow the room's own order.
 for(let t=1;t<5;t++){const i=joined.findIndex(x=>x.me===s.players[t].id)+1;assert.equal(s.active,s.players[t].id);await rpc(i,'begin');await rpc(0,'end');s=await rpc(0,'next')}
 assert.equal(s.phase,'finished');assert.equal(s.turn,5);console.log('PASS rotación completa / clasificación final');
 await rpc(0,'adjust',{payload:{id:target,delta:1}});s=await rpc(0,'state');assert.equal(s.players.find(p=>p.id===target).score,2);
 console.log('PASS corrección del anfitrión');
}catch(e){console.error(e);process.exitCode=1}
finally{if(created){try{await rpc(0,'close');console.log('PASS sala de pruebas cerrada')}catch(e){console.error('No se pudo cerrar sala de prueba',e.message)}}}
