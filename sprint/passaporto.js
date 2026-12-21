import {cities,paintSky} from './citta.js?v=3';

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
const count=(book,test)=>[...book].filter(test).length;
const total=book=>count(book,k=>k!=='0')+' / '+cities.length;
const badge=['Da conquistare','Timbro','Timbro d’oro'];
const translate=s=>window.GameI18n?.t(s)??s;
const group=6;
export const bookIcon='<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="4" y="2" width="23" height="28" rx="4" fill="#442389" stroke="#351165" stroke-width="2"/><path d="M8 3v26" stroke="#a498f3" stroke-width="1.5"/><g stroke="#ffdf53" stroke-width="1.5" fill="none"><circle cx="17.5" cy="14" r="6.5"/><ellipse cx="17.5" cy="14" rx="3" ry="6.5"/><path d="M11 14h13M13 24h9"/></g></svg>';
export const powerIcon='<svg viewBox="0 0 28 28" aria-hidden="true"><g transform="rotate(32 14 14)" fill="none" stroke-width="6"><path stroke="#49f9f2" d="M6 4v10a8 8 0 0 0 16 0V4"/><path stroke="#fff" d="M6 3v5M22 3v5"/></g></svg>';
export const bookButton='<button data-pr="book" aria-haspopup="dialog">'+bookIcon+'<span>Passaporto</span><b dir="ltr"></b></button>';
export const boost='<div class="pr-power" hidden>'+powerIcon+'<span>Calamita</span><i></i></div>'+
  '<div class="pr-seal" hidden role="status"><canvas aria-hidden="true" width="92" height="80"></canvas><div><strong></strong><span></span></div></div>';

export function passport(root,read,save,select){
  const button=root.querySelector('[data-pr=book]');
  const seal=root.querySelector('.pr-seal');
  const dialog=document.createElement('dialog');
  dialog.className='pr-album';
  dialog.setAttribute('aria-labelledby','pr-book-title');
  dialog.innerHTML='<header>'+bookIcon+'<h2 id="pr-book-title">Passaporto</h2><button data-book="close" aria-label="Chiudi" autofocus>×</button></header>'+
    '<div class="pr-count"><b dir="ltr"></b><span>★ <span>Oro</span> <i></i></span></div>'+
    '<p>Prendi un cristallo per il timbro. Supera l’arco nella stessa corsa per farlo diventare d’oro.</p>'+
    '<div class="pr-pages"></div><footer><button data-book="prev" aria-label="Indietro">‹</button>'+
    '<b aria-live="polite" dir="ltr"></b><button data-book="next" aria-label="Avanti">›</button></footer>'+
    '<small>Tocca una città per partire da lì.</small>';
  root.querySelector('.sprint-run').append(dialog);
  const pages=dialog.querySelector('.pr-pages');
  let book=grades(read()),page=0,expires=0;
  function refresh(){
    book=collect(book,read());
    button.querySelector('b').textContent=total(book);
  }
  function draw(){
    refresh();
    dialog.querySelector('.pr-count b').textContent=total(book);
    dialog.querySelector('.pr-count i').textContent=count(book,k=>k==='2');
    dialog.querySelector('footer b').textContent=(page+1)+' / '+cities.length/group;
    pages.replaceChildren();
    // Only the six visible miniatures are drawn, and only while paused at home.
    for(let i=page*group;i<(page+1)*group;i++){
      const city=cities[i],grade=+book[i];
      const card=document.createElement('button');
      card.dataset.city=i;card.dataset.grade=grade;
      card.setAttribute('aria-label',translate(city.name)+' · '+translate(badge[grade]));
      card.innerHTML='<span class="pr-postcard"><i aria-hidden="true">'+['◇','✓','★'][grade]+'</i></span><b></b>';
      card.querySelector('b').textContent=city.name;
      const art=paintSky(i,186,142);
      art.setAttribute('aria-hidden','true');
      card.firstChild.prepend(art);
      pages.append(card);
    }
  }
  dialog.addEventListener('click',event=>{
    const item=event.target.closest('button');
    if(!item)return;
    const cmd=item.dataset.book;
    if(cmd==='close'){dialog.close();return;}
    if(cmd==='prev'||cmd==='next'){
      const n=cities.length/group;
      page=(page+n+(cmd==='prev'?-1:1))%n;
      draw();return;
    }
    const to=Number(item.dataset.city);
    if(cities[to]){
      dialog.close();select(to);
    }
  });
  dialog.addEventListener('close',()=>pages.replaceChildren());
  return {
    refresh,
    get open(){return dialog.open;},
    show(city){
      page=Math.floor(city/group);draw();dialog.showModal();dialog.scrollTop=0;
    },
    award(city,grade,time,sky){
      const updated=collect(book,read(),city,grade);
      const earned=updated[city]>book[city];
      book=updated;
      if(!earned)return;
      save(book);
      seal.dataset.grade=grade;
      const canvas=seal.querySelector('canvas');
      const side=Math.min(sky.width,sky.height);
      canvas.getContext('2d').drawImage(sky,(sky.width-side)/2,0,side,sky.height,0,0,92,80);
      seal.querySelector('strong').textContent=(grade===2?'★ ':'✓ ')+badge[grade];
      seal.querySelector('span').textContent=cities[city].name;
      seal.hidden=false;
      expires=time+2.2;
    },
    update(time){if(!seal.hidden&&time>=expires)seal.hidden=true;},
    reset(){seal.hidden=true;expires=0;},
    close(){if(dialog.open)dialog.close();}
  };
}
