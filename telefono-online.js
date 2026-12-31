/* Teléfono dibujado: write, draw, guess, and reveal what survived. */
(()=>{
'use strict';
const COLORS=['#16141f','#e5484d','#2f7bf6','#23a55a','#f5a524','#8e4ec6','#8d5a3b','#ffffff'];
const WIDTHS=[3,8,20],MAX=2600;
let seconds=45,sentFor='',key='',strokes=[],text='',color=0,width=1,current=null,revealed='';

function sync(s){const k=s.code+':'+s.tel.id+':'+s.tel.step;if(k!==key){key=k;strokes=[];text='';current=null;color=0;width=1}}
const count=s=>s.tel.done.length+'/'+s.tel.order.length+' han enviado';
const canvas=attr=>'<canvas class="tel-canvas" width="512" height="512" '+attr+'></canvas>';

function view(c){
 const s=c.snapshot,t=s.tel,{E,btn,isHost}=c;
 if(!t)return c.top('Teléfono dibujado')+'<div class="stack"><p class="center">Cargando…</p></div>';
 const manage=isHost?btn('Gestionar partida','manage','secondary wide'):'';
 if(s.phase==='tel_show'){
  const last=t.album===t.albums-1&&t.shown===t.length;
  const label={write:'escribió',draw:'dibujó',guess:'entendió'};
  return c.top('El resultado')+'<div class="stack"><span class="tag">Historia '+(t.album+1)+' de '+t.albums+' · empezó '+E(t.owner)+'</span>'+t.items.map((x,i)=>'<section class="panel stack tel-item"><p class="smalltext">'+E(x.by)+' '+label[x.type]+'</p>'+(x.skipped?'<p>⏭️ Se quedó sin enviar</p>':x.type==='draw'?canvas('data-item="'+i+'"'):'<h2>'+E(x.text)+'</h2>')+'</section>').join('')+(isHost?(last?btn('Jugar otra vez o cambiar de juego','lobby','primary wide'):btn(t.shown<t.length?'Ver siguiente':'Siguiente historia','tel-next','primary wide')):'<p class="center">El anfitrión va pasando. Mirad todos.</p>')+manage+c.renderError()+'</div>';
 }
 sync(s);
 const titles={tel_write:'Escribe una frase',tel_draw:'Dibuja esto',tel_guess:'¿Qué es esto?'};
 let h=c.top(titles[s.phase])+'<div class="stack" id="tel-turn"><div class="row"><span class="tag">Turno '+(t.step+1)+' de '+t.steps+'</span>'+(s.phase==='tel_draw'&&s.deadline?'<span class="timer" id="online-timer"></span>':'')+'</div>';
 if(t.submitted)h+='<section class="panel stack center"><div class="bigemoji">⏳</div><h2>Enviado</h2><p>Esperando al resto…</p></section>';
 else if(s.phase==='tel_draw'){
  const p=t.prompt;
  h+='<section class="panel center">'+(p?.skipped?'<h2>No llegó nada. Dibuja lo que quieras.</h2>':'<h2>'+E(p?.text||'')+'</h2>')+'</section>'+canvas('id="tel-pad"')
   +'<div class="tel-tools">'+COLORS.map((col,i)=>'<button class="tel-color '+(i===color?'selected':'')+'" data-online="tel-color:'+i+'" style="background:'+col+'" aria-label="Color '+(i+1)+'"></button>').join('')+'</div>'
   +'<div class="options">'+['Fino','Medio','Gordo'].map((l,i)=>btn(l,'tel-width:'+i,i===width?'selected':'')).join('')+'</div>'
   +'<div class="actions">'+btn('Deshacer','tel-undo','secondary')+btn('Borrar','tel-clear','secondary')+'</div>'+btn('Enviar dibujo','tel-send','primary wide');
 }else{
  if(s.phase==='tel_guess')h+=t.prompt?.skipped?'<div class="notice">No llegó ningún dibujo. Invéntate algo.</div>':canvas('data-prompt="1"');
  h+='<input id="tel-text" maxlength="90" autocomplete="off" placeholder="'+(s.phase==='tel_write'?'Un pingüino pidiendo una hipoteca':'Yo creo que es…')+'" value="'+E(text)+'">'+btn('Enviar','tel-send','primary wide');
 }
 return h+'<p class="smalltext center" id="tel-count">'+count(s)+'</p>'+(isHost?btn('Saltar a quien falta','tel-skip','secondary wide'):'')+manage+c.renderError()+'</div>';
}

function paint(ctx,list){
 ctx.fillStyle='#fff';ctx.fillRect(0,0,512,512);ctx.lineCap=ctx.lineJoin='round';
 for(const s of list){
  ctx.strokeStyle=COLORS[s.c];ctx.lineWidth=WIDTHS[s.w]*2;ctx.beginPath();ctx.moveTo(s.p[0]*2,s.p[1]*2);
  if(s.p.length===2)ctx.lineTo(s.p[0]*2+.1,s.p[1]*2);
  for(let i=2;i<s.p.length;i+=2)ctx.lineTo(s.p[i]*2,s.p[i+1]*2);
  ctx.stroke();
 }
}
const redraw=()=>{const el=document.getElementById('tel-pad');if(el)paint(el.getContext('2d'),strokes)};

// Called after every render: canvases are new elements, the strokes are not.
function mount(s){
 const t=s?.tel;if(!t)return;
 // Bring each newly revealed step into view.
 const step=s.phase==='tel_show'?t.id+':'+t.album+':'+t.shown:'';
 if(step&&step!==revealed&&t.shown>1)[...document.querySelectorAll('.tel-item')].pop()?.scrollIntoView({behavior:'smooth',block:'nearest'});
 else if(step&&step!==revealed)window.scrollTo(0,0);
 revealed=step;
 document.querySelectorAll('canvas[data-item]').forEach(el=>paint(el.getContext('2d'),t.items?.[+el.dataset.item]?.draw||[]));
 document.querySelectorAll('canvas[data-prompt]').forEach(el=>paint(el.getContext('2d'),t.prompt?.draw||[]));
 const pad=document.getElementById('tel-pad');if(!pad)return;
 redraw();current=null;
 const point=e=>{const r=pad.getBoundingClientRect(),clamp=v=>Math.max(0,Math.min(255,Math.round(v*255)));return [clamp((e.clientX-r.left)/r.width),clamp((e.clientY-r.top)/r.height)]};
 const used=()=>strokes.reduce((n,x)=>n+x.p.length,0);
 pad.onpointerdown=e=>{e.preventDefault();if(used()>=MAX||strokes.length>=200){const el=document.getElementById('tel-count');if(el)el.textContent='No cabe más dibujo: envíalo o deshaz algún trazo.';return}pad.setPointerCapture(e.pointerId);current={c:color,w:width,p:point(e)};strokes.push(current);redraw()};
 pad.onpointermove=e=>{
  if(!current||used()>=MAX)return;const [x,y]=point(e),p=current.p;
  if(Math.hypot(x-p[p.length-2],y-p[p.length-1])<3)return;
  p.push(x,y);redraw();
 };
 pad.onpointerup=pad.onpointercancel=()=>{current=null};
}

// While you are writing or drawing, updates from others must not rebuild the screen.
function hold(data,old){
 const a=old?.tel,b=data.tel;
 if(!a||!b||old.phase!==data.phase||data.phase==='tel_show'||a.id!==b.id||a.step!==b.step||b.submitted||!document.getElementById('tel-turn'))return false;
 const el=document.getElementById('tel-count');if(el)el.textContent=count(data);
 return true;
}
function setup(c){
 return '<section class="panel stack"><h3>Tiempo para dibujar</h3><div class="options">'+[30,45,60,0].map(v=>c.btn(v?v+' s':'Sin límite','tel-time:'+v,v===seconds?'selected':'')).join('')+'</div></section>';
}
// At zero, whatever is on the canvas is sent. An empty one is skipped by the room.
function tick(s,now,run){
 const t=s.tel;
 if(!t||s.phase!=='tel_draw'||!s.deadline||now<s.deadline||t.submitted||!strokes.length)return;
 const k=s.code+':'+t.id+':'+t.step;
 if(sentFor===k||key!==k)return;
 sentFor=k;
 run('tel_submit',{id:t.id,step:t.step,draw:strokes}).then(ok=>{if(!ok)sentFor=''});
}
function action(op,arg,c){
 if(op==='tel-time'){seconds=+arg;c.render();return}
 const s=c.snapshot,t=s.tel;if(!t)return;
 const mark=(prefix,i)=>document.querySelectorAll('[data-online^="'+prefix+'"]').forEach((b,k)=>b.classList.toggle('selected',k===i));
 if(op==='tel-color'){color=+arg;mark('tel-color:',color)}
 else if(op==='tel-width'){width=+arg;mark('tel-width:',width)}
 else if(op==='tel-undo'){strokes.pop();redraw()}
 else if(op==='tel-clear'){strokes=[];redraw()}
 else if(op==='tel-next')c.run('tel_next',{id:t.id,album:t.album,shown:t.shown});
 else if(op==='tel-skip')c.run('tel_skip',{id:t.id,step:t.step});
 else if(op==='tel-send')c.run('tel_submit',{id:t.id,step:t.step,...(s.phase==='tel_draw'?{draw:strokes}:{text})});
}
function input(el){if(el.id==='tel-text')text=el.value}
const rules='<p>1. Cada uno escribe una frase.<br>2. El siguiente la dibuja sin letras.<br>3. El siguiente mira el dibujo y escribe qué cree que es.<br>Y así hasta el final. Luego se ve cómo se ha deformado cada historia.</p><p class="smalltext">De 3 a 12 jugadores. No hay puntos.</p>';
window.NDCTel={view,mount,hold,action,input,rules,setup,tick,seconds:()=>seconds};
})();
