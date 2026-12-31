import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
if(!process.env.NDC_LIVE_TEST)throw Error('Set NDC_LIVE_TEST=1 to create one disposable room on the live backend.');
const ctx={window:{}};vm.runInNewContext(fs.readFileSync('online-config.js','utf8'),ctx);const cfg=ctx.window.NDC_CONFIG;
const tokens=Array.from({length:5},()=>crypto.randomUUID());const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>chars[v%chars.length]).join('');
async function rpc(i,action,extra={},requestId=crypto.randomUUID()){
 const r=await fetch(cfg.endpoint,{method:'POST',headers:{apikey:cfg.key,'Content-Type':'application/json',Origin:'https://serxooooo.github.io'},body:JSON.stringify({code,token:tokens[i],action,requestId,...extra}),signal:AbortSignal.timeout(20000)});
 const body=await r.json();if(!r.ok||body.error){const e=new Error(action+' '+r.status+': '+body.error);e.code=body.code;throw e;}return body;
}
const deck=Array.from({length:55},(_,i)=>({word:'Test secreto '+i,ban:['pista','carta'],pack:'Clásico'}));let created=false;
try{
 const host=await rpc(0,'create',{name:'TEST Host'});created=true;
 const joins=await Promise.all(tokens.slice(1).map((_,i)=>rpc(i+1,'join',{name:'TEST '+(i+1)})));const ids=[host.me,...joins.map(j=>j.me)];const idx=id=>ids.indexOf(id);
 let state=await rpc(0,'state');assert.equal(state.players.length,5);const order=state.players.map(p=>p.id);console.log('PASS 5 sesiones concurrentes');
 await rpc(0,'config',{payload:{settings:{seconds:90,rounds:1,mode:'classic',packs:['Clásico'],answerMode:'free',referee:true}}});state=await rpc(0,'start',{payload:{deck}});
 const counters=ids.map(()=>({teller:0,referee:0,guesser:0}));const expected=Object.fromEntries(ids.map(x=>[x,0]));
 for(let t=0;t<5;t++){
  const a=idx(order[t]),j=idx(order[(t+1)%5]),g=idx(order[(t+2)%5]);assert.equal(state.active,ids[a]);assert.equal(state.referee,ids[j]);await rpc(a,'begin');
  const screens=await Promise.all(ids.map((_,i)=>rpc(i,'state')));for(let i=0;i<5;i++){const role=i===a?'teller':i===j?'referee':'guesser';assert.equal(screens[i].role,role);counters[i][role]++;assert.equal(!!screens[i].card,i===a||i===j);assert(!('deck' in screens[i]));assert(!JSON.stringify(screens[i]).includes(tokens[j]));}
  assert.deepEqual(screens[a].card,screens[j].card);const card=screens[j].cardId;
  if(t===0){await assert.rejects(rpc(a,'award',{payload:{cardId:card,id:ids[g]}}),/vigilante/);await assert.rejects(rpc(g,'foul',{payload:{cardId:card}}),/vigilante/);await assert.rejects(rpc(j,'award',{payload:{cardId:card,id:ids[j]}}),/adivinar/)}
  const rid=crypto.randomUUID();let s=await rpc(j,'award',{payload:{cardId:card,id:ids[g]}},rid);expected[ids[a]]++;expected[ids[g]]++;assert.equal(s.hits,1);
  if(t===0){s=await rpc(j,'award',{payload:{cardId:card,id:ids[g]}},rid);assert.equal(s.hits,1);await assert.rejects(rpc(j,'award',{payload:{cardId:card,id:ids[g]}}),/cambiado/);}
  s=await rpc(j,'foul',{payload:{cardId:s.cardId}});expected[ids[a]]--;assert.equal(s.fouls,1);s=await rpc(j,'skip',{payload:{cardId:s.cardId}});assert.equal(s.skips,1);
  if(t===0){await rpc(j,'pause');assert.equal((await rpc(g,'state')).phase,'paused');await rpc(j,'resume');console.log('PASS roles, privacidad, permisos, +1, sanción, pasar, pausa, reconexión e idempotencia');}
  await rpc(j,'end');state=await rpc(j,'next');for(const p of state.players)assert.equal(p.score,expected[p.id]);
 }
 assert.equal(state.phase,'finished');for(const c of counters)assert.deepEqual(c,{teller:1,referee:1,guesser:3});const finals=await Promise.all(ids.map((_,i)=>rpc(i,'state')));for(const s of finals){assert.equal(s.phase,'finished');assert.deepEqual(s.players.map(p=>p.score),state.players.map(p=>p.score))}console.log('PASS rotación completa equilibrada y clasificación compartida');
 await rpc(0,'lobby');await rpc(0,'config',{payload:{settings:{seconds:90,rounds:1,mode:'chaos',chaos:100,packs:['Clásico'],answerMode:'buzzer',referee:true}}});state=await rpc(0,'start',{payload:{deck}});const a=idx(state.active),j=idx(state.referee),g=ids.map((_,i)=>i).filter(i=>i!==a&&i!==j);const s=await rpc(a,'begin');let judge=await rpc(j,'state');const watchers=await Promise.all(g.map(i=>rpc(i,'state')));for(const w of watchers){assert.equal(w.card,null);assert.deepEqual(w.challenge,{type:s.card.modifier.type,rule:s.card.modifier.rule,mult:s.card.modifier.mult||1})}console.log('PASS desafíos públicos sin revelar la carta');
 // A lightning card might expire while testing; retry on the next card.
 for(let tries=0;tries<4;tries++){try{judge=await rpc(j,'state');await assert.rejects(rpc(j,'buzz',{payload:{cardId:judge.cardId}}),/pulsar/);const bs=await Promise.all(g.slice(0,2).map(i=>rpc(i,'buzz',{payload:{cardId:judge.cardId}})));assert.equal(bs[0].buzz,bs[1].buzz);const current=await rpc(j,'state');await rpc(j,'award',{payload:{cardId:current.cardId,id:current.buzz}});console.log('PASS pulsador simultáneo con vigilante');break}catch(e){if(e.code!=='STALE'||tries===3)throw e;}}
}catch(e){console.error(e);process.exitCode=1}
finally{if(created){try{await rpc(0,'close');console.log('PASS sala de pruebas cerrada')}catch(e){console.error('No se pudo cerrar sala de prueba',e.message);process.exitCode=1}}}
