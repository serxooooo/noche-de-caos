/* Bingo musical inside a shared room. Cards and marks live on the server. */
(()=>{
'use strict';
// The setup is remembered on the host's phone so a reload does not lose the pasted playlist.
const KEY='ndc-bingo-setup';
let saved={};try{saved=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
const SIZES=[4,6,9,12,16];
let text=saved.text||'',user=saved.user||'',size=SIZES.includes(saved.size)?saved.size:6,stopping=false,restarting=false,people=2;
let round=null,seen=new Set(),said=new Set(),hideTimer=0;
const remember=()=>{try{localStorage.setItem(KEY,JSON.stringify({text,user,size}))}catch{}};
// Median number of songs until somebody fills a card, with songs of about 3.3 minutes.
function minutes(total,card,players){
 if(total<card*2)return 0;
 for(let m=card;m<=total;m++){
  let p=1;for(let i=0;i<card;i++)p*=(m-i)/(total-i);
  if(1-(1-p)**players>=.5)return Math.round(m*3.3/5)*5;
 }
 return Math.round(total*3.3/5)*5;
}
function estimate(){
 const n=parse(text).length,t=minutes(n,size,people);
 return t?'⏱️ Con '+n+' canciones y cartones de '+size+', el primer bingo saldrá en unos '+t+' minutos.':n+' canciones. Para cartones de '+size+' hacen falta al menos '+size*2+'.';
}

// Accepts "Título - Artista" lines, or a CSV export with "Track Name" and "Artist Name(s)" columns.
function csvRow(line){
 const out=[];let cell='',quoted=false;
 for(let i=0;i<line.length;i++){
  const ch=line[i];
  if(quoted){if(ch==='"'){if(line[i+1]==='"'){cell+='"';i++}else quoted=false}else cell+=ch}
  else if(ch==='"')quoted=true;
  else if(ch===','||ch===';'){out.push(cell);cell=''}
  else cell+=ch;
 }
 out.push(cell);return out;
}
function parse(raw){
 const lines=String(raw).split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
 if(!lines.length)return [];
 const head=csvRow(lines[0]).map(h=>h.replace(/^\ufeff/,'').trim().toLowerCase());
 const ti=head.findIndex(h=>h==='track name'||h==='nombre de la canción'),ai=head.findIndex(h=>h.startsWith('artist name')||h.startsWith('nombre del artista')||h.startsWith('nombre(s) del artista'));
 const rows=ti>=0?lines.slice(1).map(l=>{const c=csvRow(l);return {t:c[ti]||'',a:ai>=0?c[ai]||'':''}})
  :lines.map(l=>{const [t,...rest]=l.replace(/^\d+[.)]\s+/,'').split(/\s+[-–—]\s+/);return {t,a:rest.join(' - ')}});
 const seen=new Set();
 return rows.filter(s=>{const k=(s.t+'|'+s.a).toLowerCase();if(!s.t||seen.has(k))return false;seen.add(k);return true});
}
const mine=b=>b.card.filter(s=>s?.hit).length;
// Every phone reads the host's public ListenBrainz history and tells the room what is new.
// It is done here because ListenBrainz refuses most requests coming from the server.
let checked=0,sent='',heardRound=null,problem='',heardNow='',reading=false;
async function listen(b,report,get=fetch){
 if(!b?.listener||reading)return;
 if(heardRound!==b.round){heardRound=b.round;sent='';checked=0;problem='';heardNow=''}
 // ListenBrainz allows 30 requests every 10 s per network, shared by phones on the same wifi.
 if(Date.now()-checked<Math.max(5000,(b.board?.length||0)*900))return;
 reading=true;checked=Date.now();
 try{
  const base='https://api.listenbrainz.org/1/user/'+encodeURIComponent(b.listener)+'/';
  const read=async path=>{const r=await get(base+path,{signal:AbortSignal.timeout?.(8000)});if(!r.ok)throw r.status;return (await r.json()).payload?.listens||[]};
  const [past,now]=await Promise.all([read('listens?count=100'),read('playing-now')]);
  const since=Math.floor(b.round/1000);
  const track=l=>({name:l.track_metadata?.track_name||'',artist:l.track_metadata?.artist_name||''});
  const data={round:b.round,tracks:[...past.filter(l=>l.listened_at>=since).reverse(),...now].map(track),playing:now[0]?track(now[0]):null};
  const sig=JSON.stringify(data);
  problem='';
  heardNow=data.playing?'ListenBrainz oye ahora: '+data.playing.name:'ListenBrainz no ve nada sonando ahora.';
  if(data.tracks.length&&sig!==sent&&await report(data))sent=sig;
 }catch(e){problem=e===404?'Ese usuario de ListenBrainz no existe.':'ListenBrainz no responde.'}
 finally{reading=false}
}
// Pops up when one of the songs on this phone's card starts to count.
function notify(b,open){
 if(!b){round=null;seen=new Set();said=new Set();close();return}
 const hits=b.card.filter(s=>s?.hit),key=s=>s.t+'|'+s.a;
 const wins=[...b.lines.map(n=>n+' ha hecho LÍNEA'),...b.fulls.map(n=>n+' ha cantado BINGO')];
 if(round!==b.round){
  // Opening the page must not announce what was already marked.
  const first=round===null;round=b.round;seen=new Set(first?hits.filter(s=>s.auto).map(key):[]);said=new Set(first?wins:[]);
 }
 // Ticking your own square needs no announcement.
 const fresh=hits.filter(s=>s.auto&&!seen.has(key(s)));
 const news=wins.filter(w=>!said.has(w));
 if(!fresh.length&&!news.length)return;
 fresh.forEach(s=>seen.add(key(s)));news.forEach(w=>said.add(w));
 close();
 const el=document.createElement('div');el.className='bingo-pop';el.setAttribute('role','status');
 const card=document.createElement('button');
 const line=(tag,value)=>{const n=document.createElement(tag);n.textContent=value;card.appendChild(n)};
 news.forEach(w=>line('strong',(w.endsWith('BINGO')?'🏆 ':'📏 ')+w.toUpperCase()));
 if(fresh.length){line('span','🎵 ¡La tienes!');line('strong',fresh.map(s=>s.t).join(' · '))}
 line('small','Llevas '+mine(b)+' de '+b.size+' · toca para ver tu cartón');
 card.onclick=()=>{close();open()};
 el.appendChild(card);document.body.appendChild(el);
 navigator.vibrate?.([200,100,200]);
 hideTimer=setTimeout(close,9000);
}
function close(){clearTimeout(hideTimer);document.querySelector('.bingo-pop')?.remove()}
function bar(c){
 const s=c.snapshot,b=s.bingo;
 if(!b)return '';
 const now=b.card.find(x=>x?.now);
 return '<button class="bingo-bar'+(now?' now':'')+'" data-online="bingo-open"><span>'+(now?'✨ ¡Esta canción la tienes!':'🎵 Mi cartón nº '+s.number)+'</span><strong id="bingo-bar-count">'+mine(b)+'/'+b.size+'</strong><span>Ver ▲</span></button>';
}
function setup(c){
 const {btn,E}=c;people=Math.max(2,c.snapshot.players.length+c.snapshot.queue.length);
 return '<section class="panel stack bingo-setup"><h3>Preparar el bingo</h3><p class="smalltext">Pega la lista que vais a escuchar, una canción por línea: <b>Título - Artista</b>. También vale un CSV exportado de la playlist.</p><textarea id="bingo-songs" rows="8" placeholder="Despechá - Rosalía\nLa Bicicleta - Carlos Vives">'+E(text)+'</textarea><label>Canciones por cartón</label><div class="options">'+SIZES.map(v=>btn(v===6?'6 (3×3)':String(v),'bingo-size:'+v,v===size?'selected':'')).join('')+'</div><p class="smalltext">El de 6 es un cartón de 3×3 con tres huecos tapados.</p><div class="notice" id="bingo-estimate">'+estimate()+'</div><p class="smalltext">Cuanto más corta la playlist o más pequeño el cartón, antes termina.</p><label for="bingo-user">Usuario de ListenBrainz (opcional)</label><input id="bingo-user" maxlength="64" autocapitalize="off" autocomplete="off" value="'+E(user)+'" placeholder="Para que se marque solo"><p class="smalltext">Crea una cuenta gratis en listenbrainz.org y conecta Spotify (Settings → Music services). Sin usuario, marcas cada canción con un toque.</p>'+btn('Repartir cartones','bingo-start','primary wide')+'</section>';
}
function view(c){
 const s=c.snapshot,b=s.bingo,{E,btn,isHost}=c;
 // Re-rendering must not fold the list the host is marking from.
 const open=document.querySelector('.bingo-songs')?.open;
 const playing=s.phase!=='lobby'&&!s.waiting;
 let h=c.top('Bingo musical')+'<div class="stack">'+btn(playing?'🎮 Hay una partida en marcha · Volver':'← Volver a la sala','bingo-back',playing?'primary wide':'secondary wide');
 if(!b)return h+(isHost?setup(c):'<section class="panel center"><p>El anfitrión todavía no ha empezado el bingo.</p></section>')+c.renderError()+'</div>';
 const winners=(list,label)=>list.length?'<div class="notice">'+label+': <b>'+list.map(E).join(', ')+'</b></div>':'';
 h+='<section class="panel stack"><div class="row"><span class="tag">Tu cartón nº '+s.number+'</span><strong>'+mine(b)+'/'+b.size+'</strong></div><div class="bingo-card" style="--cols:'+b.cols+'">'+b.card.map((x,i)=>!x?'<div class="bingo-cell free">★</div>':'<button class="bingo-cell '+(x.hit?'hit':'')+(x.now?' now':'')+'" data-online="bingo-own:'+i+'" aria-pressed="'+x.hit+'"><b>'+E(x.t)+'</b><small>'+E(x.a)+'</small></button>').join('')+'</div><p class="smalltext">Toca una canción para marcarla tú. Toca otra vez para quitar tu marca.</p>'+(b.auto?'<p class="smalltext" role="status">'+E(problem||heardNow||'Conectando con ListenBrainz…')+'</p>':'')+'</section>'
  +winners(b.fulls,'🏆 Bingo')+winners(b.lines,'📏 Línea')
  +'<section class="panel stack"><h3>Últimas que han sonado</h3>'+(b.recent.length?b.recent.map(x=>'<div class="scoreline"><span>'+E(x.t)+' <span class="muted smalltext">'+E(x.a)+'</span></span></div>').join(''):'<p class="smalltext">Todavía ninguna.</p>')+'<p class="smalltext">'+b.count+' de '+b.total+' canciones</p></section>'
  +'<section class="panel stack"><h3>Cómo va cada uno</h3>'+b.board.map(p=>'<div class="bingo-row"><span>Nº '+p.number+' · '+E(p.name)+(p.full?' 🏆':p.line?' 📏':'')+'</span><i><em style="width:'+Math.round(p.hits/b.size*100)+'%"></em></i><strong>'+p.hits+'/'+b.size+'</strong></div>').join('')+'</section>';
 if(isHost){
  h+=(b.auto?'<div class="notice">'+(problem?'⚠️ '+E(problem):'Marcado automático con ListenBrainz: '+E(b.listener)+'. Puede tardar un poco.')+'</div>':'')
   +'<details class="panel bingo-songs" '+(open?'open':'')+'><summary>Marcar canciones a mano</summary><div class="stack">'+b.songs.map((x,i)=>btn((x.on?'✓ ':'')+E(x.t)+(x.a?' · '+E(x.a):''),'bingo-mark:'+i,'wide '+(x.on?'selected':'secondary'))).join('')+'</div></details>'
   +btn(restarting?'Toca otra vez para empezar de cero':'🔁 Reiniciar con cartones nuevos','bingo-restart','secondary wide')
   +btn(stopping?'Toca otra vez para borrar el bingo':'Terminar bingo','bingo-stop','pink wide');
 }
 return h+c.renderError()+'</div>';
}
function action(op,arg,c){
 if(op!=='bingo-stop')stopping=false;
 if(op!=='bingo-restart')restarting=false;
 if(op==='bingo-size'){size=+arg;remember();c.render()}
 else if(op==='bingo-start')c.run('bingo_start',{songs:parse(text),size,listener:user.trim()});
 else if(op==='bingo-restart'){
  const b=c.snapshot.bingo;
  if(restarting){restarting=false;c.run('bingo_start',{songs:b.songs.map(({t,a})=>({t,a})),size:b.size,listener:b.listener})}else{restarting=true;c.render()}
 }
 else if(op==='bingo-own')c.run('bingo_own',{round:c.snapshot.bingo.round,cell:+arg});
 else if(op==='bingo-mark')c.run('bingo_mark',{i:+arg});
 else if(op==='bingo-stop'){if(stopping){stopping=false;c.run('bingo_stop')}else{stopping=true;c.render()}}
}
function input(t){
 if(t.id==='bingo-songs'){text=t.value;const el=document.getElementById('bingo-estimate');if(el)el.textContent=estimate()}
 else if(t.id==='bingo-user')user=t.value;
 else return;
 remember();
}
window.NDCBingo={bar,view,action,input,mine,notify,listen};
})();
