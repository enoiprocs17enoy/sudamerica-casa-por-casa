import {cities,skyLayers} from './citta.js?v=4';
import {LEG,TRAM} from './corsa.js?v=28';

// Evaluate only when the panel opens. Looking ahead never fills the
// generator, consumes a random number or changes a replay.
export function cityGoal(run){
  const end=(run.leg+1)*LEG;
  const stamped=run.crystalLeg===run.leg;
  const gem=run.items.find(o=>o.gem&&!o.done&&o.z<end&&o.z>=end-LEG&&
    !(o.level===true&&o.bridge.up===false));
  // Outside the generated horizon a new fork may still appear.
  const missedGem=!stamped&&!gem&&run.next>=end;
  const bridge=run.bridges[0];
  const song=run.songs.find(s=>s.step<3&&s.z<end);
  let hint='';
  if(!run.dead&&run.music){
    if(run.leg===0&&(run.distance<24||run.learn)){
      hint='Scorri di lato per spostarti, in su per saltare, in giù per scivolare.';
    }else if(run.rails&&bridge?.up===false&&run.distance<bridge.z+TRAM*bridge.size){
      hint=run.lightning&&run.distance<bridge.z+18*bridge.size?
        'Prendi le due stelle sui binari. Torna al centro per 3 stelle extra. Se aspetti il fulmine prima di rientrare, ne ottieni 9.':
        run.distance>=bridge.z+15*bridge.size?'Al centro sei al sicuro dal tram.':
        'Sotto il portico puoi restare al centro. Se prendi le due stelle sui binari e torni al centro prima del tram, guadagni 3 stelle extra.';
    }else if(run.cleanSweep){
      hint='Supera l’arco senza urti per la corona.';
    }else if(stamped&&(run.missedNote||run.bumped)){
      hint='Supera l’arco per il timbro d’oro.';
    }else if(missedGem){
      hint='Dopo l’arco puoi tentare la corona della prossima città.';
    }else if(!run.missedNote&&!run.bumped&&(stamped||song&&(!gem||song.at[song.step]<gem.z))){
      hint='Segui le note viola e prendile tutte per la corona.';
    }else if(gem){
      hint='Prendi il cristallo azzurro per il timbro.';
    }
  }
  return {missedGem,hint};
}

// Only a grade per city. No route, date, house code or real-world location.
export function grades(raw){
  return typeof raw==='string'&&raw.length===cities.length&&!/[^012]/.test(raw)?raw:'0'.repeat(cities.length);
}
export function collect(raw,other,city,grade){
  const a=grades(raw),b=grades(other);
  let result='';
  for(let i=0;i<cities.length;i++)result+=Math.max(+a[i],+b[i],city===i?grade:0);
  return result;
}
// On a short run offer a different city. After an arch let the player
// start in the city just reached, at the normal opening speed. Complete
// each collection before suggesting upgrades, circling back if needed.
export function nextTrip(stamps,crowns,start,leg){
  const marks=grades(stamps),wins=grades(crowns),n=cities.length;
  const from=(start+(leg||1))%n;
  for(const goal of ['stamp','gold','crown']){
    let city=-1,done=0;
    for(let offset=0;offset<n;offset++){
      const i=(from+offset)%n;
      const owned=goal==='stamp'?marks[i]!=='0':goal==='gold'?marks[i]==='2':wins[i]==='1';
      if(owned)done++;
      else if(city<0)city=i;
    }
    if(city>=0)return {city,goal,done};
  }
  return {goal:'complete',done:n};
}

// The two columns of the itinerary are the outward and return cities.
// Derive ownership, including previous trips, from the existing gold stamps.
export const countries=cities.length/2;
export function pairFor(stamps,city){
  if(!Number.isInteger(city)||!cities[city])return;
  const marks=grades(stamps),first=city%countries,second=first+countries;
  const gold=Number(marks[first]==='2')+Number(marks[second]==='2');
  return {first,second,gold,missing:gold===1?(marks[first]==='2'?second:first):undefined};
}

// Cosmetic unlocks use the existing passport, including past awards.
export function wardrobeLevel(stamps,crowns){
  const marks=grades(stamps);
  return grades(crowns).includes('1')?3:marks.includes('2')?2:marks.includes('1')?1:0;
}
export function outfit(value,level){
  return /^[1-3]$/.test(value)&&Number(value)<=level?Number(value):0;
}
const count=(book,test)=>[...book].filter(test).length;
const total=book=>count(book,k=>k!=='0')+' / '+cities.length;
const badge=['Da conquistare','Timbro','Timbro d’oro'];
const translate=s=>window.GameI18n?.t(s)??s;
const group=3;
export const cardIcon='<svg aria-hidden="true" viewBox="0 0 42 32"><rect x="2" y="2" width="38" height="28" rx="4" fill="#fff1b7" stroke="#311059" stroke-width="2.5"/><path fill="#48ccc9" d="M6 6h20v20H6z"/><path fill="#6645ab" d="m6 22 8-10 5 7 3-4 4 5v6H6z"/><path fill="#ffbf29" stroke="#542670" stroke-width="1" d="M30 4h6v7h-6z"/><path stroke="#542670" stroke-width="2" d="M29 17h7m-7 4h6"/><path fill="#ffcf2d" stroke="#461260" stroke-width="1.5" d="m14 7 3 6 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z"/></svg>';
export const crownIcon='<svg class="pr-crown" aria-hidden="true" viewBox="0 0 32 28"><path fill="#ffb02c" stroke="#35165d" stroke-width="2" stroke-linejoin="round" d="M5 24 1 6l9 6 6-10 6 10 9-6-4 18Z"/><path fill="#fff090" d="m3 9 8 5 5-9 5 9 8-5-3 9H6Z"/><path fill="#37ffe4" stroke="#341868" stroke-width="1.6" d="m16 10 4 5-4 5-4-5Z"/><path stroke="#38146e" stroke-width="2" d="M5 21h22"/></svg>';
export const bookIcon='<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="4" y="2" width="23" height="28" rx="4" fill="#442389" stroke="#351165" stroke-width="2"/><path d="M8 3v26" stroke="#a498f3" stroke-width="1.5"/><g stroke="#ffdf53" stroke-width="1.5" fill="none"><circle cx="17.5" cy="14" r="6.5"/><ellipse cx="17.5" cy="14" rx="3" ry="6.5"/><path d="M11 14h13M13 24h9"/></g></svg>';
export const powerIcon='<svg viewBox="0 0 28 28" aria-hidden="true"><g transform="rotate(32 14 14)" fill="none" stroke-width="6"><path stroke="#49f9f2" d="M6 4v10a8 8 0 0 0 16 0V4"/><path stroke="#fff" d="M6 3v5M22 3v5"/></g></svg>';
export const bookButton='<button data-pr="book" aria-haspopup="dialog">'+bookIcon+'<span>Passaporto</span><b dir="ltr"></b></button>';
export const boost='<div class="pr-power" hidden>'+powerIcon+'<span>Calamita</span><i></i></div>'+
  '<div class="pr-seal" hidden role="status"><canvas aria-hidden="true" width="92" height="80"></canvas><div><strong></strong><span></span></div></div>';

// A stamp uses its own small drawing, independent of screen size and
// camera. In Paris the street sees Montmartre, the stamp shows the tower.
// Advance at most one layer per frame and reuse the result for gold.
export function stampArt(){
  let city=-1,job,art;
  return i=>{
    if(city!==i){
      city=i;art=null;
      job=skyLayers(i,92,80);
    }
    if(!art){
      const layer=job.next();
      if(!layer.done)return;
      art=layer.value;
      art.setAttribute('aria-hidden','true');
      job=null;
    }
    return art;
  };
}

export function passport(root,read,save,select){
  // Separate keys keep stamps readable in tabs opened before the update.
  const stampsKey='passaporto',crownsKey='corone';
  const button=root.querySelector('[data-pr=book]');
  const seal=root.querySelector('.pr-seal'),picture=stampArt();
  let pending=null;
  const dialog=document.createElement('dialog');
  dialog.className='pr-album';
  dialog.setAttribute('aria-labelledby','pr-book-title');
  dialog.innerHTML='<header>'+bookIcon+'<h2 id="pr-book-title">Passaporto</h2><button data-book="close" aria-label="Chiudi" autofocus>×</button></header>'+
    '<div class="pr-count"><b dir="ltr"></b><span>★ <span>Oro</span> <i></i></span><span class="pr-wins">'+crownIcon+'<span>Corone</span> <i></i></span></div>'+
    '<p>Due timbri d’oro nello stesso Paese sbloccano la cartolina.</p>'+
    '<div class="pr-pages"></div><footer><button data-book="prev" aria-label="Indietro">‹</button>'+
    '<b aria-live="polite" dir="ltr"></b><button data-book="next" aria-label="Avanti">›</button></footer>'+
    '<small>Tocca una città per partire da lì.</small>'+
    '<details><summary>Come si gioca</summary><p>Prendi un cristallo per il timbro. Supera l’arco nella stessa corsa per farlo diventare d’oro. <strong>Per la corona, prendi anche le 3 note ed evita ogni urto in città.</strong></p></details>';
  root.querySelector('.sprint-run').append(dialog);
  const pages=dialog.querySelector('.pr-pages');
  let book=grades(read(stampsKey)),crowns=grades(read(crownsKey)),page=0,expires=0;
  let level=wardrobeLevel(book,crowns),newLook=0;
  let cardAttempts=0;
  let worn=outfit(read('completo'),level),lastGold,unlockedCard,frame,viewer;
  // The viewer is separate so closing a postcard goes back to the same page.
  // Load the high-resolution renderer only after an explicit tap.
  function openCard(city){
    if(viewer?.open)return;
    const pair=pairFor(book,city);
    if(pair?.gold!==2)return;
    const host=viewer=document.createElement('dialog');
    host.className='pr-viewer';
    host.setAttribute('aria-labelledby','pr-view-title');
    host.innerHTML='<header><b id="pr-view-title"></b><button autofocus aria-label="Chiudi">×</button></header>'+
      '<div role="status">…</div><button hidden>Riprova</button>';
    host.querySelector('b').textContent=cities[pair.first].country;
    host.querySelector('button').onclick=()=>host.close();
    const retry=host.lastElementChild;
    let cleanup;
    host.addEventListener('close',()=>{
      cleanup?.();host.remove();if(viewer===host)viewer=null;
    },{once:true});
    root.querySelector('.sprint-run').append(host);
    host.showModal();
    const load=async()=>{
      retry.hidden=true;
      try{
        const {postcard}=await import('./cartolina.js?v=1'+(cardAttempts?'&retry='+cardAttempts:''));
        if(host.open)cleanup=postcard(host,pair,translate);
      }catch{
        ++cardAttempts;
        if(!host.open)return;
        retry.hidden=false;
        host.querySelector('[role=status]').textContent=translate('Riprova con la rete.');
      }
    };
    retry.onclick=load;load();
  }
  function refresh(){
    book=collect(book,read(stampsKey));
    crowns=collect(crowns,read(crownsKey));
    level=wardrobeLevel(book,crowns);
    button.querySelector('b').textContent=total(book);
  }
  function draw(){
    refresh();
    cancelAnimationFrame(frame);
    dialog.querySelector('.pr-count b').textContent=total(book);
    dialog.querySelector('.pr-count i').textContent=count(book,k=>k==='2');
    dialog.querySelector('.pr-wins i').textContent=count(crowns,k=>k==='1');
    dialog.querySelector('footer b').textContent=(page+1)+' / '+countries/group;
    pages.replaceChildren();
    const queue=[];
    function cityCard(i){
      const city=cities[i],grade=+book[i];
      const card=document.createElement('button');
      card.dataset.city=i;card.dataset.grade=grade;
      const crowned=crowns[i]==='1';
      card.setAttribute('aria-label',translate(city.name)+' · '+translate(badge[grade])+(crowned?' · '+translate('Corona'):''));
      if(crowned)card.dataset.crowned='';
      card.innerHTML='<span class="pr-postcard"><i aria-hidden="true">'+['◇','✓','★'][grade]+'</i></span><b></b>';
      if(crowned)card.firstChild.insertAdjacentHTML('beforeend',crownIcon);
      card.querySelector('b').textContent=city.name;
      card.firstChild.style.background='linear-gradient('+city.sky.join(',')+')';
      queue.push([card.firstChild,skyLayers(i,186,142)]);
      pages.append(card);
    }
    for(let i=page*group;i<(page+1)*group;i++){
      const {second,gold}=pairFor(book,i);
      cityCard(i);
      const ready=gold===2;
      const center=document.createElement(ready?'button':'div');
      center.className='pr-pair';
      center.innerHTML='<b></b><span>'+cardIcon+'<bdi dir="ltr"></bdi></span>';
      center.firstChild.textContent=cities[i].country;
      if(ready){
        center.dataset.card=i;center.setAttribute('aria-haspopup','dialog');
        center.setAttribute('aria-label',translate('Apri la cartolina')+' · '+translate(cities[i].country));
        center.querySelector('bdi').textContent='Apri';
      }else{
        center.querySelector('bdi').textContent=gold+' / 2';
        center.querySelector('span').setAttribute('role','img');
        center.querySelector('span').setAttribute('aria-label',translate('Timbri d’oro')+' '+gold+' / 2');
      }
      pages.append(center);
      cityCard(second);
    }
    // Six synchronous skylines used to block the buttons on a slow phone.
    // Keep a fixed layout and spend at most one city or ~4 ms per frame.
    function advance(){
      if(!dialog.open)return;
      const until=performance.now()+4;
      const [slot,job]=queue[0];
      do{
        const layer=job.next();
        if(layer.done){
          layer.value.setAttribute('aria-hidden','true');
          slot.prepend(layer.value);queue.shift();break;
        }
      }while(performance.now()<until);
      if(queue.length)frame=requestAnimationFrame(advance);
    }
    frame=requestAnimationFrame(advance);
  }
  dialog.addEventListener('click',event=>{
    const item=event.target.closest('button');
    if(!item)return;
    if(item.hasAttribute('data-card')){openCard(Number(item.dataset.card));return;}
    const cmd=item.dataset.book;
    if(cmd==='close'){dialog.close();return;}
    if(cmd==='prev'||cmd==='next'){
      const n=countries/group;
      page=(page+n+(cmd==='prev'?-1:1))%n;
      draw();return;
    }
    const to=Number(item.dataset.city);
    if(cities[to]){
      dialog.close();select(to);
    }
  });
  dialog.addEventListener('close',()=>{
    if(!dialog.open){cancelAnimationFrame(frame);pages.replaceChildren();}
  });
  return {
    refresh,
    trip(start,leg){
      refresh();
      const pair=pairFor(book,lastGold);
      if(pair?.gold===1)return {city:pair.missing,goal:'pair',done:1};
      return nextTrip(book,crowns,start,leg);
    },
    get reward(){return unlockedCard;},
    openCard,
    get level(){return level;},
    get worn(){return worn;},
    get newLook(){return newLook;},
    seen(){newLook=0;},
    wear(value){
      if(!Number.isInteger(value)||value<0||value>level)return;
      worn=value;save('completo',String(value));
    },
    get open(){return dialog.open||!!viewer?.open;},
    show(city){
      dialog.querySelector('details').open=false;
      page=Math.floor(city%countries/group);draw();dialog.showModal();dialog.scrollTop=0;
    },
    award(city,grade,crowned=false){
      const saved=grades(read(stampsKey));
      const updated=collect(book,saved,city,grade);
      const earned=updated[city]>book[city]&&updated[city]>saved[city];
      if(earned&&grade===2){
        lastGold=city;
        if(pairFor(updated,city).gold===2)unlockedCard=city%countries;
      }
      book=updated;
      if(earned)save(stampsKey,book);
      if(crowned){
        const merged=collect(crowns,read(crownsKey),city,1);
        if(merged[city]>crowns[city])save(crownsKey,merged);
        crowns=merged;
      }else if(!earned)return;
      const unlocked=wardrobeLevel(book,crowns);
      if(unlocked>level)newLook=level=unlocked;
      // Saving and unlocks above are immediate even if the player pauses,
      // leaves, or resumes just a few metres before collecting the crystal.
      pending={city,grade,crowned};
    },
    update(run,place){
      if(!seal.hidden&&run.clock>=expires)seal.hidden=true;
      if(!pending){
        // Leave the opening frames to the street. Once a stamp is owned,
        // wait for a real chance to upgrade it before preparing another.
        if(run.travel&&run.distance%LEG>=17&&(book[place]==='0'||
          run.crystalLeg===run.leg&&(book[place]==='1'||run.cleanSweep)))picture(place);
        return;
      }
      const {city,grade,crowned}=pending;
      const art=picture(city);
      if(!art)return;
      pending=null;
      const canvas=seal.querySelector('canvas');
      if(canvas!==art)canvas.replaceWith(art);
      seal.dataset.grade=crowned?'crown':grade;
      const label=seal.querySelector('strong');
      if(crowned)label.innerHTML=crownIcon+'Corona';
      else label.textContent=(grade===2?'★ ':'✓ ')+badge[grade];
      seal.querySelector('span').textContent=cities[city].name;
      seal.hidden=false;
      expires=run.clock+2.2;
    },
    reset(keepResult=false){
      pending=null;seal.hidden=true;expires=0;
      if(!keepResult)lastGold=unlockedCard=undefined;
    },
    close(){viewer?.close();if(dialog.open)dialog.close();}
  };
}
