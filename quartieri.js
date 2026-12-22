'use strict';
window.Quartieri=(()=>{
  // Each string encodes connected districts, in row order. Rotate and
  // reflect maps on subsequent cycles. Labels are assigned by first sight.
  const maps=[["0000022100243002433344444",
    "0011133111332113344433444",
    "0000120331222312233124111",
    "2301123311223312233324443",
    "2201122111241112433144444",
    "2011122211211112233322443",
    "4201142211422214423144231",
    "0000022010220142233424444",
    "1100011100331203334433334",
    "1100011123122231123314433",
    "0000000110243102433344333",
    "1100011000122302233344333",
    "1110011123412234433344443",
    "2111022111221132443344444",
    "2222024100241332433344444",
    "2222022100223002333044430",
    "2200122211422214423144444",
    "1100011100111223332242222",
    "2211022113223332433344433",
    "0000021133223334433444444",
    "3000033201332443324433444",
    "0000011102411224432244422",
    "3120231222332223334233444",
    "0111301113021134443344443",
    "2004124441243332433344433",
    "2222022100221334443344444",
    "0000001111313213334434444",
    "0001100111001420334403344",
    "2111021111211334443344433",
    "1100011120331223332233342",
    "0000030001332113322133444",
    "1100011100112001423314443",
    "0000011002442224332243222",
    "1100311103112231133344444",
    "2110022134223342433444444",
    "0000000011221112231122314",
    "0000010022130223332233342",
    "1110011102111224434244444",
    "1100011000442004433344444",
    "0000010003102331433314433",
    "0211142311423134433344443",
    "1000011020112203442034440",
    "2201122111223112233324433",
    "0011102211322213244432444",
    "1120311223122231433344433",
    "0001100111200112043144441",
    "1100011103211032223324222",
    "0000103301243034433344433",
    "3112031122331223411144441",
    "0001103011332113334444444",
    "0011120111231113333433444",
    "0000201002002223322233442",
    "1110211102112224332244422",
    "0312233122332223334434444",
    "1000011100111201322413444",
    "0001400014233342333444444",
    "2201122111223314233142311",
    "1110011000111203444034444",
    "0000011110221104443044444",
    "3100031120332203332233422",
    "1000011000440023442244444",
    "0000031000333203332234444",
    "1112011120111223342234442",
    "0001120313233333344344444"],["111100111100111222312222344422344425",
    "000033122033122333444433445553445553",
    "000001000111002111332114552144555444",
    "300000310000311022333022333224335224",
    "110000111422111442535445555545555555",
    "000001302001332111333111533541555555",
    "222041222241222244233444254444555544",
    "222200222100222244243344244444554444",
    "022111422113422233444333444433445533",
    "112005112305442335444535444555444455",
    "100222100233444233444533445553445553",
    "000001300001322001311111331144351144",
    "110004111114113224333334333334333544",
    "220011222111222224523444524444554444",
    "220000220010220011200334200044255544",
    "222100222113223333553333553344553344",
    "551402551422351442354444355444555444",
    "111000111220441222444223444555445555",
    "100111111111332221344441354444554444",
    "000000010020013220433322443332433532",
    "000000000011222011222311244551225551",
    "300002333112333332335335535545555555",
    "111200111222111224131224135554115544",
    "000000041032044332443335443335444555",
    "001111001111222114334414444444444554",
    "111100111100331120331400351444355444",
    "111200112203444243444443444555445555",
    "000001000011022441324441522441555541",
    "000000000001240031244331444331444455",
    "000001000111002311333331353344353344",
    "000011211111211111223331233444233555",
    "500000510220550243544243544444555554",
    "100000111110111233141533444555444555",
    "011444331144331224332224222444555544",
    "531400531400533442533444555444555444",
    "444002541122544422533422554442554222",
    "000000220013220033200033444433455443",
    "110003110003111223111553144555155555",
    "100000111300223300233300443300443350",
    "002111222111222113555513545553555553",
    "000001000011020111021113422133442533",
    "000011000111022111022314005344005544",
    "001112441322441322443322444422444555",
    "001111021111024455044435444455444455",
    "000111020133020333224333444444444445",
    "220331223331222333423355455555555555",
    "400355422351423355444355444355444555",
    "000111333221332225333345444445444455",
    "220000222105223445223445255445255555",
    "000111001111201155244335554555555555",
    "000000302011302444333444334444344445",
    "111055111055142225144435444555444555",
    "111022111222111222131144133554155554",
    "110111311141322244322444352244554444",
    "400111401111442331433331445555445555",
    "000000553100253000253444553444555444",
    "111100111002111122415355455555455555",
    "110222100222455222445553444555444555",
    "550001551111522111524134554444555554",
    "222200222144222344553344555444555444",
    "000001020111222131111131154333554333",
    "233031223331233344533345553345555555",
    "000000110000112000122333443333433335",
    "333330211333225333555533544555445555"],["1111100111110011111203114000555406055546605554666",
    "0011111111122211112223331226446656666665666666666",
    "4420111442333144233114433311643335564336566666666",
    "2333000233310026631554463355446655546665556666555",
    "2220033221203322222335533333555334455555555555556",
    "0000000001100300002330066333646665366666556666666",
    "0000004100000400424445544443554444355554435554466",
    "1100000111000011122005552230554440055550005555506",
    "1110000111222055122225522333455233355555335555536",
    "4000000400000144244314444433444445346645554665555",
    "1111000411110042221104661130446111044656114666611",
    "0011111001111120111115551333555446655555666666666",
    "1100000111100022666002263334226333466656336666666",
    "3333202133322233332245333344555554455555555556665",
    "0000111022011102221110053554055555455555445565444",
    "1100222111122211122221322222135244215544441555644",
    "0000000003010002333300033446055544605555460555666",
    "3336600332616633266643366644336444466645546664544",
    "5555000555201152220065544336554666655666665566666",
    "2211100222113022223334633333463333366666656666666",
    "4440211444221143422214333325444355544455554645555",
    "4401111441111144221114422213422222244225226622555",
    "3311110311111233111223331666334466656666666666666",
    "0000000000100002223332225334555555455555545555564",
    "4222200422213342222334422533465555566555556666555",
    "0111122331112233334423333442335544433554445555644",
    "0000111000111102331113333331553463153346315336611",
    "6602211662221146222214665331466555146665556666555",
    "5551100555111125541445534444555444455544645554464",
    "6661004655144466514426355444635444466544446666666",
    "0000003020100302233334444433644443364666556666666",
    "1111000111122211111221314422444442244444256444425",
    "3333300433130244333024433332444355544445556665555",
    "1110000111100031110223333022430002543000056600055",
    "0000000110002011000251300055133455511145551116655",
    "2221110221111122311662333366223646655666665566666",
    "3300000133000053302005330000553444055644445566644",
    "2220000223010026336666633644666664455664446666644",
    "0000000000033102203310003331400333144033516633311",
    "0000000000110001111120333332334366655636666666666",
    "4440000411003340002334400533444453344445556445555",
    "1110000111100255554423555442555564655556665555666",
    "1112202111222261332226643332644333266653336666666",
    "0000000010000036220003622000662654466665566666666",
    "3310066331666623136665333366555544655556665555666",
    "1110033111102313333231333333113444311514431111166",
    "6661000666122266652253645525664555566455556665555",
    "1112200111222211124441352445115545511554551555556",
    "0001113000111320111132011333204133522415552255556",
    "1110022111111211333221133322413332243336654333666",
    "6001111662211136422113644111664441166445516644411",
    "2220000212200021222201135440155554055550006000000",
    "1112000111222211223321153333555543355566665556666",
    "1102222111122243322224333626444666666665666666666",
    "5555011554111152433335243333554663355666665556666",
    "5111102511112251113225543326554462655566665556666",
    "1110003111220311222334444433444443344466564446666",
    "2222022122002232222223333322553333455533335556633",
    "0000000041002244432224443522444555544555554555556",
    "1111033211113324441334445533444555344445534446533",
    "0000000011000021100005510333555046655506665666666",
    "0000001000000166020116302011600204166555116661111",
    "1000000111100011433201443330144444444455444445546",
    "5511102555122255522225352222555544455544445666444"]];
  function puzzle(date,level){
    const n=level+5,ids=Array.from({length:n*n},(_,i)=>i);
    const day=Math.floor(Date.parse(date)/86400000);
    const pool=maps[level],map=pool[day%pool.length];
    const orientation=Math.floor(day/pool.length)%8;
    const labels=new Map();
    const zones=ids.map(i=>{
      let x=i%n,y=Math.floor(i/n);
      if(orientation&1)[x,y]=[y,x];
      if(orientation&2)x=n-x-1;
      if(orientation&4)y=n-y-1;
      const code=map[y*n+x];
      if(!labels.has(code))labels.set(code,labels.size);
      return labels.get(code);
    });
    function conflict(i,j){
      const dx=Math.abs(i%n-j%n),dy=Math.abs(Math.floor(i/n)-Math.floor(j/n));
      return dx===0||dy===0||zones[i]===zones[j]||(dx===1&&dy===1);
    }
    function solve(placed){
      if(placed.length===n)return placed;
      for(let x=0;x<n;x++){
        const i=placed.length*n+x;
        if(placed.some(j=>conflict(i,j)))continue;
        const solution=solve([...placed,i]);
        if(solution)return solution;
      }
    }
    return {n,ids,zones,conflict,flowers:solve([])};
  }
  function cellLabel(board,state,i){
    const {n,zones}=board,v=state.cells[i];
    const missed=state.hit!==undefined&&v!==1&&board.flowers.includes(i);
    return 'Riga '+(Math.floor(i/n)+1)+', colonna '+(i%n+1)+', quartiere '+'ABCDEFGHIJ'[zones[i]]+
      (state.hit===i?', errore':missed?', casa da trovare':v===1?', casa':v===2?', esclusa':', libera');
  }
  function cells(board,state){
    const {n,ids,zones}=board;
    return ids.map(i=>{
      const zone=zones[i],label='ABCDEFGHIJ'[zone],v=state.cells[i];
      const edge=[i-n,i%n===n-1?-1:i+1,i+n,i%n===0?-1:i-1].map(j=>zones[j]===zone?'1px':'2.5px').join(' ');
      const missed=state.hit!==undefined&&v!==1&&board.flowers.includes(i);
      const desc=cellLabel(board,state,i);
      return '<button type="button" class="plot z'+zone+(state.hit===i?' clash':missed?' missed':'')+'" style="border-width:'+edge+'" data-cell="'+i+'" aria-label="'+desc+'" '+(state.done||v===1?'disabled':'')+'>'+
        '<small>'+label+'</small><span class="mark">'+(v===1||missed?'<span class="villa"></span>':v===2?'×':'')+'</span></button>';
    }).join('');
  }
  // Keep the board mounted throughout a stroke. One stroke is one undo.
  function gestures(grid,state,n,commit,mark){
    let stroke,last;
    function paint(i){
      if(state.cells[i]===1||stroke.path.has(i))return;
      stroke.path.add(i);
      grid.querySelector('[data-cell="'+i+'"] .mark').textContent=stroke.value?'×':'';
    }
    grid.onpointerdown=e=>{
      const el=e.target.closest('[data-cell]');
      if(!el||el.disabled||!e.isPrimary||e.button!==0)return;
      const i=Number(el.dataset.cell);
      grid.setPointerCapture(e.pointerId);
      stroke={id:e.pointerId,i,prev:i,value:state.cells[i]===2?0:2,path:new Set()};
    };
    function extend(e){
      if(!stroke||stroke.id!==e.pointerId)return;
      const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-cell]');
      if(!grid.contains(el))return;
      const i=Number(el.dataset.cell);
      const prev=stroke.prev;
      if(i===prev)return;
      const x=prev%n,y=Math.floor(prev/n);
      const dx=i%n-x,dy=Math.floor(i/n)-y;
      const steps=Math.max(Math.abs(dx),Math.abs(dy));
      for(let k=0;k<=steps;k++){
        paint(Math.round(y+dy*k/steps)*n+Math.round(x+dx*k/steps));
      }
      stroke.prev=i;
    }
    grid.onpointermove=extend;
    grid.onpointercancel=e=>{
      if(stroke?.id===e.pointerId){
        for(const i of stroke.path)grid.querySelector('[data-cell="'+i+'"] .mark').textContent=state.cells[i]?'×':'';
        stroke=last=null;
      }
    };
    grid.onpointerup=e=>{
      if(!stroke||stroke.id!==e.pointerId)return;
      extend(e);
      const {i,value,path}=stroke;
      stroke=null;
      if(path.size){last=null;mark([...path],value);return;}
      if(!grid.contains(document.elementFromPoint(e.clientX,e.clientY))){last=null;return;}
      if(last?.i===i&&e.timeStamp-last.time<400){
        last=null;commit(i,true);return;
      }
      last={i,time:e.timeStamp};
      grid.querySelector('[data-cell="'+i+'"] .mark').textContent=value?'×':'';
      mark([i],value,true);
    };
  }
  // A test placement can fill a row, column or district, or exclude a
  // neighbour. Use only visible houses and crosses, never the answer.
  function comparison({n,ids,zones,advanced},cells,spots){
    const row=i=>Math.floor(i/n),col=i=>i%n,zone=i=>zones[i];
    const groups=[row,col,zone].map(key=>{
      const remaining=Array(n).fill(advanced?2:1);
      for(const i of ids)if(cells[i]===1)remaining[key(i)]--;
      return (i,j)=>remaining[key(j)]===1&&key(i)===key(j);
    });
    const blocked=spots.map(j=>new Set(ids.filter(i=>!cells[i]&&i!==j&&(
      Math.max(Math.abs(row(i)-row(j)),Math.abs(col(i)-col(j)))===1||
      groups.some(full=>full(i,j))))));
    const common=ids.filter(i=>blocked.every(set=>set.has(i)));
    // A group other than the one under study may fill up in every
    // alternative. Name it only if this explains at least one circled ×.
    const filled=groups.findIndex(full=>common.some(i=>spots.every(j=>full(i,j))));
    return {spots,blocked,common,filled};
  }
  const t=(text,value)=>(window.GameI18n?.t(text)??text).replace('{a}',value);
  // One grid for every alternative. Permanent marks stay in the game layer.
  // The same overlay is used for the film and for the live explanation.
  function overlay(grid,{spots,blocked,common},interactive=false){
    const tiles=[...grid.querySelectorAll('.plot')];
    const original=tiles.map(el=>el.getAttribute('aria-label'));
    const ghost=document.createElement('span');
    ghost.className='villa';
    grid.classList.add('show-trial');
    let current,flight;
    for(const [i,el] of tiles.entries()){
      const k=spots.indexOf(i);
      if(interactive)el.disabled=k<0;
      if(k>=0){
        el.classList.add('premise');
        if(interactive)el.dataset.trial=k;
        const badge=document.createElement('b');
        badge.textContent=k+1;
        el.querySelector('.mark').append(badge);
      }else if(common.includes(i)){
        el.classList.add('deduced');
        el.setAttribute('aria-label',t('× cerchiata. Qui non può stare una casa.'));
      }
    }
    function temporary(i,visible){
      const el=tiles[i];
      el.classList.toggle('trial-only',visible);
      if(!el.classList.contains('premise'))el.setAttribute('aria-label',visible?t('× di prova'):original[i]);
    }
    function label(k,active){
      const el=tiles[spots[k]];
      el.setAttribute('aria-label',t(active?'Posto {a}, casa di prova':'Prova la casa al posto {a}',k+1));
      el.setAttribute('aria-pressed',String(active));
    }
    spots.forEach((_,k)=>label(k,false));
    return index=>{
      if(index===current)return;
      const dest=tiles[spots[index]],before=blocked[current];
      const move=before&&ghost.animate&&!document.documentElement.classList.contains('mc-still')&&
        !matchMedia('(prefers-reduced-motion: reduce)').matches;
      const from=move&&ghost.getBoundingClientRect(),to=move&&dest.getBoundingClientRect();
      flight?.cancel();
      if(before){
        label(current,false);
        for(const i of before)if(!blocked[index].has(i))temporary(i,false);
      }
      for(const i of blocked[index]){
        if(!common.includes(i)&&!before?.has(i))temporary(i,true);
      }
      current=index;
      label(index,true);
      dest.querySelector('.mark').append(ghost);
      if(move){
        const x=from.left+from.width/2-to.left-to.width/2,y=from.top+from.height/2-to.top-to.height/2;
        flight=ghost.animate([{transform:'translate('+x+'px,'+y+'px)'},{transform:'none'}],
          {duration:230,easing:'ease-out'});
      }
    };
  }
  function preview(root,step){
    const {name,left,index,example}=step.trial,spots=step.context;
    const area=name.startsWith('Riga')?t('In questa riga'):name.startsWith('Colonna')?
      t('In questa colonna'):t('Nel quartiere {a}',name.slice(-1));
    const select=overlay(root.querySelector('.meadow-board'),example,true);
    const guide=root.querySelector('.tap-guide');
    guide.innerHTML='<b dir="ltr"></b> E se la casa fosse qui?';
    const rule=root.querySelector('.district-rule');
    rule.textContent=area+' · '+t(left===1?'Manca una casa.':'Mancano due case.');
    const reason=['La stessa riga è sempre completa.','La stessa colonna è sempre completa.',
      'Lo stesso colore è sempre completo.'][example.filled];
    if(reason)rule.append(document.createElement('br'),t(reason));
    const msg=root.querySelector('.meadow-msg');
    msg.textContent='Le × chiare cambiano. Le × cerchiate restano in ogni prova.';
    msg.id='trial-why';
    const tools=root.querySelector('.reasoning');
    tools.classList.add('trial-nav');
    tools.innerHTML='<button type="button" aria-label="Prova precedente">←</button>'+
      '<button type="button" class="trial-next" aria-describedby="trial-why"></button>'+
      '<button type="button" data-meadow="explain">Chiudi</button>';
    const [back,next]=tools.children;
    guide.setAttribute('aria-live','polite');
    guide.setAttribute('aria-atomic','true');
    step.trial.show=k=>{
      select(k);
      guide.firstElementChild.textContent=(k+1)+' / '+spots.length;
      back.dataset.trial=k-1;
      back.disabled=k===0;
      next.dataset.trial=k+1;
      next.textContent=(k+1===spots.length?t('Ora tocca a te'):t('Prova il posto {a}',k+2))+' →';
    };
    step.trial.show(index);
  }
  return {puzzle,cells,cellLabel,gestures,comparison,overlay,preview};
})();
