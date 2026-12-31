// Bingo musical. Runs alongside whatever game the room is playing.
// The host pastes the playlist, every member gets a numbered card, and songs are
// marked by hand or from the host's ListenBrainz history (which Spotify can feed).

export const SIZES = {4:2,6:3,9:3,12:3,16:4}; // songs per card -> columns
// A 6-song card is a 3x3 grid with one covered square (-1) per row, so a line needs two songs.

export const normTitle = v => String(v ?? '')
 .normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 .replace(/\([^)]*\)|\[[^\]]*\]/g,' ')
 .replace(/\s-\s.*(remaster|version|edit|mix|radio|live|directo|mono|stereo).*$/,' ')
 .replace(/\b(feat|ft)\b\.?.*$/,' ')
 .replace(/[^\p{L}\p{N}]+/gu,' ').trim();

// First credited artist only: playlists and ListenBrainz disagree on how to list the rest.
const normArtist = v => normTitle(String(v ?? '').split(/[,;&]| y | x /i)[0]);

const sameArtist=(x,y)=>{const a=normArtist(x),b=normArtist(y);return !!a&&!!b&&(a===b||(' '+a+' ').includes(' '+b+' ')||(' '+b+' ').includes(' '+a+' '))};
export function matches(song,track){
 const title=normTitle(track.name);
 if(!title)return false;
 if(normTitle(song.t)===title&&(!song.a||sameArtist(song.a,track.artist)))return true;
 // Lists are often pasted the other way round: "Artista - Título".
 return !!song.a&&normTitle(song.a)===title&&sameArtist(song.t,track.artist);
}

export function cleanSongs(list,h){
 if(!Array.isArray(list)||list.length>250)h.fail('La lista admite 250 canciones como máximo.');
 const seen=new Set(),out=[];
 for(const raw of list){
  const t=h.text(raw?.t,80),a=h.text(raw?.a,60),key=normTitle(t)+'|'+normArtist(a);
  if(!normTitle(t)||seen.has(key))continue;
  seen.add(key);out.push({t,a});
 }
 return out;
}

export function dealCard(r,playerId,h){
 const b=r.bingo;
 if(!b||b.cards[playerId])return;
 const picked=h.shuffle(b.songs.map((_,i)=>i)).slice(0,b.size);
 if(b.size===6)h.shuffle([0,1,2]).forEach((col,row)=>picked.splice(row*3+col,0,-1));
 b.cards[playerId]=picked;
}

export function startBingo(r,members,data,now,h){
 const size=SIZES[data.size]?+data.size:6;
 const songs=cleanSongs(data.songs,h);
 if(songs.length<size*2)h.fail('Para cartones de '+size+' hacen falta al menos '+size*2+' canciones distintas.');
 r.bingo={size,songs,cards:{},played:[],lines:[],fulls:[],startedAt:now,checkedAt:0,listener:h.text(data.listener,64),autoError:''};
 members.forEach(p=>dealCard(r,p.id,h));
}

function progress(b,id){
 const card=b.cards[id]||[],on=new Set(b.played),cols=SIZES[b.size];
 const songs=card.filter(i=>i>=0),hits=songs.filter(i=>on.has(i)).length;
 let line=false;
 for(let k=0;k<card.length;k+=cols)if(card.slice(k,k+cols).every(i=>i<0||on.has(i)))line=true;
 return {hits,line,full:songs.length>0&&hits===songs.length};
}

// Keeps the order in which people completed a line and a full card.
export function updateWins(r){
 const b=r.bingo;
 for(const [list,key] of [[b.lines,'line'],[b.fulls,'full']]){
  const now=Object.keys(b.cards).filter(id=>progress(b,id)[key]);
  const kept=list.filter(id=>now.includes(id));
  list.splice(0,list.length,...kept,...now.filter(id=>!kept.includes(id)));
 }
}

export function toggleSong(r,i,h){
 const b=r.bingo;
 if(!Number.isInteger(i)||i<0||i>=b.songs.length)h.fail('Canción desconocida.');
 b.played=b.played.includes(i)?b.played.filter(x=>x!==i):[...b.played,i];
 b.current=b.played.includes(i)?i:b.current===i?null:b.current;
 updateWins(r);
}

// Public ListenBrainz data: free and without any key. Returns what played since the bingo started.
export async function listened(b,get=fetch){
 const base='https://api.listenbrainz.org/1/user/'+encodeURIComponent(b.listener)+'/';
 const read=async path=>{
  const r=await get(base+path,{signal:AbortSignal.timeout(4000),headers:{'User-Agent':'noche-de-caos'}});
  if(r.status===404)throw new Error('missing');
  if(!r.ok)throw new Error('down');
  return (await r.json()).payload?.listens||[];
 };
 try{
  const [past,now]=await Promise.all([read('listens?count=100'),read('playing-now')]);
  const since=Math.floor(b.startedAt/1000);
  const track=l=>({name:l.track_metadata?.track_name||'',artist:l.track_metadata?.artist_name||''});
  return {tracks:[...past.filter(l=>l.listened_at>=since).reverse(),...now].map(track),playing:now[0]?track(now[0]):null,error:''};
 }catch(e){return {tracks:[],playing:null,error:e.message==='missing'?'Ese usuario de ListenBrainz no existe.':'ListenBrainz no responde.'}}
}

// Applies what has been playing. A song the host unmarks stays unmarked.
export function syncBingo(r,tracks,now,error='',playing=null){
 const b=r.bingo;
 if(!b)return false;
 b.checkedAt=now;b.autoError=error;
 const seen=b.auto||(b.auto=[]);
 for(const track of tracks){
  const i=b.songs.findIndex(s=>matches(s,track));
  if(i<0||seen.includes(i))continue;
  seen.push(i);
  if(!b.played.includes(i)){b.played.push(i);b.current=i}
 }
 // `current` is the song on right now; null when something outside the list is playing.
 if(playing){const i=b.songs.findIndex(s=>matches(s,playing));b.current=b.played.includes(i)?i:null}
 updateWins(r);
 return true;
}

export function bingoSnapshot(r,p,members,isHost){
 const b=r.bingo;
 if(!b)return null;
 const on=new Set(b.played),name=id=>members.find(x=>x.id===id)?.name;
 const song=i=>({t:b.songs[i].t,a:b.songs[i].a});
 return {
  round:b.startedAt,size:b.size,cols:SIZES[b.size],total:b.songs.length,count:b.played.length,
  card:(b.cards[p.id]||[]).map(i=>i<0?null:{...song(i),hit:on.has(i),now:i===b.current}),
  board:members.filter(x=>b.cards[x.id]).map(x=>({id:x.id,name:x.name,number:x.number,...progress(b,x.id)})).sort((x,y)=>y.hits-x.hits||x.number-y.number),
  recent:b.played.slice(-4).reverse().map(song),
  lines:b.lines.map(name).filter(Boolean),fulls:b.fulls.map(name).filter(Boolean),
  auto:!!b.listener,
  listener:isHost?b.listener:'',
  autoError:isHost?b.autoError:'',
  songs:isHost?b.songs.map((s,i)=>({...s,on:on.has(i)})):null
 };
}
