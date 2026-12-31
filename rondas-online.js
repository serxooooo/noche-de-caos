/* Tres rondas: write characters, then two teams guess them three times. */
(()=>{
'use strict';
let seconds=30,per=5,key='',words=[],editing=false,over='';
const ROUNDS=[['🗣️ Describe','Habla todo lo que quieras sin decir el nombre. No se puede pasar.'],['☝️ Una sola palabra','Di una palabra y nada más. Se puede pasar.'],['🙌 Solo gestos','Ni una palabra ni un sonido. Se puede pasar.']];
const TEAMS=['Equipo naranja','Equipo verde'],DOTS=['🟠','🟢'];

function sync(s){const k=s.code+':'+s.rd.id;if(k!==key){key=k;words=[...(s.rd.mine||[])];editing=false}}
const nameOf=(s,id)=>s.players.find(p=>p.id===id)?.name||'';
const total=(d,t)=>d.scores[t].reduce((a,b)=>a+b,0);
const board=c=>{const d=c.snapshot.rd;return '<section class="panel stack"><table class="rd-board"><tr><th></th><th>R1</th><th>R2</th><th>R3</th><th>Total</th></tr>'+[0,1].map(t=>'<tr><td>'+DOTS[t]+' '+TEAMS[t]+'</td>'+d.scores[t].map(v=>'<td>'+v+'</td>').join('')+'<td><b>'+total(d,t)+'</b></td></tr>').join('')+'</table></section>'};
const teams=(c,tap)=>{const s=c.snapshot,d=s.rd;return '<div class="rd-teams">'+[0,1].map(t=>'<div class="stack"><b>'+DOTS[t]+' '+TEAMS[t]+'</b>'+s.players.filter(p=>d.teams[p.id]===t&&!p.left).map(p=>{const label=c.E(p.name)+(d.submitted.includes(p.id)?' ✓':' …');return tap?c.btn(label,'rd-team:'+p.id,'secondary'):'<span>'+label+'</span>'}).join('')+'</div>').join('')+'</div>'};

function view(c){
 const s=c.snapshot,d=s.rd,{E,btn,isHost}=c;
 if(!d)return c.top('Tres rondas')+'<div class="stack"><p class="center">Cargando…</p></div>';
 sync(s);
 const manage=(isHost?btn('Gestionar partida','manage','secondary wide'):'')+c.renderError()+'</div>';
 const mine=d.teams[s.me],narrator=d.describer===s.me;
 if(s.phase==='rd_write'){
  let h=c.top('Escribe tus personajes')+'<div class="stack" id="rd-write">';
  if(d.mine&&!editing)h+='<section class="panel stack center"><h3>✓ Enviados</h3><p>'+d.mine.map(E).join(' · ')+'</p>'+btn('Cambiarlos','rd-edit','secondary')+'</section>';
  else h+='<section class="panel stack"><p>'+d.per+' personajes que conozcáis todos: famosos, de series, de vuestro grupo…</p>'+Array.from({length:d.per},(_,i)=>'<input class="rd-word" data-i="'+i+'" maxlength="40" autocomplete="off" placeholder="Personaje '+(i+1)+'" value="'+E(words[i]||'')+'">').join('')+btn('Enviar mis personajes','rd-send','primary wide')+'</section>';
  h+='<section class="panel stack"><h3>Equipos</h3>'+teams(c,isHost)+(isHost?'<p class="smalltext">Toca un nombre para cambiarlo de equipo.</p>'+btn('Mezclar equipos','rd-shuffle','secondary wide'):'')+'</section>';
  h+=isHost?btn('¡A jugar! ('+d.submitted.length+' han enviado)','rd-go','primary wide'):'<p class="center">El anfitrión empieza cuando estéis todos.</p>';
  return h+manage;
 }
 if(s.phase==='rd_end'){
  const a=total(d,0),b=total(d,1);
  return c.top('Final')+'<div class="stack"><section class="panel stack center"><div class="bigemoji">🏆</div><h2>'+(a===b?'¡Empate!':'Gana el '+TEAMS[a>b?0:1].toLowerCase())+'</h2></section>'+board(c)+(isHost?btn('Jugar otra vez o cambiar de juego','lobby','primary wide'):'')+manage;
 }
 const r=ROUNDS[d.round-1];
 let h=c.top(r[0])+'<div class="stack" id="rd-turn"><div class="row"><span class="tag">Ronda '+d.round+' de 3 · quedan '+d.left+' de '+d.total+'</span>'+(s.phase==='rd_playing'?'<span class="timer" id="online-timer"></span>':'')+'</div>';
 const guessers=s.players.filter(p=>d.teams[p.id]===d.team&&p.id!==d.describer&&!p.left).map(p=>'<b>'+E(p.name)+'</b>');
 const who=DOTS[d.team]+' <b>'+E(nameOf(s,d.describer))+'</b> da las pistas'+(guessers.length?' y '+guessers.join(' y ')+(guessers.length>1?' adivinan':' adivina'):'');
 const role=narrator?'Te toca dar las pistas':mine===d.team?'Te toca adivinar':'Juega el otro equipo: vigila que cumplan';
 if(s.phase==='rd_ready'){
  h+='<section class="panel stack center"><h2>'+role+'</h2><p>'+who+'</p><p>'+r[1]+'</p></section>';
  if(narrator||isHost)h+=btn(narrator?'Empezar mi turno ('+d.seconds+' s)':'Empezar su turno','rd-begin','primary wide');
  h+=board(c);
 }else if(s.phase==='rd_playing'){
  if(d.card)h+='<div class="rd-card" id="rd-card" data-card="'+d.card.i+'"><strong>'+E(d.card.text)+'</strong><small>'+(d.round===1?'Desliza a la derecha si la acierta':'⬅️ pasar · acierto ➡️')+'</small></div>'+(d.round===1?btn('Acertada ➡️','rd-hit','primary wide'):'<div class="actions">'+btn('⬅️ Pasar','rd-pass','secondary')+btn('Acertada ➡️','rd-hit','primary')+'</div>');
  else h+='<section class="panel stack center"><h2>'+role+'</h2><p>'+who+'</p><p>'+r[1]+'</p></section>';
  h+='<p class="center">Aciertos en este turno: <b>'+d.got+'</b></p>'+(narrator||isHost?btn('Terminar turno','rd-end','secondary wide'):'');
 }else{
  const can=narrator||isHost;
  h+='<section class="panel stack center"><h2>'+DOTS[d.team]+' '+d.got+(d.got===1?' acierto':' aciertos')+'</h2>'+(d.turnCards.length?d.turnCards.map(x=>can?btn((x.ok?'✅ ':'❌ ')+E(x.text),'rd-toggle:'+x.i,'secondary wide'):'<span>'+(x.ok?'✅ ':'❌ ')+E(x.text)+'</span>').join(''):'<p>Esta vez ninguna.</p>')+(can&&d.turnCards.length?'<p class="smalltext">Si alguna se marcó por error, tócala.</p>':'')+'</section>';
  if(can)h+=btn(d.left?'Siguiente turno':d.round===3?'Ver resultado':'Empezar la ronda '+(d.round+1),'rd-next','primary wide');
  h+=board(c);
 }
 return h+manage;
}

const send=(c,action,extra={})=>c.run(action,{id:c.snapshot.rd.id,turn:c.snapshot.rd.turn,...extra});

// Swipe right: guessed. Swipe left: pass (not in the first round).
function mount(s,run){
 const el=document.getElementById('rd-card');if(!el||!s?.rd)return;
 let x=null,dx=0;
 const move=v=>{el.style.transform='translateX('+v+'px) rotate('+v/25+'deg)';el.classList.toggle('yes',v>70);el.classList.toggle('no',v<-70&&s.rd.round>1)};
 el.onpointerdown=e=>{x=e.clientX;dx=0;el.setPointerCapture(e.pointerId);el.style.transition='none'};
 el.onpointermove=e=>{if(x===null)return;dx=e.clientX-x;move(dx)};
 el.onpointercancel=()=>{x=null;el.style.transition='';move(0)};
 el.onpointerup=()=>{
  if(x===null)return;x=null;el.style.transition='';
  const action=dx>70?'rd_hit':dx<-70&&s.rd.round>1?'rd_pass':'';
  if(!action){move(0);return}
  move(dx>0?600:-600);
  run(action,{id:s.rd.id,turn:s.rd.turn,card:+el.dataset.card}).then(ok=>{if(!ok&&el.isConnected)move(0)});
 };
}

// Keeps the keyboard open while writing, and the card still while it is being dragged.
function hold(data,old){
 const a=old?.rd,b=data.rd;
 if(!a||!b||old.phase!==data.phase||a.id!==b.id||a.turn!==b.turn)return false;
 if(data.phase==='rd_write')return document.activeElement?.classList.contains('rd-word')&&JSON.stringify(a.mine)===JSON.stringify(b.mine);
 return data.phase==='rd_playing'&&!!b.card&&a.card?.i===b.card.i&&!!document.getElementById('rd-card');
}
function setup(c){
 const row=(list,value,op,label)=>'<div class="options">'+list.map(v=>c.btn(v+label,op+':'+v,v===value?'selected':'')).join('')+'</div>';
 return '<section class="panel stack"><h3>Personajes por persona</h3>'+row([4,5,6],per,'rd-per','')+'<h3>Tiempo por turno</h3>'+row([30,45,60],seconds,'rd-time',' s')+'</section>';
}
function action(op,arg,c){
 if(op==='rd-time'||op==='rd-per'){if(op==='rd-time')seconds=+arg;else per=+arg;c.render();return}
 const s=c.snapshot,d=s.rd;if(!d)return;
 if(op==='rd-edit'){editing=true;words=[...(d.mine||[])];c.render()}
 else if(op==='rd-send')send(c,'rd_submit',{words}).then(ok=>{if(ok){editing=false;c.render()}});
 else if(op==='rd-team')send(c,'rd_team',{player:arg});
 else if(op==='rd-hit'||op==='rd-pass'){if(d.card)send(c,op.replace('-','_'),{card:d.card.i})}
 else if(op==='rd-toggle')send(c,'rd_toggle',{card:+arg});
 else send(c,op.replace('-','_'));
}
function input(el){if(el.classList?.contains('rd-word'))words[+el.dataset.i]=el.value}
const rules='<p>Cada uno escribe unos cuantos personajes. Se juega en dos equipos, por turnos: uno da las pistas y el resto de su equipo adivina. Desliza la carta a la <b>derecha</b> si la acierta y a la <b>izquierda</b> para pasar.</p><p>Las mismas cartas se juegan tres veces:<br>1. Describiendo, sin pasar.<br>2. Con una sola palabra.<br>3. Solo con gestos.</p><p class="smalltext">A partir de 4 jugadores.</p>';
window.NDCRondas={view,mount,hold,action,input,rules,setup,options:()=>({seconds,per})};
})();
