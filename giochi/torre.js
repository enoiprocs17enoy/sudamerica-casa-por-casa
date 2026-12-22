// The finished tower is inert. All controls move a separate camera.
// At most one drawing per frame, even during long touch or range gestures.
export function explore(dialog,game,final,tiles,context){
  const n=final.n,canvas=context.canvas;
  const $=sel=>dialog.querySelector(sel);
  dialog.classList.remove('club-replay');
  dialog.classList.add('arc-tower');
  $('h2').textContent='La mia torre';
  dialog.insertAdjacentHTML('beforeend',
    '<div class="tower-panel">'+
      '<div class="tower-views"><button type="button">Tutta la torre</button><button type="button">Da vicino</button></div>'+
      '<label><span>Fino al piano</span> <b dir="ltr"></b></label>'+
      '<div class="tower-range" dir="ltr">'+
        '<button type="button" aria-label="Piano precedente">−</button>'+
        '<input type="range" min="1" step="1" aria-label="Scegli un piano">'+
        '<button type="button" aria-label="Piano successivo">+</button>'+
      '</div>'+
    '</div>');
  const [whole,detail]=dialog.querySelectorAll('.tower-views button');
  const [down,up]=dialog.querySelectorAll('.tower-range button');
  let cut;
  if(final.largest){
    cut=document.createElement('button');
    cut.type='button';cut.className='tower-cut';
    cut.textContent='Taglio maggiore';
    cut.onclick=()=>show(final.largest.level);
    $('.tower-panel').append(cut);
    dialog.classList.add('with-cut');
  }
  const position=$('b'),range=$('input');
  range.max=n;
  if(n===1)$('.tower-range').hidden=true;
  canvas.setAttribute('role','img');
  const label=$('label');
  label.htmlFor=range.id='mc-tower-level';
  let level=n,closeup=n>18,frame=0,drag=null;
  function paint(){
    frame=0;
    if(!dialog.open)return;
    const here=closeup?level:n;
    whole.setAttribute('aria-pressed',String(!closeup));
    detail.setAttribute('aria-pressed',String(closeup));
    down.disabled=here===1;
    up.disabled=here===n;
    if(cut)cut.setAttribute('aria-pressed',String(closeup&&level===final.largest.level));
    range.value=here;
    position.textContent=here+' / '+n;
    canvas.setAttribute('aria-label',closeup?here+(here===1?' piano':' piani'):game.info(final));
    game.draw(context,closeup?game.cutaway(final,level):final,tiles);
  }
  function show(next,zoom=true){
    level=Math.max(1,Math.min(n,next));
    closeup=zoom;
    if(!frame)frame=requestAnimationFrame(paint);
  }
  whole.onclick=()=>show(level,false);
  detail.onclick=()=>show(level);
  down.onclick=()=>show((closeup?level:n)-1);
  up.onclick=()=>show(level+1);
  range.oninput=()=>show(range.valueAsNumber);
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||drag)return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,start:e.clientY,at:closeup?level:n,step:Math.max(14,26*canvas.clientHeight/600)};
  };
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const delta=Math.round((drag.start-e.clientY)/drag.step);
    if(delta||closeup)show(drag.at+delta);
  };
  canvas.onlostpointercapture=()=>{drag=null;};
  dialog.addEventListener('close',()=>cancelAnimationFrame(frame),{once:true});
  paint();
}
