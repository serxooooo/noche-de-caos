/* El Impostor on a single phone. Uses the same rules module as the shared rooms. */
(()=>{
'use strict';
const root=document.getElementById('app'),I=window.NDCImp,E=I.E;
const read=()=>{try{return JSON.parse(localStorage.getItem('ndc-impostor-local')||'null')}catch{return null}};
const saved=read();
let names=saved?.names?.length>=3?saved.names:['','','','',''],settings=I.defaults(saved?.settings||{}),rules=null,room=null,turn=0,open=false,picks=[],error='',timer=0;
const button=(label,action,cls='',disabled=false)=>'<button data-imp="'+E(action)+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
const save=()=>{try{localStorage.setItem('ndc-impostor-local',JSON.stringify({names,settings}))}catch{}};
const rand=n=>Math.floor(Math.random()*n);
const helpers={fail:m=>{throw new Error(m)},text:(v,max=24)=>typeof v==='string'?v.trim().slice(0,max):'',rand,shuffle:a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}};
const player=id=>room.players.find(p=>p.id===id);
const act=(id,action,data={})=>rules.impostorAction(room,player(id),action,{round:room.imp.round,...data},Date.now(),helpers);
const host=(action)=>act(room.host,action);
// Whose turn it is to hold the phone in private phases.
function holder(){
 if(room.phase==='imp_guess')return player(room.imp.result.caught.find(id=>room.imp.guesses[id]===undefined));
 return room.players[turn];
}
function setup(){
 return '<h1>EL IMPOSTOR</h1><p>Un solo móvil que va pasando de mano en mano.</p><section class="panel stack"><h3>Jugadores</h3>'+names.map((n,j)=>'<div class="player"><input data-imp-name="'+j+'" placeholder="Jugador '+(j+1)+'" maxlength="24" value="'+E(n)+'" aria-label="Nombre del jugador '+(j+1)+'">'+(names.length>3?button('−','remove:'+j,'secondary remove'):'')+'</div>').join('')+(names.length<10?button('+ Añadir jugador','add','secondary wide'):'')+'</section><section class="panel stack"><h3>Configurar partida</h3>'+I.settingsHTML(settings,button)+'</section>'+(error?'<div class="notice" role="alert">'+E(error)+'</div>':'')+button('Empezar partida','start','primary wide')+'<section class="panel stack"><h3>Cómo se juega</h3>'+I.rules(settings.voting)+'</section>';
}
function passScreen(p,label){return '<section class="panel stack center"><span class="tag">'+(room.impSettings.voting?'Ronda '+room.imp.round+' de '+room.impSettings.rounds:'Palabra '+room.imp.round)+'</span><div class="bigemoji">📱</div><h2>'+E(p.name)+'</h2><p>Pásale el móvil. Nadie más debe mirar.</p>'+button(label,'open','primary wide')+'</section>'}
function scores(){return [...room.players].sort((a,b)=>b.score-a.score).map((p,j)=>'<div class="scoreline"><span class="rank">'+(j+1)+'</span><strong style="overflow-wrap:anywhere">'+E(p.name)+'</strong><strong>'+p.score+'</strong></div>').join('')}
function screen(){
 if(!room)return setup();
 const m=room.imp,name=id=>E(player(id).name),list=ids=>ids.map(name).join(' y ');
 // Without voting the rules start at the clues, but one phone still has to show each role first.
 if(room.phase==='imp_reveal'||(room.phase==='imp_clues'&&turn<room.players.length)){
  const p=holder();if(!open)return passScreen(p,'Ver mi rol');
  const v=rules.impostorSnapshot(room,p);
  return '<section class="panel stack center">'+(v.isImpostor?'<div class="bigemoji">🕵️</div><h2>ERES EL IMPOSTOR</h2><p>'+(v.hint?'Categoría: <b>'+E(v.hint)+'</b>. ':'')+'Disimula y deduce la palabra.</p>':'<span class="tag">Tu palabra es</span><h1>'+E(v.word)+'</h1><p>Da pistas sin decirla.</p>')+button('Ocultar y continuar','seen','primary wide')+'</section>';
 }
 if(room.phase==='imp_clues')return '<section class="panel stack"><div class="row"><h2>Vuelta '+m.lap+'</h2>'+(room.deadline?'<span class="timer" id="imp-timer"></span>':'')+'</div><p>Cada uno dice una pista, en este orden:</p><ol class="turn-order">'+m.order.map(id=>'<li>'+name(id)+'</li>').join('')+'</ol>'+button('Otra vuelta','more','secondary wide')+(room.impSettings.voting?button('Ir a votar','vote','primary wide'):button('Descubrir al impostor','unmask','primary wide'))+'</section>';
 if(room.phase==='imp_voting'){
  const p=holder();if(!open)return passScreen(p,'Votar en secreto');
  const need=m.spies.length;
  return '<section class="panel stack"><h2>'+E(p.name)+': '+(need>1?'elige a dos':'¿quién es el impostor?')+'</h2>'+room.players.filter(x=>x.id!==p.id).map(x=>button(E(x.name),'pick:'+x.id,'wide '+(picks.includes(x.id)?'selected':''))).join('')+button('Confirmar voto','confirm','primary wide',picks.length!==need)+'</section>';
 }
 if(room.phase==='imp_guess'){
  const p=holder();if(!open)return '<section class="panel stack center"><div class="bigemoji">🎯</div><h2>¡Pillado: '+E(p.name)+'!</h2><p>Tiene una última oportunidad. Pásale el móvil.</p>'+button('Adivinar la palabra','open','primary wide')+'</section>';
  return '<section class="panel stack center"><h2>¿Cuál era la palabra?</h2>'+m.options.map(w=>button(E(w),'guess:'+w,'wide')).join('')+'</section>';
 }
 if(room.phase==='imp_result'&&!room.impSettings.voting){
  const v=rules.impostorSnapshot(room,room.players[0]);
  return '<section class="panel stack center"><div class="bigemoji">🕵️</div><h2>'+(v.spies.length>1?'Los impostores eran ':'El impostor era ')+list(v.spies)+'</h2><h3>Palabra: '+E(v.word)+'</h3>'+button('Siguiente palabra','next','primary wide')+'</section>';
 }
 if(room.phase==='imp_result'){
  const v=rules.impostorSnapshot(room,room.players[0]),escaped=v.spies.filter(id=>!v.caught.includes(id));
  return '<section class="panel stack center"><div class="bigemoji">'+(escaped.length?'🕵️':'🎉')+'</div><h2>'+(!escaped.length?'¡Descubierto!':v.caught.length?'Uno escapa':'¡El impostor escapa!')+'</h2><p>'+(v.spies.length>1?'Los impostores eran ':'El impostor era ')+'<b>'+list(v.spies)+'</b></p><h3>Palabra: '+E(v.word)+'</h3>'+v.spies.filter(id=>v.guesses[id]).map(id=>'<p>'+name(id)+' dijo «'+E(v.guesses[id])+'»</p>').join('')+room.players.map(p=>'<p>'+E(p.name)+': '+(v.counts[p.id]||0)+(v.counts[p.id]===1?' voto':' votos')+(v.gained[p.id]?' · +'+v.gained[p.id]:'')+'</p>').join('')+button(m.round<room.impSettings.rounds?'Siguiente palabra':'Clasificación final','next','primary wide')+'</section>';
 }
 return '<section class="panel stack"><h2>Clasificación final</h2>'+scores()+button('Nueva partida','reset','primary wide')+'</section>';
}
function tick(){
 const el=document.getElementById('imp-timer');
 if(!room||room.phase!=='imp_clues'||!room.deadline){clearInterval(timer);timer=0;return}
 if(rules.normalizeImpostor(room,Date.now())){turn=0;open=false;render();return}
 if(el){const s=Math.ceil(Math.max(0,room.deadline-Date.now())/1000);el.textContent=s+' s';el.classList.toggle('danger',s<=10)}
}
function render(){
 root.innerHTML='<div class="app"><header><a class="back-link" href="./">← Juegos</a><span class="tag">EL IMPOSTOR</span></header><div class="stack">'+screen()+(room&&room.phase!=='finished'?button('Terminar y volver a ajustes','reset','secondary wide'):'')+'</div></div>';
 if(room?.phase==='imp_clues'&&room.deadline){if(!timer)timer=setInterval(tick,250);tick()}
}
function start(){
 const clean=names.map((n,j)=>n.trim()||'Jugador '+(j+1));
 if(new Set(clean.map(n=>n.toLowerCase())).size!==clean.length)throw new Error('Usad nombres distintos.');
 const next={host:'p0',players:clean.map((name,j)=>({id:'p'+j,name,score:0})),impSettings:I.defaults(settings),phase:'lobby',imp:null,deadline:null};
 if(!next.impSettings.packs.length&&!next.impSettings.custom.trim())throw new Error('Selecciona al menos una categoría o escribe tus palabras.');
 rules.startImpostor(next,{words:I.words(next.impSettings)},Date.now(),helpers);
 room=next;turn=0;open=false;picks=[];
}
async function load(){
 if(!rules)rules=await import('./supabase/functions/ndc-rooms-v1/impostor.mjs?v=20261231.10');
}
root.addEventListener('input',ev=>{
 const t=ev.target;
 if(t.dataset.impName!==undefined){names[+t.dataset.impName]=t.value;save()}
 else if(t.id==='imp-custom'&&!window.PartyOnline?.busyScreen()){settings.custom=t.value;document.getElementById('imp-count').textContent=I.count(settings);save()}
});
root.addEventListener('click',async ev=>{
 const el=ev.target.closest('[data-imp]');if(!el||el.disabled)return;
 const [a,...rest]=el.dataset.imp.split(':'),v=rest[0];error='';
 try{
  if(a==='open'&&!room){await load();render();return}
  if(a==='open')open=true;
  else if(a==='reset'){room=null}
  else if(a==='add')names.push('');
  else if(a==='remove')names.splice(+v,1);
  else if(a==='idraft'||a==='ipack'){I.change(settings,a,v,rest[1]);save()}
  else if(a==='start'){await load();start()}
  else if(a==='seen'){if(room.phase==='imp_reveal'){act(holder().id,'imp_ready');if(room.phase!=='imp_reveal')turn=room.players.length;else turn++}else turn++;open=false}
  else if(a==='more'){host('imp_more')}
  else if(a==='unmask'){host('imp_unmask')}
  else if(a==='vote'){host('imp_open_vote');turn=0;open=false;picks=[]}
  else if(a==='pick'){if(picks.includes(v))picks=picks.filter(x=>x!==v);else{picks.push(v);if(picks.length>room.imp.spies.length)picks.shift()}}
  else if(a==='confirm'){act(holder().id,'imp_vote',{targets:picks});turn++;open=false;picks=[]}
  else if(a==='guess'){act(holder().id,'imp_guess',{word:el.dataset.imp.slice(6)});open=false}
  else if(a==='next'){host('imp_next');turn=0;open=false;picks=[]}
 }catch(ex){error=ex.message||'No se pudo cargar el juego.';if(room)alert(error)}
 render();
});
})();
