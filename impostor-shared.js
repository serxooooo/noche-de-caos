/* El Impostor: word lists, settings panel and rules text shared by rooms and single-phone mode. */
(()=>{
'use strict';
const lists={
 Comida:'Pizza,Croqueta,Hamburguesa,Sushi,Tortilla,Helado,Paella,Churros,Kebab,Tacos,Donut,Chocolate,Gazpacho,Palomitas,Lentejas,Sandía,Jamón,Espaguetis',
 Animales:'Perro,Gato,Tortuga,Pingüino,Cocodrilo,Jirafa,Pulpo,Mosquito,Gallina,Tiburón,Panda,Mono,Elefante,Murciélago,Caballo,Medusa,Canguro,Búho',
 Objetos:'Cepillo de dientes,Calcetín,Mando de la tele,Paraguas,Silla,Tostadora,Peluca,Móvil,Cargador,Gafas,Tijeras,Maleta,Almohada,Escoba,Linterna,Espejo,Mechero,Aspiradora',
 Lugares:'Playa,Hospital,Aeropuerto,Cine,Gimnasio,Biblioteca,Supermercado,Discoteca,Colegio,Cementerio,Camping,Peluquería,Ascensor,Museo,Gasolinera,Parque de atracciones,Submarino,Iglesia',
 Profesiones:'Bombero,Dentista,Astronauta,Payaso,Cocinero,Policía,Profesor,Fontanero,Taxista,Mago,Socorrista,Veterinario,Youtuber,Camarero,Árbitro,Detective',
 Fiesta:'Resaca,Chupito,Karaoke,Ex,Cita a ciegas,Pedo,Beso,Suegra,Tinder,Boda,Despedida de soltero,DJ,Botellón,Selfi,Cumpleaños,Disfraz',
 'Sin filtro':'Striptease,Tanga,Chupetón,Preservativo,Orgasmo,Sexo en el coche,Juguete erótico,Nudes,Trío,Gatillazo,Ligue de una noche,Lencería'
};
const PACKS=Object.fromEntries(Object.entries(lists).map(([k,v])=>[k,v.split(',')]));
const DEFAULTS={impostors:1,voting:false,rounds:3,debate:0,hint:true,lastChance:true,packs:['Comida','Animales','Objetos','Lugares'],custom:''};
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const defaults=(from={})=>({...DEFAULTS,...from,packs:[...(from.packs||DEFAULTS.packs)]});
const customWords=s=>String(s.custom||'').split(/[\n,;]+/).map(w=>w.trim()).filter(Boolean).map(word=>({word,pack:'Personalizado'}));
const words=s=>[...s.packs.flatMap(p=>(PACKS[p]||[]).map(word=>({word,pack:p}))),...customWords(s)];
const count=s=>new Set(words(s).map(w=>w.word.toLowerCase())).size;

// button(label, action, classes) is supplied by the caller so each mode keeps its own event attribute.
function settingsHTML(s,button){
 const opts=(key,items)=>'<div class="options">'+items.map(([v,l])=>button(l,'idraft:'+key+':'+v,String(s[key])===String(v)?'selected':'')).join('')+'</div>';
 const block=(label,body,note)=>'<div class="section"><label>'+label+'</label>'+body+(note?'<p class="smalltext">'+note+'</p>':'')+'</div>';
 return block('Impostores',opts('impostors',[[1,'1'],[2,'2']]),+s.impostors===2?'Hacen falta al menos cinco jugadores.':'')
  +block('El impostor ve la categoría',opts('hint',[[true,'Sí'],[false,'No']]),s.hint?'Más fácil para el impostor.':'Modo difícil: el impostor va a ciegas.')
  +block('Votar y puntuar en el móvil',opts('voting',[[false,'No'],[true,'Sí']]),s.voting?'Cada uno vota en su pantalla y la app lleva los puntos.':'Lo decidís hablando. La app solo reparte y descubre al impostor.')
  +(s.voting?block('Rondas',opts('rounds',[[1,'1'],[3,'3'],[5,'5'],[7,'7']]),'Cada ronda tiene palabra nueva y se sortea otra vez el impostor.')
  +block('Tiempo de debate',opts('debate',[[0,'Sin límite'],[60,'1 min'],[120,'2 min'],[180,'3 min']]))
  +block('Última oportunidad',opts('lastChance',[[true,'Sí'],[false,'No']]),'Si pillan al impostor, puede robar un punto adivinando la palabra.'):'')
  +block('Categorías','<div class="chips">'+Object.keys(PACKS).map(p=>button(p==='Sin filtro'?'Sin filtro 🔞':p,'ipack:'+p,'chip '+(s.packs.includes(p)?'selected':''))).join('')+'</div>')
  +'<div class="section"><label for="imp-custom">Vuestras palabras (opcional)</label><textarea id="imp-custom" placeholder="Separadas por comas o una por línea">'+E(s.custom)+'</textarea><p class="smalltext"><span id="imp-count">'+count(s)+'</span> palabras disponibles (mínimo 6). Para usar solo las vuestras, desmarca las categorías.</p></div>';
}
function change(s,op,key,value){
 if(op==='ipack')s.packs=s.packs.includes(key)?s.packs.filter(p=>p!==key):[...s.packs,key];
 else s[key]=['hint','lastChance','voting'].includes(key)?value==='true':+value;
}
const rules=voting=>'<p>Todos reciben la misma palabra secreta menos el impostor. Por turnos, cada uno dice <b>una pista</b> en voz alta: lo bastante clara para que los tuyos confíen en ti, sin regalarle la palabra al impostor.</p><p>Tras cada vuelta decidís si hacéis otra o termináis.</p>'+(voting?'<p>Al terminar, votad en secreto. Un empate salva a los empatados.</p><p><b>Puntos:</b> +1 por votar a un impostor que queda descubierto. El impostor suma +2 si escapa. Si lo pillan y está activada la última oportunidad, suma +1 adivinando la palabra.</p>':'<p>Cuando lo tengáis claro, decid en voz alta quién creéis que es y descubridlo.</p>');
window.NDCImp={PACKS,E,defaults,words,count,settingsHTML,change,rules};
})();
