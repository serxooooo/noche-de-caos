/* Noche de Caos: shared-room interface. All authoritative decisions live on the server. */
(()=>{
'use strict';
const app=document.getElementById('app');
const CFG=window.NDC_CONFIG;
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const letters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>letters[v%letters.length]).join('');
const token=()=>crypto.randomUUID();
const btn=(label,action,cls='',disabled=false)=>'<button data-online="'+E(action)+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
const color=['#ffbd55','#b2a1ff','#a4f078','#ff96af','#83d9ef','#ff9d73','#d7d4ff','#f4e486'];
const baseURL='https://serxooooo.github.io/noche-de-caos/';
const defaults={seconds:60,rounds:2,mode:'mixed',chaos:65,packs:['Clásico','Vida cotidiana','Fiesta','Absurdo'],answerMode:'free',referee:false,sound:true,custom:''};
const qs=new URLSearchParams(location.search);
const invite=(code)=>baseURL+'?v=6&room='+encodeURIComponent(code);
const read=(storage,key)=>{try{return JSON.parse(storage.getItem(key)||'null')}catch{return null}};
const put=(storage,key,value)=>{try{storage.setItem(key,JSON.stringify(value))}catch{}};
const remove=(storage,key)=>{try{storage.removeItem(key)}catch{}};
const savedKey='ndc-online-v1', nameKey='ndc-player-name';
const last=()=>read(localStorage,savedKey);
let session=null,screen='home',active=false,snapshot=null,draft=null,modal=null,error='',busy=false,connected=false,lastSig='',pollTimer=0,clockTimer=0,seq=0,offset=0,modalCard=null,previousPhase='',soundCtx=null,createdName='',joinName='',joinCode='',configDirty=false,impDraft=null,bingoOpen=false;
const me=()=>snapshot?.players.find(p=>p.id===snapshot.me);
const isHost=()=>snapshot?.host===snapshot?.me;
const isActive=()=>snapshot?.active===snapshot?.me;
const isReferee=()=>snapshot?.referee===snapshot?.me;
const canJudge=()=>snapshot?.referee?isReferee():isActive();
const controller=()=>isHost()||isActive()||isReferee();
const eligible=()=>snapshot.players.filter(p=>!p.left&&p.id!==snapshot.active&&p.id!==snapshot.referee);
const role=()=>isReferee()?'referee':isActive()?'teller':'guesser';
const av=(p,i)=>'<span class="avatar" style="background:'+color[i%color.length]+'">'+E(p.name[0].toUpperCase())+'</span>';
const roster=(score=false,modify=false)=>'<div class="online-roster">'+[...snapshot.players].sort((a,b)=>score?b.score-a.score:0).map((p,i)=>'<div class="online-person">'+av(p,i)+'<div class="online-person-name"><strong>'+E(p.name)+(p.id===snapshot.me?' <span class="muted smalltext">(tú)</span>':'')+'</strong><span class="caption">'+(p.id===snapshot.host?'Anfitrión':p.left?'Ha salido':p.online?'Conectado':'Desconectado')+'</span></div>'+(score?'<b class="online-score">'+p.score+'</b>':'<span class="presence '+(p.online?'up':'')+'" aria-label="'+(p.online?'Conectado':'Desconectado')+'"></span>')+(modify?(score?(p.id!==snapshot.host?btn('📲','reseat:'+p.id,'secondary mini'):'')+btn('−','adjust:'+p.id+':-1','secondary mini')+btn('+','adjust:'+p.id+':1','secondary mini'):(p.id!==snapshot.host?btn('📲','reseat:'+p.id,'secondary mini')+btn('Quitar','kick:'+p.id,'secondary small'):'') ):'')+'</div>').join('')+'</div>';
function status(){return '<span class="status online-status '+(connected?'connected':'')+'">'+(connected?'● En línea':busy?'Conectando…':'● Reconectando…')+'</span>'}
function top(title='Multijugador'){return '<header class="online-top"><button class="brand secondary small" data-online="home"><span class="logo">!</span> NOCHE DE CAOS</button>'+ (session?status():'')+'</header><div class="row"><div><div class="tag">'+(bingoOpen?'Toda la noche':gameName())+'</div><h2>'+E(title)+'</h2></div>'+(session?'<span class="room-chip">'+E(session.code)+'</span>':'')+'</div>'}
const isImp=()=>snapshot?.game==='impostor';
const isTel=()=>snapshot?.game==='telefono';
const isRd=()=>snapshot?.game==='rondas';
function gameName(){return !snapshot?'Sala de juego':isTel()?'Teléfono dibujado':isRd()?'Tres rondas':isImp()?'El Impostor':'Boca Cerrada'}
function renderError(){return '<div id="online-error" '+(error?'':'hidden')+' class="notice online-error" role="alert">'+E(error)+'</div>'}
function shell(html){app.innerHTML='<div class="app online-app">'+html+'</div>';NDCTel.mount(snapshot);NDCRondas.mount(snapshot,run);if(modal)renderModal();updateClock()}
function entry(which,code=''){active=true;screen=which;stop();snapshot=null;modal=null;error='';busy=false;session=null;joinCode=code||joinCode;joinName=read(localStorage,nameKey)||joinName;createdName=read(localStorage,nameKey)||createdName;render()}
function returnHome(){NDCBingo.notify(null);bingoOpen=false;seq++;stop();remove(sessionStorage,savedKey);active=false;screen='home';snapshot=null;session=null;modal=null;error='';history.replaceState(null,'',location.pathname);home()}
function showError(message){error=String(message||'Se ha producido un error.');const el=document.getElementById('online-error');if(el){el.textContent=error;el.hidden=false}else render()}
function clearError(){error='';const el=document.getElementById('online-error');if(el){el.textContent='';el.hidden=true}}
function stop(){clearTimeout(pollTimer);clearInterval(clockTimer);pollTimer=0;clockTimer=0}
function own(){return active&&session}
async function rpc(action,extra={},id=token()){
 if(!CFG?.endpoint||!CFG?.key)throw new Error('Las salas aún no están disponibles.');
 const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),9000);
 try{
  const res=await fetch(CFG.endpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:CFG.key},body:JSON.stringify({action,...(session?{code:session.code,token:session.token}:{}),...extra,requestId:id}),signal:controller.signal});
  let data;try{data=await res.json()}catch{throw new Error('No se pudo obtener respuesta de la sala.')}
  if(!res.ok||data.error){const ex=new Error(data.error||'No se pudo conectar.');ex.code=data.code;ex.status=res.status;throw ex}
  return data
 }catch(ex){if(ex.name==='AbortError')throw new Error('La conexión tarda demasiado. Vuelve a intentarlo.');throw ex}
 finally{clearTimeout(timeout)}
}
function persist(){put(sessionStorage,savedKey,session);put(localStorage,savedKey,session);if(me()?.name)put(localStorage,nameKey,me().name)}
function connection(ok){connected=ok;const el=document.querySelector('.online-status');if(el){el.textContent=ok?'● En línea':'● Reconectando…';el.classList.toggle('connected',ok)}}
// What this phone heard is sent quietly, without locking the buttons.
async function heard(payload){if(!own()||busy)return false;const my=seq;try{const data=await rpc('bingo_heard',{payload});if(my===seq&&own()&&!busy)apply(data);return true}catch{return false}}
function apply(data){
 offset=data.serverNow-Date.now();
 const old=snapshot,changedPhase=old&&old.phase!==data.phase;
 snapshot=data;screen='room';connected=true;
 if(data.phase==='closed'){stop();remove(sessionStorage,savedKey);if(last()?.token===session?.token)remove(localStorage,savedKey);session=null;screen='closed';modal=null;render();return}
 if(data.phase==='lobby'&&!draft){draft={...defaults,...data.settings,packs:[...data.settings.packs]};impDraft=NDCImp.defaults(data.impSettings);configDirty=false}
 if(modal==='award'&&(data.cardId!==modalCard||data.phase!=='playing'))modal=null;
 if(changedPhase&&data.phase!=='playing'&&modal==='award')modal=null;
 if(changedPhase&&data.phase==='playing'&&modal==='tutorial')modal=null;
 if(changedPhase&&data.phase==='summary'&&data.settings.sound)beep('end');
 if(old?.phase==='playing'&&old.cardId!==data.cardId&&data.hits>old.hits&&data.settings.sound)beep('hit');
 NDCBingo.listen(data.bingo,heard);
 NDCBingo.notify(data.bingo,()=>{bingoOpen=true;modal=null;render();window.scrollTo(0,0);schedule()});
 const sig=JSON.stringify({...data,serverNow:0,players:data.players.map(p=>({...p,online:p.online}))});
 if(old&&!bingoOpen&&!data.waiting&&NDCTel.hold(data,old)){lastSig=sig;const el=document.querySelector('.bingo-bar');if(el&&data.bingo)el.outerHTML=NDCBingo.bar(impContext());updateClock();connection(true);return}
 if(old&&!bingoOpen&&!data.waiting&&NDCRondas.hold(data,old)){lastSig=sig;updateClock();connection(true);return}
 if(changedPhase&&data.phase==='rd_summary'&&data.settings.sound)beep('end');
 if(sig!==lastSig||!old){
   const focused=document.activeElement;
   const typing=(data.phase==='lobby'&&data.game===old?.game&&focused?.tagName==='TEXTAREA'&&document.getElementById('online-lobby'))||(bingoOpen&&/^(TEXTAREA|INPUT)$/.test(focused?.tagName)&&focused.closest('.bingo-setup'));
   if(!typing){lastSig=sig;render()}
 }
 updateClock();connection(true)
}
function schedule(){clearTimeout(pollTimer);if(!own()||busy)return;const idle=bingoOpen||snapshot?.waiting;pollTimer=setTimeout(refresh,document.hidden?(idle?30000:4500):snapshot?.phase==='playing'||snapshot?.phase==='rd_playing'?1000:snapshot?.bingo&&idle?2500:idle?5000:snapshot?.phase?.startsWith('tel_')?2500:snapshot?.bingo&&snapshot.phase==='lobby'?3000:1400)}
async function refresh(){
 if(!own()||busy)return;
 const my=++seq;try{const data=await rpc('state');if(my!==seq||!own())return;apply(data);if(error==='Sin conexión. Reconectando automáticamente…')clearError()}
 catch(e){if(my!==seq||!own())return;connection(false);if(['NOT_MEMBER','NOT_FOUND','CLOSED'].includes(e.code)){stop();remove(sessionStorage,savedKey);if(last()?.token===session?.token)remove(localStorage,savedKey);session=null;screen='closed';error=e.message;modal=null;render();return}showError('Sin conexión. Reconectando automáticamente…')}
 finally{if(my===seq)schedule()}
}
async function connect(mode){
 if(busy)return;
 const name=(mode==='create'?createdName:joinName).trim();if(!name){showError('Escribe tu nombre para continuar.');return}
 let code=mode==='create'?newCode():joinCode.trim().toUpperCase().replace(/\s/g,'');if(code.length!==6||!/^([A-Z0-9]){6}$/.test(code)){showError('Introduce el código de seis caracteres.');return}
 busy=true;clearError();render();
 try{
  // Coming back to the same room on this phone keeps your seat.
  session={code,token:mode==='join'&&last()?.code===code?last().token:token()};
  const data=await rpc(mode,{name});if(data.code!==session.code)session.code=data.code;
  persist();history.replaceState(null,'',location.pathname+'?room='+data.code);busy=false;draft=null;lastSig='';apply(data);if(mode==='create'&&draft){draft.referee=true;draft.mode='chaos';draft.chaos=85;configDirty=true;render()}persist();schedule();clockTimer=setInterval(updateClock,200);beep('start')
 }catch(e){session=null;busy=false;showError(e.message);render()}
}
async function claim(code,secret){
 active=true;screen='connecting';session={code,token:token()};busy=true;snapshot=null;render();
 try{const data=await rpc('claim',{claim:secret});busy=false;draft=null;lastSig='';history.replaceState(null,'',location.pathname+'?room='+data.code);apply(data);persist();schedule();clockTimer=setInterval(updateClock,200)}
 catch(e){busy=false;session=null;screen='closed';error=e.message;render()}
}
async function resume(s){
 if(!s?.token||!s?.code)return entry('join');
 active=true;screen='connecting';session=s;error='';busy=true;snapshot=null;lastSig='';draft=null;render();
 try{const data=await rpc('state');persist();history.replaceState(null,'',location.pathname+'?room='+data.code);busy=false;apply(data);schedule();clockTimer=setInterval(updateClock,200)}
 catch(e){busy=false;if(['NOT_MEMBER','NOT_FOUND','CLOSED'].includes(e.code)){remove(sessionStorage,savedKey);if(last()?.token===s.token)remove(localStorage,savedKey);session=null;screen='closed';error=e.message;render()}else{screen='retry';error=e.message;render()}}
}
async function run(action,payload={},opts={}){
 if(!own()||busy)return false;
 busy=true;clearTimeout(pollTimer);++seq;clearError();setBusy(true);
 const rid=token();
 try{
  let data;
  // Retry one network failure with the same id; the server deduplicates mutations.
  try{data=await rpc(action,{payload},rid)}catch(e){if(e.code&&e.code!=='RETRY'&&e.code!=='SERVER')throw e;data=await rpc(action,{payload},rid)}
  busy=false;modal=opts.keepModal?modal:null;apply(data);if(!opts.keepModal)document.querySelector('.overlay')?.remove();setBusy(false);return true
 }catch(e){busy=false;setBusy(false);showError(e.code==='STALE'?'La carta o el turno ha cambiado.':e.message);if(e.code==='STALE')modal=null;await refresh();return false}
 finally{if(!opts.noSchedule)schedule()}
}
function setBusy(on){document.querySelectorAll('.online-app button[data-online], .online-modal button[data-online]').forEach(b=>{if(on){b.dataset.wasDisabled=b.disabled?'1':'0';b.disabled=true}else if('wasDisabled'in b.dataset){b.disabled=b.dataset.wasDisabled==='1';delete b.dataset.wasDisabled}})}
function beep(kind){try{if(snapshot&&snapshot.settings.sound===false)return;soundCtx=soundCtx||new (window.AudioContext||window.webkitAudioContext)();soundCtx.resume();const o=soundCtx.createOscillator(),g=soundCtx.createGain(),t=soundCtx.currentTime;o.type='sine';o.frequency.setValueAtTime(kind==='end'?220:660,t);o.frequency.exponentialRampToValueAtTime(kind==='end'?120:920,t+.15);g.gain.setValueAtTime(.08,t);g.gain.exponentialRampToValueAtTime(.001,t+.2);o.connect(g);g.connect(soundCtx.destination);o.start();o.stop(t+.21)}catch{}}
function opts(field,items){return '<div class="options">'+items.map(([v,l])=>btn(l,'draft:'+field+':'+v,String(draft[field])===String(v)?'selected':'')).join('')+'</div>'}
function settingsPanel(){return '<section class="panel stack"><h3>Configurar partida</h3><div class="section"><label>Duración del turno</label>'+opts('seconds',[[30,'30 s'],[45,'45 s'],[60,'60 s'],[90,'90 s']])+'</div><div class="section"><label>Turnos por jugador</label>'+opts('rounds',[[1,'1'],[2,'2'],[3,'3'],[4,'4']])+'</div><div class="section"><label>Tipo de cartas</label>'+opts('mode',[['classic','Clásico'],['mixed','Mixto'],['chaos','Caos']])+'</div>'+(draft.mode!=='classic'?'<div class="section"><div class="row"><label>Nivel de caos</label><strong id="online-chaos-value">'+draft.chaos+'%</strong></div><input id="online-chaos" aria-label="Nivel de caos" type="range" min="0" max="100" step="5" value="'+draft.chaos+'"></div>':'')+'<div class="section"><label>Vigilante</label>'+opts('referee',[[true,'Con vigilante'],[false,'Sin vigilante']])+'<p class="smalltext">'+(draft.referee?'Uno explica, otro vigila y el resto adivina. Los roles cambian cada turno.':'Quien explica también decide los aciertos.')+'</p></div><div class="section"><label>Cómo responder</label>'+opts('answerMode',[['free','En voz alta'],['buzzer','Pulsador']])+'<p class="smalltext">'+(draft.answerMode==='buzzer'?'El primer móvil que pulse tiene prioridad.':'Todos responden verbalmente; '+(draft.referee?'el vigilante':'quien explica')+' indica quién acertó.')+'</p></div><label class="toggle">Efectos sonoros<input type="checkbox" id="online-sound" '+(draft.sound?'checked':'')+'></label><div class="section"><label>Paquetes</label><div class="chips">'+Object.keys(CARD_PACKS).map(p=>btn(E(p==='Sin filtro'?'Sin filtro 🔞':p),'pack:'+p,'chip '+(draft.packs.includes(p)?'selected':''))).join('')+'</div><p class="smalltext">Sin filtro 🔞: humor de adultos, citas y palabras picantes. Actívalo solo si todos estáis a gusto.</p><p class="smalltext">'+draft.packs.reduce((n,p)=>n+(CARD_PACKS[p]?.length||0),0)+' cartas seleccionadas · 3 palabras prohibidas por carta</p></div><div class="section"><label for="online-custom">Bromas internas (opcional)</label><textarea id="online-custom" placeholder="Palabra | prohibida 1, prohibida 2…\nUna por línea">'+E(draft.custom||'')+'</textarea></div>'+btn('Guardar ajustes','save-config','secondary wide')+'</section>'}
function gamePicker(){
 if(!snapshot.game)return '';
 const card=(id,icon,title,text)=>{const on=snapshot.game===id,body='<span class="game-pick-icon">'+icon+'</span><strong>'+title+'</strong><small>'+text+'</small>';return isHost()?btn(body,'game:'+id,'game-pick '+(on?'selected':'')):'<div class="game-pick '+(on?'selected':'')+'">'+body+'</div>'};
 return '<section class="panel stack"><h3>'+(isHost()?'Elige el juego':'Juego elegido')+'</h3><div class="grid">'+card('boca','🤫','Boca Cerrada','Palabras prohibidas')+card('impostor','🕵️','El Impostor','Pistas y votos')+card('telefono','✏️','Teléfono dibujado','Dibuja y adivina')+card('rondas','⏳','Tres rondas','Personajes por equipos')+'</div></section>';
}
function impPanel(){return '<section class="panel stack"><h3>Configurar El Impostor</h3>'+NDCImp.settingsHTML(impDraft,btn)+btn('Guardar ajustes','save-config','secondary wide')+'</section>'}
function minPlayers(){return isRd()?4:isTel()?3:isImp()?(+impDraft?.impostors===2?5:3):draft?.referee?3:2}
function lobby(){const count=snapshot.players.length;const minimum=isHost()?minPlayers():0;const qr=window.partyQR?.(invite(session.code))||'';return top('Sala de espera')+'<div class="stack" id="online-lobby"><section class="panel stack center"><span class="tag">CÓDIGO DE SALA</span><strong class="room-code">'+E(session.code)+'</strong>'+(isHost()?'<div class="online-qr">'+qr+'</div><p>Que tus amigos escaneen el QR con la cámara o introduzcan el código.</p>'+btn('Copiar enlace de invitación','copy-invite','secondary wide'):'<p>Espera a que '+E(snapshot.players.find(p=>p.id===snapshot.host)?.name||'el anfitrión')+' inicie la partida.</p>')+'</section><section class="panel stack"><div class="row"><h3>Jugadores</h3><span class="status">'+count+'/30</span></div>'+roster(false,isHost())+'</section>'+gamePicker()+btn('Cómo se juega','tutorial','secondary wide')+(isHost()?(snapshot.bingo?'':btn('🎵 Preparar bingo musical','bingo-open','secondary wide'))+(isRd()?NDCRondas.setup(impContext()):isTel()?NDCTel.setup(impContext()):isImp()?impPanel():settingsPanel())+btn(count<minimum?'Necesitáis '+minimum+' jugadores':'Empezar '+gameName(),'start','primary wide',count<minimum)+btn('Cerrar sala','close-room','secondary wide'):'<div class="notice">Ya estás dentro. No cierres esta pantalla.</div>')+renderError()+'</div>'}
const playerName=id=>snapshot.players.find(p=>p.id===id)?.name||'Jugador';
const roundInfo=()=> 'Ronda '+(Math.floor(snapshot.turn/Math.max(1,snapshot.players.length))+1)+'/'+snapshot.settings.rounds+' · Turno '+(snapshot.turn+1)+'/'+snapshot.maxTurns;
function liveControls(){return controller()?'<div class="row">'+btn(snapshot.phase==='paused'?'Reanudar':'Pausar',snapshot.phase==='paused'?'resume':'pause','secondary small')+(isHost()?btn('Gestionar','manage','secondary small'):'')+'</div>':isHost()?btn('Gestionar','manage','secondary small'):''}
function roleCard(){
 const r=role(),info=r==='teller'?['🎙️','EXPLICADOR',snapshot.referee?'Describe la palabra sin decir las prohibidas. El vigilante lleva los puntos.':'Describe y registra los aciertos.']:r==='referee'?['🛡️','VIGILANTE','Escucha, controla las reglas y toca el nombre de quien acierte. No puedes adivinar.']:['🙋','ADIVINADOR',snapshot.settings.answerMode==='buzzer'?'Pulsa cuando sepas la respuesta y dila en voz alta.':'Escucha y responde en voz alta. No necesitas tocar el móvil.'];
 return '<section class="role-banner role-'+r+'"><span class="role-icon" aria-hidden="true">'+info[0]+'</span><div><h2>'+info[1]+'</h2><p>'+info[2]+'</p></div></section>';
}
function roleNames(){return '<div class="role-names"><span>🎙️ Explica: <b>'+E(playerName(snapshot.active))+'</b></span>'+(snapshot.referee?'<span>🛡️ Vigila: <b>'+E(playerName(snapshot.referee))+'</b></span>':'')+'</div>'}
function visibleCard(c){const m=c.modifier;return '<article class="gamecard role-gamecard"><div class="type"><span>'+E(m?.type||'Clásica')+'</span><span>'+(m?.limit?'<span id="online-cardtimer"></span>':(m?.mult||1)+'× puntos')+'</span></div><div class="word">'+E(c.word)+'</div><div class="ban">'+c.ban.map(b=>'<div><b>×</b>'+E(b)+'</div>').join('')+'</div><div class="rule">'+E(m?.rule||'Sin decir la palabra ni las prohibidas. Tampoco sus variantes.')+'</div></article>'}
function publicChallenge(){const c=snapshot.challenge;return c?'<aside class="public-challenge"><span>⚡ RETO DE LA CARTA · '+E(c.type)+'</span><strong>'+E(c.rule)+'</strong>'+(c.mult>1?'<small>'+c.mult+'× puntos</small>':'')+'</aside>':''}
function play(){
 const a=isActive(), c=snapshot.card, m=c?.modifier, buzzer=snapshot.settings.answerMode==='buzzer';
 let html=top('En juego')+'<div class="stack">'+roleCard()+roleNames()+'<div class="game-top"><div class="row"><span class="tag">'+roundInfo()+'</span><span class="timer" id="online-timer"></span></div><div class="progress"><i id="online-progress"></i></div></div>'+liveControls();
 if(snapshot.phase==='paused')return html+'<section class="panel stack center"><div class="bigemoji">⏸️</div><h2>Partida en pausa</h2><p>'+(controller()?'Pulsa Reanudar cuando estéis listos.':'Espera a que reanuden el turno.')+'</p></section>'+renderError()+'</div>';
 if(c&&(a||isReferee())){
  html+=visibleCard(c);
  if(isReferee()){
   html+='<section class="panel stack judge-actions"><h3>¿Quién ha acertado?</h3>'+(buzzer?(snapshot.buzz?'<div class="notice"><b>'+E(playerName(snapshot.buzz))+'</b> ha pulsado primero.</div>':'<p class="smalltext">Esperando un pulsador.</p>'):'<p class="smalltext">Toca un nombre: ambos suman '+(m?.mult||1)+' y aparece la siguiente carta.</p>')+'<div class="judge-players">'+eligible().map(p=>btn('✓ '+E(p.name)+' <strong>+'+(m?.mult||1)+'</strong>','give-now:'+p.id+':'+snapshot.cardId,'judge-award',buzzer&&snapshot.buzz!==p.id)).join('')+'</div>'+(buzzer&&snapshot.buzz?btn('Respuesta incorrecta · liberar pulsador','release','secondary wide'):'')+'<div class="actions">'+btn('Pasar / nadie acierta','skip','secondary')+btn('Falta · −1 al explicador','foul','pink')+'</div></section>';
  }else if(canJudge()){
   html+=(buzzer&&snapshot.buzz?'<div class="notice"><b>'+E(playerName(snapshot.buzz))+'</b> ha pulsado primero.</div><div class="actions">'+btn('Fallo / liberar','release','secondary')+btn('¡Acierto!','award-buzz','green')+'</div>':'<div class="actions">'+btn('Pasar','skip','secondary')+btn('¡Acierto!','award','green')+'</div>')+btn('Palabra prohibida / falta','foul','pink wide');
  }else html+='<div class="notice">🛡️ '+E(playerName(snapshot.referee))+' decide los aciertos, las faltas y cuándo pasar.</div>';
  html+='<p class="foot">'+snapshot.hits+(snapshot.hits===1?' acierto · ':' aciertos · ')+snapshot.fouls+(snapshot.fouls===1?' falta · ':' faltas · ')+E(me()?.score||0)+' pts</p>';
 }else{
  html+=publicChallenge()+'<section class="panel stack center audience"><div class="bigemoji">'+(buzzer?'🔔':'👂')+'</div><h2>'+E(playerName(snapshot.active))+' está explicando</h2><p>'+ (buzzer?'Pulsa cuando sepas la respuesta.':'Escucha las pistas y responde en voz alta.')+'</p>'+(buzzer?(snapshot.buzz?'<div class="notice">'+(snapshot.buzz===snapshot.me?'¡Tienes prioridad! Di tu respuesta.':E(playerName(snapshot.buzz))+' tiene prioridad para responder.')+'</div>'+btn('¡LA SÉ!','buzz','buzz-button',true):btn('¡LA SÉ!','buzz','buzz-button')):'')+'</section><section class="panel"><div class="row"><h3>Marcador</h3><strong>'+E(me()?.score||0)+' pts</strong></div>'+roster(true)+'</section>'
 }
 return html+renderError()+'</div>'
}
function ready(){return top('Siguiente turno')+'<div class="stack">'+roleCard()+roleNames()+'<section class="panel stack center"><span class="tag">'+roundInfo()+'</span><h2>'+E(playerName(snapshot.active))+' explica</h2><p>'+(controller()?'Pulsa cuando estéis todos preparados.':'Espera a que empiece el turno.')+'</p>'+(controller()?btn('Empezar turno','begin','primary wide'):'')+btn('Cómo se juega','tutorial','secondary wide')+'</section><section class="panel"><h3>Marcador</h3>'+roster(true)+'</section>'+(isHost()?btn('Gestionar partida','manage','secondary wide'):'')+renderError()+'</div>'}
function summary(){return top('Turno terminado')+'<div class="stack"><section class="panel stack center"><span class="tag">'+roundInfo()+'</span><div class="bigemoji">⏱️</div><h2>'+E(playerName(snapshot.active))+'</h2><h1 style="font-size:44px;color:var(--green)">'+snapshot.hits+'</h1><p>Aciertos · '+snapshot.skips+' saltadas · '+snapshot.fouls+' faltas</p>'+(controller()?btn(snapshot.turn+1>=snapshot.maxTurns?'Ver clasificación final':'Siguiente jugador','next','primary wide'):'<p>Esperando al siguiente turno…</p>')+'</section><section class="panel"><h3>Marcador</h3>'+roster(true)+'</section>'+(isHost()?btn('Gestionar','manage','secondary wide'):'')+renderError()+'</div>'}
function finished(){let max=Math.max(...snapshot.players.map(p=>p.score)),w=snapshot.players.filter(p=>p.score===max);return top('Clasificación final')+'<div class="stack"><section class="hero center"><div class="bigemoji">🏆</div><div class="tag">'+(w.length>1?'Empate':'Ganador')+'</div><h1 style="font-size:36px;max-width:none;overflow-wrap:anywhere">'+E(w.map(p=>p.name).join(' y '))+'</h1><strong>'+max+(max===1?' punto':' puntos')+'</strong></section><div class="panel">'+roster(true)+'</div>'+(isHost()?btn('Jugar otra partida','lobby','primary wide')+btn('Gestionar','manage','secondary wide'):'<p class="center">Esperando al anfitrión.</p>')+renderError()+'</div>'}
function render(){
 if(!active)return;
 if(screen==='create'||screen==='join'){
  const create=screen==='create';shell(top(create?'Crear sala':'Unirse a sala')+'<div class="stack"><section class="panel stack"><div class="bigemoji center">'+(create?'🎮':'👋')+'</div><p>'+ (create?'Crea una sala y comparte el QR con el grupo.':'Introduce tu nombre y el código que te ha dado el anfitrión.')+'</p><label for="online-name">Tu nombre</label><input id="online-name" maxlength="24" autocomplete="nickname" placeholder="Ej. Sergio" value="'+E(create?createdName:joinName)+'" '+(busy?'disabled':'')+'>'+(create?'':'<label for="online-code">Código de sala</label><input id="online-code" maxlength="6" autocapitalize="characters" autocomplete="off" placeholder="ABC123" value="'+E(joinCode)+'" '+(busy?'disabled':'')+'>')+btn(busy?'Conectando…':create?'Crear sala':'Unirme a la sala',create?'create-submit':'join-submit','primary wide',busy)+renderError()+'</section>'+btn('Volver','home','secondary wide')+'</div>');return
 }
 if(screen==='connecting'||screen==='retry'||screen==='closed'){shell(top(screen==='closed'?'Sala no disponible':'Conectando')+'<div class="stack"><section class="panel stack center"><div class="bigemoji">'+(screen==='closed'?'👋':'🔄')+'</div><h2>'+ (screen==='closed'?'La sala ha terminado':busy?'Un momento…':'No pudimos conectar')+'</h2>'+renderError()+(screen==='retry'?btn('Reintentar','resume-session','primary wide'):'')+btn('Volver al menú','home','secondary wide')+'</section></div>');return}
 if(!snapshot)return;
 const ph=snapshot.phase;
 if(bingoOpen){shell(NDCBingo.view(impContext())+leaveButton());if(busy)setBusy(true);return}
 const body=ph==='lobby'?lobby():snapshot.waiting?waitingRoom():ph.startsWith('tel_')?NDCTel.view(impContext()):ph.startsWith('rd_')?NDCRondas.view(impContext()):isImp()&&ph!=='finished'?NDCImpostorRoom.view(impContext()):ph==='ready'?ready():ph==='summary'?summary():ph==='finished'?finished():play();
 shell(NDCBingo.bar(impContext())+body+leaveButton());
 if(busy)setBusy(true)
}
const leaveButton=()=>isHost()?'':'<div class="stack leave-room">'+btn('Salir de la sala','leave','secondary wide')+'</div>';
async function leaveRoom(){
 if(!await run('leave',{},{noSchedule:true})){schedule();return}
 remove(localStorage,savedKey);returnHome();
}
function waitingRoom(){return top('Ya estás dentro')+'<div class="stack"><section class="panel stack center"><div class="bigemoji">🍿</div><p>Hay una partida en marcha. Entrarás en la siguiente.</p>'+(snapshot.bingo?'<p>Tu cartón de bingo ya está listo.</p>':'')+'</section>'+renderError()+'</div>'}
function impContext(){return {snapshot,E,btn,top,renderError,isHost:isHost(),run,render}}
function updateClock(){
 if(!snapshot)return;const t=document.getElementById('online-timer');if(!t)return;
 const now=Date.now()+offset;const ms=snapshot.phase==='paused'?snapshot.remaining:Math.max(0,(snapshot.deadline||now)-now);
 t.textContent=Math.ceil(ms/1000)+' s';t.classList.toggle('danger',ms<=10000);
 NDCTel.tick(snapshot,now,run);
 const bar=document.getElementById('online-progress');if(bar)bar.style.width=Math.max(0,Math.min(100,ms/(snapshot.settings.seconds*1000)*100))+'%';
 const ct=document.getElementById('online-cardtimer');if(ct)ct.textContent='⚡ '+Math.ceil(Math.max(0,(snapshot.cardDeadline||now)-now)/1000)+' s';
}
function renderModal(){
 document.querySelector('.overlay')?.remove();if(!modal)return;
 let html='';
 if(modal==='claim'&&snapshot.claim){const link=invite(session.code)+'&claim='+snapshot.claim.code;html='<h2>Recuperar el sitio de '+E([...snapshot.players,...snapshot.queue].find(p=>p.id===snapshot.claim.id)?.name||'')+'</h2><p>Que escanee este QR con su móvil. Sirve una vez y caduca en 10 minutos.</p><div class="online-qr">'+(window.partyQR?.(link)||E(link))+'</div>'+btn('Hecho','close-modal','primary wide')}
 else if((modal==='tutorial'||modal==='start-guide')&&isRd())html='<h2>Cómo se juega</h2>'+NDCRondas.rules+(modal==='start-guide'?btn('¡Entendido! Empezar partida','start-confirm','primary wide')+btn('Volver','close-modal','secondary wide'):btn('Entendido','close-modal','primary wide'));
 else if((modal==='tutorial'||modal==='start-guide')&&isTel())html='<h2>Cómo se juega</h2>'+NDCTel.rules+(modal==='start-guide'?btn('¡Entendido! Empezar partida','start-confirm','primary wide')+btn('Volver','close-modal','secondary wide'):btn('Entendido','close-modal','primary wide'));
 else if((modal==='tutorial'||modal==='start-guide')&&isImp())html='<h2>Cómo se juega El Impostor</h2>'+NDCImp.rules(isHost()&&snapshot.phase==='lobby'?impDraft.voting:snapshot.impSettings.voting)+(modal==='start-guide'?btn('¡Entendido! Empezar partida','start-confirm','primary wide')+btn('Volver a ajustes','close-modal','secondary wide'):btn('Entendido','close-modal','primary wide'));
 else if(modal==='tutorial'||modal==='start-guide'){const withReferee=(snapshot.phase==='lobby'&&isHost())?draft.referee:snapshot.settings.referee;html='<h2>Cómo se juega</h2><p>Gana quien consiga más puntos. En cada turno cambian los roles.</p><div class="guide-role role-teller"><b>🎙️ Explicador</b><p>Describe la palabra sin decir las prohibidas. Cumple los retos especiales.</p></div>'+(withReferee?'<div class="guide-role role-referee"><b>🛡️ Vigilante</b><p>Ve la carta, no adivina. Toca el nombre de quien acierta, pasa la carta o marca una falta (−1 al explicador).</p></div>':'<p>Sin vigilante: el explicador valida los aciertos y las faltas. Si el anfitrión activa el vigilante, será este quien decida.</p>')+'<div class="guide-role role-guesser"><b>🙋 Adivinadores</b><p>'+( ((snapshot.phase==='lobby'&&isHost())?draft.answerMode:snapshot.settings.answerMode)==='buzzer'?'Pulsa cuando sepas la palabra y responde en voz alta.':'Responded en voz alta. No hace falta tocar el móvil.')+'</p></div><p><strong>Puntos:</strong> +1 para quien explica y +1 para quien acierta. Las cartas dobles valen +2. Pasar no suma. Los retos de cada carta son visibles para todos; la palabra es secreta.'+(withReferee?' Todos vigilan y explican el mismo número de turnos.':'')+'</p>'+ (modal==='start-guide'?btn('¡Entendido! Empezar partida','start-confirm','primary wide')+btn('Volver a ajustes','close-modal','secondary wide'):btn('Entendido','close-modal','primary wide'))}
 if(modal==='award'){html='<h2>¿Quién ha acertado?</h2><p>Selecciona a quien respondió correctamente.</p>'+eligible().map(p=>btn(E(p.name),'give:'+p.id,'wide')).join('')+btn('Cancelar','close-modal','secondary wide')}
 if(modal==='manage'){html='<h2>Gestionar partida</h2><p>Corrige puntos o controla el turno.</p>'+roster(true,true)+ (snapshot.queue?.length?'<p class="smalltext">Esperando para entrar:</p>'+snapshot.queue.map(p=>'<div class="row"><span>'+E(p.name)+'</span>'+btn('📲','reseat:'+p.id,'secondary mini')+'</div>').join(''):'')+'<p class="smalltext">📲 pasa el sitio de alguien a otro móvil.</p>'+ (['playing','paused','ready'].includes(snapshot.phase)?btn('Terminar turno','end','secondary wide'):'')+btn('🎵 Bingo musical','bingo-open','secondary wide')+btn('Volver a la sala de espera','confirm-lobby','secondary wide')+btn('Cerrar sala','close-room','pink wide')+btn('Seguir jugando','close-modal','primary wide')}
 if(modal==='confirm-lobby')html='<h2>¿Volver a sala de espera?</h2><p>La partida actual termina. Podrás configurar otra y conservar los jugadores conectados.</p>'+btn('Volver a la sala','lobby','primary wide')+btn('Cancelar','close-modal','secondary wide');
 if(modal==='close')html='<h2>¿Cerrar la sala?</h2><p>Los demás ya no podrán seguir jugando en esta sala.</p>'+btn('Cerrar definitivamente','close-confirm','pink wide')+btn('Cancelar','close-modal','secondary wide');
 if(modal==='leave')html='<h2>¿Salir de la sala?</h2><p>Dejas la partida y tu cartón de bingo. Para volver tendrás que unirte otra vez con el código.</p>'+btn('Sí, salir de la sala','leave-confirm','pink wide')+btn('Seguir jugando','close-modal','primary wide');
 if(modal==='exit')html='<h2>¿Salir al menú?</h2><p>La sala no se cerrará. Puedes volver con «Reanudar mi sala».</p>'+btn('Salir al menú','exit-confirm','primary wide')+btn('Seguir jugando','close-modal','secondary wide');
 const el=document.createElement('div');el.className='overlay';el.innerHTML='<section class="modal online-modal" role="dialog" aria-modal="true">'+html+'</section>';app.append(el)
}
function customDeck(){return (draft.custom||'').split('\n').map(l=>{const [w,...rest]=l.split('|');return {word:w.trim(),ban:rest.join('|').split(',').map(p=>p.trim()).filter(Boolean),pack:'Personalizado'}}).filter(c=>c.word&&c.ban.length)}
async function startRoom(){
 if(isRd()){if(snapshot.players.length<4){showError('Necesitáis al menos 4 jugadores.');return}await run('start',NDCRondas.options());return}
 if(isTel()){if(snapshot.players.length<3){showError('Necesitáis al menos 3 jugadores.');return}await run('start',{seconds:NDCTel.seconds()});return}
 if(isImp()){
  if(snapshot.players.length<minPlayers()){showError('Necesitáis al menos '+minPlayers()+' jugadores.');return}
  if(NDCImp.count(impDraft)<6){modal=null;document.querySelector('.overlay')?.remove();showError('Hacen falta al menos seis palabras distintas.');return}
  if(await run('imp_config',{settings:impDraft},{noSchedule:true})){configDirty=false;await run('start',{words:NDCImp.words(impDraft)})}
  return;
 }
 if(draft.referee&&snapshot.players.length<3){showError('Con vigilante necesitáis al menos tres jugadores.');return}
 if(!draft.packs.length){showError('Elige al menos un paquete.');return}
 const deck=[...draft.packs.flatMap(p=>CARD_PACKS[p]||[]),...customDeck()];
 if(await run('config',{settings:draft},{noSchedule:true})){configDirty=false;await run('start',{deck});}
}
function setDraft(key,v){draft[key]=key==='referee'?v==='true':['seconds','rounds','chaos'].includes(key)?+v:v;configDirty=true;render()}
function action(a){const [op,arg,v]=a.split(':');if(busy&&op!=='home')return;
 if(op.startsWith('rd-')){NDCRondas.action(op,arg,impContext());return}
 if(op.startsWith('tel-')){NDCTel.action(op,arg,impContext());return}
 if(op==='bingo-open'||op==='bingo-back'){bingoOpen=op==='bingo-open';modal=null;render();window.scrollTo(0,0);schedule();return}
 if(op.startsWith('bingo-')){NDCBingo.action(op,arg,impContext());return}
 if(op==='reseat'){run('reseat',{id:arg}).then(ok=>{if(ok){modal='claim';renderModal()}});return}
 if(op.startsWith('imp-')){NDCImpostorRoom.action(op,a.slice(op.length+1),impContext());return}
 switch(op){
 case 'game':if(arg!==snapshot.game)run('game',{game:arg});break;
 case 'idraft':case 'ipack':NDCImp.change(impDraft,op,arg,v);configDirty=true;render();break;
 case 'create':entry('create');break;case 'join':entry('join',qs.get('room')||'');break;
 case 'resume-last':{const s=last();if(s)resume(s);else entry('join');break}
 case 'resume-session':if(session)resume(session);break;
 case 'create-submit':connect('create');break;case 'join-submit':connect('join');break;
 case 'home':if(own()){modal='exit';renderModal()}else returnHome();break;
 case 'exit-confirm':returnHome();break;
 case 'leave':modal='leave';renderModal();break;
 case 'leave-confirm':leaveRoom();break;
 case 'copy-invite':{const link=invite(session.code);if(navigator.clipboard)navigator.clipboard.writeText(link).then(()=>{const b=document.querySelector('[data-online=copy-invite]');if(b)b.textContent='¡Enlace copiado!'}).catch(()=>prompt('Copia la invitación:',link));else prompt('Copia la invitación:',link);break}
 case 'draft':setDraft(arg,v);break;case 'pack':draft.packs=draft.packs.includes(arg)?draft.packs.filter(x=>x!==arg):[...draft.packs,arg];configDirty=true;render();break;
 case 'save-config':run(isImp()?'imp_config':'config',{settings:isImp()?impDraft:draft}).then(ok=>{if(ok){configDirty=false;const b=document.querySelector('[data-online=save-config]');if(b)b.textContent='✓ Ajustes guardados'}});break;
 case 'tutorial':modal='tutorial';renderModal();break;
 case 'start':modal='start-guide';renderModal();break;
 case 'start-confirm':startRoom();break;
 case 'begin':case 'pause':case 'resume':case 'next':case 'end':case 'lobby':run(op);break;
 case 'kick':run('kick',{id:arg});break;
 case 'adjust':run('adjust',{id:arg,delta:+v},{keepModal:true});break;
 case 'buzz':case 'skip':case 'foul':case 'release':run(op,{cardId:snapshot.cardId});break;
 case 'award-buzz':if(snapshot.buzz)run('award',{id:snapshot.buzz,cardId:snapshot.cardId});break;
 case 'award':modal='award';modalCard=snapshot.cardId;renderModal();break;
 case 'give-now':run('award',{id:arg,cardId:v});break;
 case 'give':run('award',{id:arg,cardId:modalCard});break;
 case 'manage':modal='manage';renderModal();break;
 case 'confirm-lobby':modal='confirm-lobby';renderModal();break;
 case 'close-room':modal='close';renderModal();break;
 case 'close-confirm':run('close');break;
 case 'close-modal':modal=null;document.querySelector('.overlay')?.remove();break;
 }
}
app.addEventListener('click',e=>{const b=e.target.closest('[data-online]');if(b&&!b.disabled)action(b.dataset.online)});
app.addEventListener('input',e=>{if(!active)return;const t=e.target;NDCTel.input(t);NDCRondas.input(t);NDCBingo.input(t);if(t.id==='online-name'){if(screen==='create')createdName=t.value;else joinName=t.value}else if(t.id==='online-code'){joinCode=t.value.toUpperCase().replace(/[^A-Z0-9]/g,'');t.value=joinCode}else if(t.id==='online-chaos'){draft.chaos=+t.value;document.getElementById('online-chaos-value').textContent=t.value+'%';configDirty=true}else if(t.id==='online-custom'){draft.custom=t.value;configDirty=true}else if(t.id==='online-sound'){draft.sound=t.checked;configDirty=true}else if(t.id==='imp-custom'&&impDraft){impDraft.custom=t.value;document.getElementById('imp-count').textContent=NDCImp.count(impDraft);configDirty=true}});
app.addEventListener('keydown',e=>{if(active&&e.key==='Enter'&&(e.target.id==='online-name'||e.target.id==='online-code')){e.preventDefault();if(screen==='create')connect('create');else if(screen==='join')connect('join')}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&own()&&!busy){clearTimeout(pollTimer);refresh()}});
window.PartyOnline={busyScreen:()=>active,boot(){let code=(qs.get('room')||'').toUpperCase();if(code&&qs.get('claim')){claim(code,qs.get('claim'));return}const s=read(sessionStorage,savedKey)||(code&&last()?.code===code?last():null);if(s&&(!code||s.code===code)){resume(s);return}if(code){entry('join',code)}else home()},last:()=>!!last()};
PartyOnline.boot();
})();
