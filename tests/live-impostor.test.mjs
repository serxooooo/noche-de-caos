import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
if(!process.env.NDC_LIVE_TEST)throw Error('Set NDC_LIVE_TEST=1 to create one disposable room on the live backend.');
const ctx={window:{}};vm.runInNewContext(fs.readFileSync('online-config.js','utf8'),ctx);const cfg=ctx.window.NDC_CONFIG;
const tokens=Array.from({length:5},()=>crypto.randomUUID());const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>chars[v%chars.length]).join('');
async function rpc(i,action,extra={}){
 const r=await fetch(cfg.endpoint,{method:'POST',headers:{apikey:cfg.key,'Content-Type':'application/json',Origin:'https://serxooooo.github.io'},body:JSON.stringify({code,token:tokens[i],action,requestId:crypto.randomUUID(),...extra}),signal:AbortSignal.timeout(20000)});
 const body=await r.json();if(!r.ok||body.error){const e=new Error(action+' '+r.status+': '+body.error);e.code=body.code;throw e;}return body
}
const words=Array.from({length:12},(_,i)=>({word:'Prueba'+i,pack:'Comida'}));let created=false;
const all=()=>Promise.all(tokens.map((_,i)=>rpc(i,'state')));
try{
 await rpc(0,'create',{name:'TEST Host'});created=true;
 await Promise.all(tokens.slice(1).map((_,i)=>rpc(i+1,'join',{name:'TEST '+(i+1)})));
 await rpc(0,'game',{payload:{game:'impostor'}});await rpc(0,'imp_config',{payload:{settings:{packs:['Comida']}}});
 let host=await rpc(0,'start',{payload:{words}});assert.equal(host.phase,'imp_clues');
 let states=await all();const spy=states.findIndex(s=>s.imp.isImpostor);
 assert.equal(states.filter(s=>s.imp.isImpostor).length,1);states.forEach((s,i)=>{assert.equal(s.imp.spies,null);assert.equal(!!s.imp.word,i!==spy)});
 console.log('PASS reparto secreto a cinco móviles');
 host=await rpc(0,'imp_more',{payload:{round:1}});assert.equal(host.imp.lap,2);
 host=await rpc(0,'imp_unmask',{payload:{round:1}});assert.equal(host.imp.spies.length,1);
 host=await rpc(0,'imp_next',{payload:{round:1}});assert.equal(host.imp.round,2);console.log('PASS otra vuelta, descubrir y siguiente palabra');
 await rpc(0,'lobby');await rpc(0,'imp_config',{payload:{settings:{packs:['Comida'],voting:true,rounds:1,lastChance:false}}});
 host=await rpc(0,'start',{payload:{words}});await Promise.all(tokens.map((_,i)=>rpc(i,'imp_ready',{payload:{round:1}})));
 await rpc(0,'imp_open_vote',{payload:{round:1}});states=await all();
 const target=states[states.findIndex(s=>s.imp.isImpostor)].me;
 await Promise.all(states.map((s,i)=>rpc(i,'imp_vote',{payload:{round:1,targets:[s.me===target?states[(i+1)%5].me:target]}})));
 host=await rpc(0,'state');assert.equal(host.phase,'imp_result');assert.deepEqual(host.imp.spies,[target]);
 host=await rpc(0,'imp_next',{payload:{round:1}});assert.equal(host.phase,'finished');console.log('PASS votación simultánea y puntos');
 await rpc(0,'lobby');await rpc(0,'game',{payload:{game:'boca'}});host=await rpc(0,'start',{payload:{deck:[{word:'Uno',ban:['a'],pack:'Clásico'}]}});assert.equal(host.phase,'ready');console.log('PASS cambio a Boca Cerrada en la misma sala');
}catch(e){console.error(e);process.exitCode=1}
finally{if(created){try{await rpc(0,'close');console.log('PASS sala de pruebas cerrada')}catch(e){console.error('No se pudo cerrar sala de prueba',e.message)}}}
