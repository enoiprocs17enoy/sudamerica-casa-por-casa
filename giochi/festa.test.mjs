import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {scene,reward,seeded} from './arte.js?v=8';
import {places} from './premi.js';
import {Run} from '../sprint/corsa.js';
import {cities} from '../sprint/citta.js';

const window={};
runInNewContext(readFileSync(new URL('./festa.js',import.meta.url),'utf8'),{
  window,matchMedia:()=>({matches:false}),document:{addEventListener(){}},navigator:{}
});
const play=window.MundoPlay;
test('le medaglie e il prossimo obiettivo sono segmenti traducibili separatamente',()=>{
  assert.equal(play.milestone('ponteggi',0),'Prossima medaglia a 10');
  assert.equal(play.milestone('ponteggi',10),'★ Bronzo · Prossima medaglia a 25');
  assert.equal(play.milestone('sprint',690),'★ Oro · Prossima medaglia a 2300 m');
  assert.equal(play.milestone('ponteggi',100),'★ Diamante · Tutte le medaglie!');
});

test('challenge links reproduce the initial state and reject extra data',()=>{
  for(const id of ['passi','attico','prismi','ponteggi','tetti','borghi','vortice','guest','sprint','solo']){
    const extra=id==='solo'?8:id==='sprint'?cities.length-1:0;
    for(const seed of [0,123,0xffffffff]){
      const path=play.link(id,seed,extra,id==='solo');
      assert.deepEqual({...play.invite(path)},{id,seed,extra,sweets:id==='solo'});
      assert.equal(play.invite(path+'-DEMO-4821'),undefined);
    }
  }
  assert.deepEqual({...play.invite(play.link('attico',73,1))},{id:'attico',seed:73,extra:1,sweets:false});
  for(const args of [['attico',0,2],['solo',0,4],['solo',0,16,true],['sprint',1,cities.length],
    ['guest',0,0,true],['passi',0,3],['dev',1]]){
    assert.equal(play.invite(play.link(...args)),undefined);
  }
});
test('Mundo Sprint uses the same obstacles and stars over several cities',()=>{
  function items(seed){
    const run=new Run(false,play.random(seed));
    run.distance=1570;
    run.fill();
    return run.items;
  }
  const link=play.link('sprint',77,5);
  assert.deepEqual(items(play.invite(link).seed),items(77));
  assert.notDeepEqual(items(77),items(78));
});
test('only rapid consecutive rewards multiply and a long gap breaks the sequence',()=>{
  const s=scene({comboWindow:.75},seeded(77));
  for(let n=0;n<8;n++){s.time+=.45;reward(s,1);}
  assert.equal(s.score,14);
  assert.equal(s.multiplier,3);
  s.time+=1;reward(s,1);
  assert.equal(s.score,15);
  assert.equal(s.multiplier,1);
  assert.equal(s.bestMultiplier,3);
  const practice=scene({},seeded(77));
  for(let n=0;n<8;n++)reward(practice,1);
  assert.equal(practice.score,8);
});
test('standings count only the selected period and known demo teams',()=>{
  const teams=[{number:27,city:'Bologna',code:'IT'},{number:53,city:'Torino',code:'IT'},{number:12,city:'Kyoto',code:'JP'}];
  const rows=[[27,1,7],[53,1,2],[12,1,9],[12,7,30],[53,0,80],[77,0,90]]
    .map(([team_id,period_id,best_score])=>({team_id,period_id,best_score}));
  assert.deepEqual(places(teams,rows,1,false),[['Kyoto',9],['Bologna',7],['Torino',2]]);
  assert.deepEqual(places(teams,rows,1,true),[['Italia',9],['Giappone',9]]);
  assert.deepEqual(places(teams,rows,7,true),[['Giappone',30],['Italia',0]]);
  assert.deepEqual(places(teams,rows,0,true),[['Italia',80],['Giappone',0]]);
});

test('Invites preserve themed tournaments and only share a winner when explicitly included',()=>{
  for(const theme of ['asia','strada','europa']){
    const path=play.link('solo',123,8,theme);
    assert.deepEqual({...play.invite(path)},{id:'solo',seed:123,extra:8,sweets:false,theme});
    assert.equal(play.invite(path+'~c12').winner,12);
    assert.equal(play.invite(path+'~c12~c34'),undefined);
    assert.equal(play.invite(play.link('solo',123,16,theme)),undefined);
  }
  assert.equal(play.invite(play.link('guest',123,0)+'~c12'),undefined);
  assert.equal(play.invite(play.link('guest',123,0)+'~0.5.8'),undefined);
});
test('Ghost links cap the amount of data and recover just the race checkpoints',()=>{
  const path=play.link('passi',44,0);
  assert.equal(play.splitLink([1,2]),'');
  const checkpoints=Array.from({length:350},(_,i)=>10*i);
  const match=play.invite(path+play.splitLink(checkpoints));
  assert.deepEqual([...match.ghost],checkpoints.slice(0,180));
  assert.equal(play.invite(path+'~a.'.repeat(800)),undefined);
  assert.equal(play.invite(path+'~1.2.3?private'),undefined);
});
test('Every games catalogue has valid translated labels and preserves variable slots',()=>{
  const file=code=>JSON.parse(readFileSync(new URL('../locales/giochi/'+code+'.json',import.meta.url)));
  const slots=s=>s.match(/\{[a-z]+\}/g)?.sort()??[];
  for(const {code} of file('manifest').languages){
    if(code==='it')continue;
    const {locale,messages,templates}=file(code);
    assert.equal(locale,code);
    for(const key of ['Gioca','Esci','Coppe e missioni','Impara a giocare','Scegli una categoria','Sfida del giorno','Pausa','Riprendi','Sincronizza','Classifiche']){
      assert.ok(messages[key]?.trim(),code+' '+key);
    }
    for(const {source,target} of templates){
      assert.deepEqual(slots(source),slots(target),code+' '+source);
      assert.doesNotMatch(target,/7340[1234]|[<>]/);
    }
    for(const message of Object.values(messages))assert.doesNotMatch(message,/7340[1234]|[<>]/);
  }
});

test('Sprint · gli inviti distinguono la prima corsa, le nuove strade e i percorsi salvati',()=>{
  for(const course of ['debutto','festa','scuola','portici','passo','viaggio','musica','ritmo','guida','binari','incroci','banda','sfilata','ali','ali-guida','ponti','ponti-guida','scatto','scatto-guida','nastri','nastri-guida','anelli','anelli-guida','lampo','lampo-guida','bis','bis-guida','mercati','mercati-guida','accordi','accordi-guida','slancio','portale','rilancio','risposta','campane']){
    const code=play.link('sprint',901,23,course)+play.splitLink([0,12,24]);
    const v=play.invite(code);
    assert.equal(v.course,course);
    assert.deepEqual([...v.ghost],[0,12,24]);
    assert.equal(v.extra,23);
    for(const id of ['attico','passi','guest','solo'])assert.equal(play.invite(play.link(id,901,id==='solo'?8:0,course)),undefined);
  }
  assert.equal(play.invite(play.link('sprint',405,4)).course,undefined);
  assert.equal(play.invite(play.link('sprint',405,4,'europa')),undefined);
});

test('Galleria · la sfida conserva la coppia di vetri e accetta ancora i vecchi inviti',()=>{
  for(const extra of [0,1]){
    const path=play.link('prismi',73,extra)+play.splitLink([1,4,8]);
    const invitation=play.invite(path);
    assert.equal(invitation.extra,extra);
    assert.equal(invitation.seed,73);
    assert.deepEqual([...invitation.ghost],[1,4,8]);
  }
  assert.equal(play.invite(play.link('prismi',73,2)),undefined);
  assert.equal(play.invite(play.link('tetti',73,1)),undefined);
  assert.equal(play.invite(play.link('prismi',73,1,'portici')),undefined);
});

test('Passi · la stessa sfida conserva la regola del treno e i parziali',()=>{
  for(const extra of [0,1]){
    const v=play.invite(play.link('passi',73,extra)+play.splitLink([1,4,8]));
    assert.equal(v.extra,extra);
    assert.equal(v.seed,73);
    assert.deepEqual([...v.ghost],[1,4,8]);
  }
  assert.equal(play.invite(play.link('passi',73,2)),undefined);
  assert.equal(play.invite(play.link('passi',73,1,'portici')),undefined);
});

test('Vortice · vecchia piazza e quartieri restano distinti negli inviti',()=>{
  for(const extra of [0,1]){
    const path=play.link('vortice',46,extra)+play.splitLink([1,4,8]);
    const v=play.invite(path);
    assert.equal(v.extra,extra);
    assert.equal(v.seed,46);
    assert.deepEqual([...v.ghost],[1,4,8]);
  }
  assert.equal(play.invite(play.link('vortice',46,2)),undefined);
  assert.equal(play.invite(play.link('vortice',46,1,'portici')),undefined);
});

test('Sprint · traguardo esatto anche dopo la fine delle 180 impronte',()=>{
  const base=play.link('sprint',73,0,'sfilata');
  for(const n of [24,29,30,1073,1074,1079,1080,25301,9999999]){
    const path=Array.from({length:Math.min(180,Math.floor(n/6)+1)},(_,i)=>i%25);
    const text=base+play.splitLink(path,n);
    const match=play.invite(text);
    assert.equal(match.metres,n);
    assert.deepEqual([...match.ghost],path);
    assert.equal(match.seed,73);
    assert.equal(match.course,'sfilata');
    assert.equal(base+play.splitLink(match.ghost,match.metres),text);
    assert.ok(text.length<420);
    assert.equal(play.invite(base+play.splitLink(path)).metres,undefined);
  }
});

test('Sprint · ignora traguardi non plausibili e rifiuta suffissi estranei',()=>{
  const base=play.link('sprint',413,9,'banda');
  const route=base+'~0.c.o.c.0';
  for(const tail of ['-m0','-m023','-m23','-m30','-m99999999','-m24-m24','-m24?casa','~m24','-m-24']){
    assert.equal(play.invite(route+tail),undefined);
  }
  assert.equal(play.invite(base+'~0.p.o.c.0-m24'),undefined);
  assert.equal(play.invite(play.link('passi',413)+'~0.c.o.c.0-m24'),undefined);
  for(const n of [undefined,0,24.5,NaN,'24',10000000])assert.equal(play.splitLink([0,12,24,12,0],n),'~0.c.o.c.0');
});

function audioRoom(settings={},failFirst=false){
  const events={},contexts=[];
  let attempts=0;
  class Context {
    constructor(){
      attempts++;
      if(failFirst&&attempts===1)throw Error('audio not ready');
      contexts.push(this);
      this.state='suspended';
    }
    async resume(){this.state='running';}
    async suspend(){this.state='suspended';}
  }
  const win={AudioContext:Context};
  const document={hidden:false,addEventListener(type,fn){events[type]=fn;}};
  runInNewContext(readFileSync(new URL('./festa.js',import.meta.url),'utf8'),{
    window:win,matchMedia:()=>({matches:false}),document,navigator:{},
    localStorage:{getItem:key=>settings[key]??null}
  });
  return {room:win.MundoPlay,contexts,document,events};
}

test('Sprint · rispetta audio locale, impostazione precedente e silenzioso della sala',()=>{
  for(const [settings,active] of [[{},true],[{'mc.suoni':'0'},false],[{'sprint.audio':'0'},false],
    [{'posta.audio':'0'},false],[{'posta.audio':'0','sprint.audio':'1'},true],
    [{'sprint.audio':'1','mc.suoni':'0'},false]]){
    const {room,contexts}=audioRoom(settings);
    assert.equal(room.sprintEnabled(),active);
    assert.equal(contexts.length,0);
    if(room.sprintEnabled())room.unlock();
    assert.equal(contexts.length,Number(active));
  }
});

test('Sprint · i suoni usano il contesto della sala e ripartono dopo una sospensione',()=>{
  const {room,contexts,events,document}=audioRoom();
  const context=room.unlock();
  assert.equal(context.state,'running');
  assert.equal(room.effects(),context);
  document.hidden=true;events.visibilitychange();
  assert.equal(context.state,'suspended');
  document.hidden=false;events.visibilitychange();
  assert.equal(context.state,'running');
  context.state='interrupted';
  assert.equal(room.effects(),context);
  assert.equal(context.state,'running');
  assert.equal(contexts.length,1);
  context.state='closed';
  assert.notEqual(room.unlock(),context);
  assert.equal(contexts.length,2);
});

test('Sprint · se il primo avvio audio fallisce il gesto successivo riprova',()=>{
  const {room,contexts}=audioRoom({},true);
  assert.equal(room.unlock(),undefined);
  assert.equal(room.effects().state,'running');
  assert.equal(contexts.length,1);
});
