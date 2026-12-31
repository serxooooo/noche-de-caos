/* El Impostor inside a shared room. The server decides roles, votes and points. */
(()=>{
'use strict';
const I=window.NDCImp;
let key='',shown=false,picks=[];
// Forget local reveal/selection when the round or phase moves on.
function sync(s){const k=s.code+':'+s.imp.round+':'+s.phase;if(k!==key){key=k;shown=false;picks=[]}}
function view(c){
 const s=c.snapshot,m=s.imp,{E,btn,isHost}=c;sync(s);
 const name=id=>E(s.players.find(p=>p.id===id)?.name||'Jugador');
 const list=ids=>ids.map(name).join(' y ');
 const head='<span class="tag">'+(m.voting?'Ronda '+m.round+' de '+m.rounds:'Palabra '+m.round)+' · '+m.impostors+(m.impostors>1?' impostores':' impostor')+'</span>';
 const secret=()=>'<section class="secret '+(shown?'open':'')+'">'+(shown?(m.isImpostor?'<div class="bigemoji">🕵️</div><h2>ERES EL IMPOSTOR</h2><p>'+(m.hint?'Categoría: <b>'+E(m.hint)+'</b>. ':'')+'Disimula y deduce la palabra.</p>':'<span class="tag">Tu palabra es</span><h1>'+E(m.word)+'</h1><p>Da pistas sin decirla.</p>'):'<div class="bigemoji">🙈</div><p>Que nadie más vea tu pantalla.</p>')+btn(shown?'Ocultar':'Ver mi rol','imp-peek','secondary wide')+'</section>';
 const waiting=(done,label)=>'<p class="smalltext center">'+done.length+'/'+s.players.length+' '+label+'. Faltan: '+(s.players.filter(p=>!done.includes(p.id)).map(p=>E(p.name)).join(', ')||'nadie')+'</p>';
 let h='';
 if(s.phase==='imp_reveal'){
  const ready=m.ready.includes(s.me);
  h=c.top('Mira tu rol')+'<div class="stack"><section class="panel stack center">'+head+secret()+(ready?'<div class="notice">Listo. Esperando al resto…</div>':btn('Ya lo he visto','imp-ready','primary wide'))+waiting(m.ready,'listos')+(isHost?btn('Continuar sin esperar','imp-skip-ready','secondary wide'):'')+'</section>';
 }else if(s.phase==='imp_clues'){
  h=c.top('Vuelta '+m.lap)+'<div class="stack"><section class="panel stack"><div class="row">'+head+(s.deadline?'<span class="timer" id="online-timer"></span>':'')+'</div><p>Cada uno dice una pista, en este orden:</p><ol class="turn-order">'+m.order.map(id=>'<li>'+name(id)+(id===s.me?' <span class="muted">(tú)</span>':'')+'</li>').join('')+'</ol>'+(isHost?btn('Otra vuelta','imp-more','secondary wide')+(m.voting?btn('Ir a votar','imp-open-vote','primary wide'):btn('Descubrir al impostor','imp-unmask','primary wide')):'<p class="center">Decidid entre todos si hacéis otra vuelta.</p>')+'</section>'+secret();
 }else if(s.phase==='imp_voting'){
  const need=m.impostors;
  h=c.top('Votación secreta')+'<div class="stack"><section class="panel stack">'+head+(m.myVote?'<div class="notice">Voto enviado: '+list(m.myVote)+'</div>':'<h3>'+(need>1?'Elige a dos sospechosos':'¿Quién es el impostor?')+'</h3>'+s.players.filter(p=>p.id!==s.me).map(p=>btn(E(p.name),'imp-pick:'+p.id,'wide '+(picks.includes(p.id)?'selected':''))).join('')+btn('Confirmar voto','imp-vote','primary wide',picks.length!==need))+waiting(m.voted,'han votado')+(isHost?btn('Cerrar votación','imp-close-vote','secondary wide'):'')+'</section>'+secret();
 }else if(s.phase==='imp_guess'){
  h=c.top('Última oportunidad')+'<div class="stack"><section class="panel stack center">'+head+'<div class="bigemoji">🎯</div><h2>¡Pillado: '+list(m.caught)+'!</h2>'+(m.options?'<p>¿Cuál era la palabra? Si aciertas, sumas 1 punto.</p>'+m.options.map(w=>btn(E(w),'imp-guess:'+w,'wide')).join(''):'<p>Está intentando adivinar la palabra…</p>')+(isHost?btn('Saltar adivinanza','imp-skip-guess','secondary wide'):'')+'</section>';
 }else if(!m.voting){
  h=c.top('Resultado')+'<div class="stack"><section class="panel stack center">'+head+'<div class="bigemoji">🕵️</div><h2>'+(m.spies.length>1?'Los impostores eran ':'El impostor era ')+list(m.spies)+'</h2><h3>Palabra: '+E(m.word)+'</h3></section>'+(isHost?btn('Siguiente palabra','imp-next','primary wide')+btn('Cambiar de juego o ajustes','lobby','secondary wide'):'<p class="center">Esperando al anfitrión…</p>');
 }else{
  const escaped=m.spies.filter(id=>!m.caught.includes(id));
  h=c.top('Resultado')+'<div class="stack"><section class="panel stack center">'+head+'<div class="bigemoji">'+(escaped.length?'🕵️':'🎉')+'</div><h2>'+(!escaped.length?'¡Descubierto!':m.caught.length?'Uno escapa':'¡El impostor escapa!')+'</h2><p>'+(m.spies.length>1?'Los impostores eran ':'El impostor era ')+'<b>'+list(m.spies)+'</b></p><h3>Palabra: '+E(m.word)+'</h3>'+m.spies.filter(id=>m.guesses[id]).map(id=>'<p>'+name(id)+' dijo «'+E(m.guesses[id])+'»: '+(m.guesses[id]===m.word?'¡acierto!':'fallo')+'</p>').join('')+'</section><section class="panel"><h3>Votos y puntos</h3>'+[...s.players].sort((a,b)=>b.score-a.score).map(p=>'<div class="scoreline"><span style="overflow-wrap:anywhere">'+E(p.name)+' <span class="muted smalltext">· '+(m.counts[p.id]||0)+(m.counts[p.id]===1?' voto':' votos')+(m.gained[p.id]?' · +'+m.gained[p.id]:'')+'</span></span><strong>'+p.score+'</strong></div>').join('')+'</section>'+(isHost?btn(m.round>=m.rounds?'Clasificación final':'Siguiente palabra','imp-next','primary wide'):'<p class="center">Esperando al anfitrión…</p>');
 }
 return h+(isHost?btn('Gestionar partida','manage','secondary wide'):'')+c.renderError()+'</div>';
}
function action(op,arg,c){
 const s=c.snapshot,m=s.imp;if(!m)return;
 const send=(a,extra={})=>c.run(a,{round:m.round,...extra});
 if(op==='imp-peek'){shown=!shown;c.render()}
 else if(op==='imp-pick'){
  if(picks.includes(arg))picks=picks.filter(x=>x!==arg);
  else{picks.push(arg);if(picks.length>m.impostors)picks.shift()}
  c.render();
 }
 else if(op==='imp-vote')send('imp_vote',{targets:picks});
 else if(op==='imp-guess')send('imp_guess',{word:arg});
 else send(op.replace(/-/g,'_'));
}
window.NDCImpostorRoom={view,action};
})();
