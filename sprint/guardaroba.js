import {colours} from './atleta.js?v=14';

// Loaded on the first request. The model stays on the running canvas.
// A drag only changes the display angle, never the pose saved by the game.
const names=['MundoCity','Corallo','Laguna','Regale'];
const instructions=['','Prendi un cristallo.','Prendi un cristallo e supera l’arco.','Prendi un cristallo e 3 note. Supera l’arco senza urti.'];
const t=key=>globalThis.GameI18n?.t(key)??key;
const svg=path=>'<svg aria-hidden="true" viewBox="0 0 32 32">'+path+'</svg>';
const lock=svg('<g stroke="#fff4c4" fill="none" stroke-width="3"><rect x="7" y="13" width="18" height="14" rx="3"/><path d="M11 13V9a5 5 0 0 1 10 0v4"/></g>');
const marks=[
  '<path d="m10 17 6-4 6 4m-10 5v-5l4 3 4-3v5" fill="none" stroke="#ffe46e" stroke-width="1.8"/>',
  '<path d="m16 12 1.5 3 3.4-1-1 3.4 3.1 1-3.1 1 1 3.1-3.4-1L16 25l-1.6-3.5-3.3 1 1-3.1-3-1 3-1-1-3.4 3.3 1Z" fill="#ffef80"/>',
  '<path d="m10 14 6 3 6-3m-12 5 6 3 6-3" stroke="#81fff8" stroke-width="2.4" fill="none"/>',
  '<path d="m10 15 3 2 3-5 3 5 3-2-2 7h-8Z" fill="#ffdf4f"/>'
];
const uniforms=colours.map(({top,trim},i)=>svg('<path d="M11 4 2 9l2 7 4-1v13h16V15l4 1 2-7-9-5Q16 10 11 4Z" fill="'+top+'" stroke="#2b164c" stroke-width="1.8" stroke-linejoin="round"/><path d="M11 4Q16 13 21 4M9 25h14M4 13l4-1m16 0 4 1" stroke="'+trim+'" fill="none" stroke-width="2"/>'+marks[i]));
const styles=`
#sim .sprint-run.pr-fitting{
  background:radial-gradient(ellipse at 50% 40%,var(--glow),transparent 61%),linear-gradient(145deg,#261269,#6413c1 68%,#350c82);
}
.pr-fitting>:is(canvas:first-child,.pr-home,.pr-cover){visibility:hidden}
.pr-fitting::before{
  content:"";position:absolute;inset:0;pointer-events:none;
  background:radial-gradient(#fff7df55 1px,transparent 1.4px) 0 0/19px 19px;mask-image:linear-gradient(120deg,black,transparent 46%,black)
}
#sim .pr-studio{
  width:min(100%,520px);height:100%;height:100dvh;max-height:100%;max-width:100%;
  border:0;background:transparent;color:#fff9dd;padding:max(12px,env(safe-area-inset-top)) 14px max(16px,env(safe-area-inset-bottom));
  box-sizing:border-box;margin:auto;font:inherit;overflow:auto;text-align:center;touch-action:pan-y;
}
#sim .pr-studio[open]{display:grid;grid-template-rows:auto minmax(145px,1fr) auto;gap:8px}
#sim .pr-studio::backdrop{background:transparent!important}
.pr-studio .pr-room-title{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 3px}
#sim .pr-studio h2{color:#fff7d1;margin:0;text-shadow:0 3px #301265;font-weight:1000;font-size:clamp(20px,6vw,27px);line-height:1.04}
#sim .pr-studio [data-close]{padding:0;font-size:26px}
#sim .pr-studio [data-turn]{
  position:relative;border:0;background:transparent;box-shadow:none;padding:0;margin:0;width:100%;min-height:0;
  touch-action:none;transform:none;cursor:grab;
}
#sim .pr-studio [data-turn]:active{cursor:grabbing}
.pr-studio [data-turn]::after{
  content:"";position:absolute;bottom:1%;width:min(52%,210px);height:8%;border-radius:50%;
  border-bottom:3px solid #fff4bb;border-top:1px solid #ffffff3d;box-shadow:0 9px 16px -11px #fff3a7
}
#sim .pr-studio [data-turn] svg{position:absolute;width:44px;height:44px;right:4%;bottom:8%;padding:5px;border:2px solid #ffffff77;border-radius:50%;background:#34157388}
.pr-studio .pr-clothes{
  border-radius:24px;padding:14px;background:#fff9e8;color:#341567;border:3px solid #32115f;
  box-shadow:0 4px #32115f;display:grid;gap:10px;justify-items:center;align-content:center;
}
.pr-clothes strong{display:block;font-size:clamp(22px,6vw,28px);font-weight:1000}
.pr-clothes [role=status]{display:flex;align-items:center;justify-content:center;line-height:1.2;font-size:15px;min-height:50px;font-weight:900;padding:0 6px;width:100%}
.pr-clothes [role=group]{display:grid;grid-template-columns:repeat(4,1fr);width:min(100%,365px);gap:8px}
#sim .pr-clothes [data-look]{position:relative;width:100%;height:clamp(54px,9vh,76px);border:2px solid #ceb5ed;background:#f4ebff;border-radius:15px;box-shadow:0 2px #c7ace5}
#sim .pr-clothes [data-look][aria-pressed=true]{border:3px solid #552299;background:#ffe993;box-shadow:0 3px #582393}
#sim .pr-clothes [data-look]>svg{width:clamp(35px,10.8vw,52px);height:auto}
#sim .pr-clothes [data-look] i{display:grid;place-items:center;position:absolute;right:-5px;bottom:-6px;background:#482078;color:white;width:22px;height:22px;border-radius:12px;border:1px solid white;font-size:14px;font-style:normal}
#sim .pr-clothes [data-look] i svg{width:18px;height:18px}
#sim .pr-clothes button:focus-visible{outline-color:#430d87}
#sim .pr-clothes button.pr-go{height:48px;font-size:19px}
#sim .pr-clothes button:disabled{opacity:1;background:#e6fff6;color:#105844;box-shadow:none;border:2px solid #187261}
@media(max-height:650px){
 .pr-studio .pr-clothes{gap:7px;padding:9px}
 .pr-clothes [role=status]{font-size:14px;min-height:46px}
}
@media(orientation:landscape) and (max-height:590px){
 #sim .pr-studio[open]{width:min(100%,760px);grid-template-columns:40% 1fr;grid-template-rows:auto 1fr;gap:4px 10px}
 .pr-studio .pr-room-title{grid-column:1/3}
 .pr-studio .pr-clothes{align-self:center}
 #sim .pr-studio h2{font-size:22px}
 #sim .pr-clothes [data-look]>svg{width:36px}
}
`;

export function wardrobe(root,scene,book,restore){
  const dialog=document.createElement('dialog');
  dialog.className='pr-studio';
  dialog.setAttribute('aria-labelledby','pr-outfits');
  dialog.dataset.i18nSkip='';
  dialog.innerHTML='<style>'+styles+'</style><div class="pr-room-title"><h2 id="pr-outfits"></h2><button data-close autofocus>×</button></div>'+
    '<button data-turn>'+svg('<path d="M23 10c6 2 8 7 4 10-4 4-18 4-22 0-5-5 1-10 10-10m-3-5 5 5-5 5" fill="none" stroke="#ffe595" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>')+'</button>'+
    '<div class="pr-clothes"><strong></strong><div role="group">'+uniforms.map((svg,i)=>'<button data-look="'+i+'" aria-pressed="false">'+svg+'<i aria-hidden="true"></i></button>').join('')+
    '</div><div role="status"><span></span><button class="pr-go" data-wear></button></div></div>';
  root.append(dialog);
  const get=s=>dialog.querySelector(s),turn=get('[data-turn]'),apply=get('[data-wear]');
  let look,yaw,drag,frame;
  // Remeasure when a long instruction wraps or the browser chrome moves.
  const layout=typeof ResizeObserver==='function'?new ResizeObserver(()=>paint()):null;
  layout?.observe(turn);
  function paint(){
    if(!dialog.open)return;
    scene.model(turn.getBoundingClientRect(),yaw);
  }
  function preview(i){
    look=i;
    const name=t(names[i]);
    get('strong').textContent=name;
    root.style.setProperty('--glow',['#ae6bf9','#ff875b','#10dad7','#feb74e'][i]);
    for(const button of dialog.querySelectorAll('[data-look]')){
      const n=+button.dataset.look,locked=n>book.level,on=n===book.worn;
      button.setAttribute('aria-pressed',String(n===i));
      button.setAttribute('aria-label',t(names[n])+(locked?' · '+t(instructions[n]):on?' · '+t('Indossato'):''));
      const tag=button.querySelector('i');
      tag.hidden=!locked&&!on;
      tag.innerHTML=locked?lock:'✓';
    }
    const help=get('[role=status] span');
    apply.hidden=i>book.level;
    apply.disabled=i===book.worn;
    apply.textContent=apply.disabled?'✓ '+t('Indossato'):t('Indossa');
    help.hidden=!apply.hidden;
    help.textContent=apply.hidden?t(instructions[i]):'';
    scene.athlete.wear(i);
    paint();
  }
  function close(){
    if(!dialog.open)return;
    drag=null;cancelAnimationFrame(frame);
    root.classList.remove('pr-fitting');
    dialog.close();
    scene.athlete.wear(book.worn);
    restore();
  }
  dialog.oncancel=e=>{e.preventDefault();close();};
  get('[data-close]').onclick=close;
  apply.onclick=()=>{
    if(look>book.level)return;
    book.wear(look);close();
  };
  for(const button of dialog.querySelectorAll('[data-look]'))button.onclick=()=>preview(+button.dataset.look);
  turn.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    turn.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,angle:yaw,moved:false};
  };
  turn.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const delta=e.clientX-drag.x;
    if(!drag.moved&&Math.abs(delta)<5)return;
    drag.moved=true;
    yaw=drag.angle-delta*.019;
    cancelAnimationFrame(frame);frame=requestAnimationFrame(paint);
  };
  turn.onpointercancel=()=>{drag=null;};
  turn.onclick=e=>{
    const moved=e.detail&&drag?.moved;
    drag=null;
    if(!moved){yaw+=Math.PI/2;paint();}
  };
  return {
    get open(){return dialog.open;},
    show(){
      book.refresh();
      get('h2').textContent=t('Guardaroba');
      get('[data-close]').setAttribute('aria-label',t('Chiudi'));
      turn.setAttribute('aria-label',t('Gira il personaggio'));
      get('[role=group]').setAttribute('aria-label',t('Guardaroba'));
      root.classList.add('pr-fitting');dialog.showModal();
      yaw=.36;
      preview(book.newLook||book.worn);book.seen();
    },
    paint,
    dispose(){layout?.disconnect();cancelAnimationFrame(frame);dialog.remove();}
  };
}
