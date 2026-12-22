// Distances are in metres, lateral positions in lanes. The renderer never
// determines the outcome of a collision.
export const LEG=230, JUMP=.84, DUCK=.78;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const cues=['left','up','down'];
export const ROOF=2.8, CLIMB=10, EDGE=27;
// The raised street is expressed in tenths of a second of travel. Its mesh
// stretches along Z as the speed increases. Both paths stay in one city.
export function rampHeight(t){
  const u=clamp(t/CLIMB,0,1);
  return ROOF*u*u*(3-2*u);
}
export const courses=['','debutto','festa','scuola','portici','passo','viaggio','musica','ritmo','guida','binari','incroci','banda','sfilata','ali','ali-guida','ponti','ponti-guida','scatto','scatto-guida','nastri','nastri-guida','anelli','anelli-guida','lampo','lampo-guida','bis','bis-guida','mercati','mercati-guida','accordi','accordi-guida','slancio','portale','rilancio','risposta','campane'];
// Old invitations, records and saved runs retain their exact timings.
const layout=course=>course==='ali'||course==='ponti'||course==='scatto'||course==='nastri'||course==='anelli'||course==='lampo'||course==='bis'||course==='mercati'||course==='accordi'||course==='slancio'||course==='portale'||course==='rilancio'||course==='risposta'||course==='campane'?'sfilata':
  course==='ali-guida'||course==='ponti-guida'||course==='scatto-guida'||course==='nastri-guida'||course==='anelli-guida'||course==='lampo-guida'||course==='bis-guida'||course==='mercati-guida'||course==='accordi-guida'?'banda':course;
export function hasGuidedStart(course){
  return ['','debutto','scuola','passo','musica','guida','banda'].includes(layout(course));
}
export const WING_BONUS=5, DODGE_BONUS=4, RIBBON_BONUS=4, RING_BONUS=6;
export const BIS_ROWS=10, MARKET_BONUS=3, CHORD_BONUS=6;
export const FIRST_RING=13.5, BELL_BONUS=5;
const PORTICO_STAR=6;
export const TRAM=26.8, BOLT=21.4, FLASH_BONUS=9;
const beatSpan=leg=>.64+.26*Math.pow(.82,leg);
export function isMusical(course){
  course=layout(course);
  return course==='musica'||course==='ritmo'||course==='guida'||course==='binari'||course==='incroci'||course==='banda'||course==='sfilata';
}
const FIRST_ROW=24;
const openings=['up','left','right','down'];
const firstGesture=rand=>openings[Math.floor(rand()*4)];

// Only select fresh local runs. Links, previews, records and saved runs
// always use the selected seed verbatim. MundoPlay's first draw multiplies
// by 1664525 (1 mod 4). A quarter-turn of the seed thus moves the first
// draw by the same fraction, keeping the other three openings available.
export function nextStart(seed,previous,random){
  if(!previous||firstGesture(random(seed))!==previous)return seed;
  return (seed+(1+seed%3)*0x40000000)>>>0;
}
export const MAGNET=3.5;
// Only the leg of this run matters, even when starting midway through the route.
// Strong first steps, then successively smaller increases towards 34 m/s.
export function speedForLeg(leg){
  return leg<=5?10+2*leg:20+14*(leg-5)/(leg+9);
}

export class Run {
  constructor(learn=false,random=Math.random,course='',city=0){
    this.course=course;
    this.reply=course==='risposta'||course==='campane';
    this.relay=course==='rilancio'||this.reply;
    if(course==='campane'){
      this.bells=[];this.bellsRung=0;
    }
    this.portico=this.relay||course==='portale';
    this.nextChordLeg=this.portico||course==='accordi'||course==='accordi-guida'||course==='slancio'?1:Infinity;
    this.chords=0;
    if(this.nextChordLeg===1||course==='mercati'||course==='mercati-guida'){
      this.markets=[];this.stalls=0;
    }
    this.bisRoute=!!this.markets||course==='bis'||course==='bis-guida';
    this.bisLeft=this.bisStars=this.bisStarts=this.bisClears=0;
    this.bisUntil=this.bisEarned=0;
    this.lightning=this.bisRoute||course==='lampo'||course==='lampo-guida';
    this.flashes=0;
    this.hoops=this.lightning||course==='anelli'||course==='anelli-guida';
    this.pairs=0;
    if(this.hoops||course==='nastri'||course==='nastri-guida'){
      this.bands=[];this.nextBandLeg=this.leaps=this.slides=0;
    }
    this.precision=!!this.bands||course==='scatto'||course==='scatto-guida';
    this.viaducts=this.precision||course==='ponti'||course==='ponti-guida';
    this.dodges=this.grazes=this.brushSide=0;
    this.swipeAt=this.changedAt=this.dodgeAt=-2;
    course=layout(course);
    this.layout=course;
    this.wings=0;this.wingAt=-1;
    // Keep the original route identifiers replayable with their own scoring.
    this.music=isMusical(course);
    this.rails=course==='guida'||course==='binari'||course==='incroci'||course==='banda'||course==='sfilata';
    this.parade=course==='banda'||course==='sfilata';
    this.passes=0;
    this.travel=this.music||course==='passo'||course==='viaggio';
    this.startCity=city;
    this.songs=[];
    this.ward=false;this.saving=-1;
    this.notes=this.perfect=this.saves=this.nextSong=0;
    this.crystalLeg=-1;
    this.legNotes=this.crowns=0;
    this.bumped=this.missedNote=false;
    this.magnet=this.golds=this.stamps=this.pulled=this.bonus=this.pulse=0;
    this.bridges=[];
    this.nextBridgeLeg=0;
    this.nextBridge=this.travel||course==='scuola'||course==='portici'?5:Infinity;
    this.elevation=this.slope=this.drop=this.roofs=this.bridgeIndex=0;
    this.chain=this.longest=0;this.multiplier=1;
    this.random=random;
    this.learn=learn;
    this.distance=this.clock=this.x=this.lane=this.jump=this.duck=this.lean=this.follow=this.stride=this.settle=0;
    this.leg=0;
    this.speed=speedForLeg(0);
    this.motion=this.slide=this.landing=0;
    this.stars=this.score=0;
    this.dead='';
    this.items=(course?[4.5,8,11.5]:[8,15]).map(z=>({z,x:0,kind:'star'}));
    this.wave=0;
    this.next=course==='sfilata'||course==='incroci'||course==='binari'||course==='ritmo'||course==='viaggio'||course==='festa'||course==='portici'?FIRST_ROW:29;
    this.route=0;
    this.cue='';
    this.fill();
    // Reuse the fork draw so later obstacles keep their original sequence.
    if(this.launch)this.launch.wing=this.firstFork.slide?'down':'up';
  }
  // Run the bonus trail through the entire first row, including the
  // landing. Each pair pays once, even mid-swipe. Only the original
  // (obstructed) lane keeps its jump/slide arc.
  addLaunch(side,lead){
    const end=this.items.length;
    for(let i=0;i<end;i++){
      const o=this.items[i];
      if(o.kind!=='star')continue;
      let pick=o;
      if(o.x!==side){
        pick={z:o.z,x:side,kind:'star',option:true,paired:true,partner:o.x};
        o.paired=true;o.partner=side;
        this.items.push(pick);
      }
      if(o.z===lead)this.launch=pick;
    }
  }
  get launchHint(){
    const p=this.launch;
    if(!p||p.done)return '';
    const seconds=(p.z-.6-this.distance)/this.speed;
    if(this.lane!==p.x){
      if(this.lane||this.ghost||this.rematch||seconds<.63||this.jump||this.duck)return '';
      return p.x===1?'launchRight':'launchLeft';
    }
    // Point up or down only when the pose will still be valid at
    // contact. A missed bonus must never prompt a last-second turn.
    const up=p.wing==='up';
    if(seconds<.19||seconds>.61||(up?this.jump:this.duck))return 'launchReady';
    return up?'wingUp':'wingDown';
  }
  get firstMove(){
    return this.opening||(this.layout==='guida'||this.layout==='banda'?'left':null);
  }
  get cleanSweep(){
    return this.music&&this.crystalLeg===this.leg&&this.legNotes===3&&!this.bumped;
  }
  get openingHint(){
    if(!this.exitLane||this.distance>=FIRST_ROW||this.lane===this.exitLane)return '';
    const eta=(FIRST_ROW-this.distance)/this.speed;
    if(eta>1.65)return '';
    const jump=this.opening==='up',remaining=jump?this.jump:this.duck;
    if(remaining>eta+(jump ? .055:0))return '';
    // A very early swipe will expire before impact. A second identical
    // swipe cannot restart an active move. Point at the reachable exit.
    if(remaining>0)return !this.lane&&eta>.18?(this.exitLane===1?'exitRight':'exitLeft'):'';
    if(eta<=.74)return this.opening;
    // The sign shows the lateral exit from the middle. Do not send a
    // player two lanes across after they have gone to the opposite edge.
    if(this.lane)return '';
    return this.exitLane===1?'sideRight':'sideLeft';
  }
  get forkHint(){
    const f=this.firstFork;
    if(!f||this.distance>=f.z)return '';
    const seconds=(f.z-this.distance)/this.speed;
    if(seconds>1.55)return '';
    // A suggested gesture must still be active when we reach the obstacle.
    if(seconds<=.69&&this.lane===f.x){
      if((f.slide?this.duck:this.jump)>0)return '';
      return f.slide?'down':'up';
    }
    return f.safe<f.x?'safeLeft':'safeRight';
  }
  // The wings can move forward to the crest on a direct pickup. Keep
  // one continuous cue and return the HUD to the next turn in time.
  get porticoHint(){
    if(!this.portico)return '';
    const b=this.bridges[0];
    if(!b||b.up===null||b.wingDone)return '';
    if(!b.up&&this.lane===-b.side)return '';
    const end=this.relay?CLIMB:PORTICO_STAR;
    const time=(b.z+end*b.size-.6-this.distance)/this.speed;
    if(time<-.12)return '';
    if(time<.19||(b.up?this.jump:this.duck)){
      if(this.relay&&b.up&&b.passedWings)return '';
      return 'launchReady';
    }
    return b.up?'wingUp':'wingDown';
  }
  get bridgeHint(){
    if(!this.viaducts)return '';
    const b=this.bridges[0];
    if(!b)return '';
    const t=(this.distance-b.z)/b.size;
    if(t<0){
      // Don't invite a lane change while the preceding row is in play.
      if(t< -15||t> -2||this.distance<=b.readyAfter)return '';
      return b.side===1?'rampRight':'rampLeft';
    }
    if(!b.up||t<5)return '';
    if(this.hoops){
      if(!b.hitRing&&t<FIRST_RING){
        if(this.lane===b.enter)return 'ringReady';
        // Never send the runner across two lanes at the crest.
        if(t>11.5||Math.abs(this.lane-b.enter)>1)return '';
        return this.lane<b.enter?'ringRight':'ringLeft';
      }
      if(this.lane!==b.prize){
        if(t>16.2||Math.abs(this.lane-b.prize)>1)return '';
        return this.lane<b.prize?'roofRight':'roofLeft';
      }
    }
    // A lateral swipe during the climb is held until the crest. Stop
    // suggesting it before the jump/slide window or if already queued.
    if(this.lane!==b.prize){
      if(t>13||Math.abs(this.lane-b.prize)>1&&t>10)return '';
      return this.lane<b.prize?'roofRight':'roofLeft';
    }
    if(t<14.5||t>19.2||this.jump||this.duck)return '';
    return b.slide?'roofDown':'roofUp';
  }
  get railHint(){
    if(!this.rails)return '';
    const b=this.bridges[0];
    if(!b||b.up!==false)return '';
    const t=(this.distance-b.z)/b.size;
    if(t>=TRAM)return '';
    if(this.lightning&&b.tickets===2&&this.lane===-b.side){
      if(b.charged)return b.side===1?'railFlashRight':'railFlashLeft';
      if(t<BOLT)return b.side===1?'railChoiceRight':'railChoiceLeft';
    }
    // Never ask for a late dive into the tram lane. Give the exit priority
    // even when a player has missed the pair or changed lanes late.
    if(b.tickets===2||t>=18||t>16&&!b.tickets){
      return this.lane===-b.side?(b.side===1?'railRight':'railLeft'):'';
    }
    if((b.first||this.lightning&&this.lane===-b.side)&&(t<13||this.lane===-b.side||b.tickets)){
      return this.lightning?'railPreview':'railOffer';
    }
    return '';
  }
  get wingHint(){
    const w=this.wingStar;
    if(!w||w.done||this.distance>=w.z-.6)return '';
    // A precise command is safe only AFTER choosing the unobstructed
    // side. The two prizes are shown in their actual left/right order.
    const eta=(w.z-.6-this.distance)/this.speed;
    if(eta>1.38||this.lane!==w.x&&this.lane!==w.partner)return '';
    if(this.lane===w.x&&eta<=.64){
      if(this.jump||this.duck||eta<.19)return '';
      return w.wing==='up'?'wingUp':'wingDown';
    }
    const obstacle=(w.z-2.6-this.distance)/this.speed;
    if(this.lane===w.partner&&obstacle<=.65){
      if(this.jump||this.duck||obstacle<.12)return '';
      return w.wing==='up'?'down':'up';
    }
    if(obstacle<.2)return '';
    return w.x<w.partner?'wingLeft':'wingRight';
  }
  get marketHint(){
    const m=this.markets?.[0];
    if(!m)return;
    const eta=(m.z-this.distance)/this.speed;
    // The arrows appear only when both gestures last to the line.
    if(eta>.69||eta<.08||this.lane===m.bypass)return;
    if(this.jump>0||this.duck>0)return;
    return m;
  }
  get ribbonHint(){
    const b=this.bands?.[0];
    if(!b||this.distance<=b.after||this.lane===b.bypass)return '';
    const eta=(b.z-this.distance)/this.speed;
    if(eta>1.45||eta<.08)return '';
    if(eta>.69)return 'ribbon';
    if(this.jump>eta+.055)return 'ribbonUp';
    if(this.duck>eta)return 'ribbonDown';
    // An early swipe may expire before the ribbon. Only show a gesture
    // the runner can start now, even while the other one is finishing.
    return this.jump?'ribbonOnlyDown':this.duck?'ribbonOnlyUp':'ribbonNow';
  }
  get bellHint(){
    const b=this.bells?.[0];
    // Never suggest a jump while a lateral dodge is still needed. Leave
    // a margin for the star shortcut and for the last frames of a swipe.
    if(!b||this.lane!==b.x||Math.abs(this.x-b.x)>.42||this.jump||this.drop)return '';
    const eta=(b.z-this.distance)/this.speed;
    if(eta>1.1||eta<.17)return '';
    return eta>.64?'bell':'bellUp';
  }
  get starValue(){return Math.round(this.speed*10);}
  scheduleBridge(i,leg){
    const roll=this.random();
    if(!this.viaducts||leg<14){
      this.nextBridge=i+8+Math.floor(roll*5);
      return;
    }
    // A wave spans more metres at higher speed. Reserve whole legs
    // instead, with at most two repetitions of the same interval.
    let gap=roll<.5?2:3;
    if(gap===this.bridgeGap&&this.repeatedGap)gap=5-gap;
    this.repeatedGap=gap===this.bridgeGap;
    this.bridgeGap=gap;
    this.nextBridgeLeg=leg+gap;
    this.nextBridge=Infinity;
  }
  // One reachable line per wave. A fork offers a more demanding second
  // line with a crystal AFTER the obstacle. Its lane is always adjacent.
  festivalWave(){
    const i=this.wave++,d=this.next,rand=this.random,prev=this.route;
    const opening=this.music&&Math.floor(d/LEG)>=this.nextSong;
    if(opening){
      // The first lesson keeps its three required gestures and its roof.
      // Later cities reserve the opening bars before a ramp can be placed.
      // At high speed a bridge no longer fits after the song. Use an
      // early ramp if the landing and all three notes fit in this city.
      const size=speedForLeg(this.nextSong)/10;
      // A late-game viaduct takes 4.1 s including the landing. Keep
      // the entire song before the exit, even on the fastest course.
      const leg=this.nextSong;
      const start=this.nextBridgeLeg?Math.max(d,leg*LEG+17):d;
      const canPlace=this.nextBridgeLeg?
        leg>=this.nextBridgeLeg&&this.lastMove!=='music'&&
          start+(41+20*beatSpan(leg))*size<(leg+1)*LEG-1:
        leg>=4&&i>=this.nextBridge&&d%LEG>16&&d%LEG+56*size<LEG-3;
      if(canPlace){
        this.addBridge(start,size,prev||(rand()<.5?-1:1));
        this.next=start+41*size;
        this.scheduleBridge(i,leg);
        return;
      }
      const ready=this.nextSong===0?i>=((this.layout==='musica'||this.layout==='guida'||this.layout==='banda')?6:2):d%LEG>=35;
      if(ready){
        this.addMusic(d,prev);return;
      }
    }
    // Reserve a crystal after every song. A ramp or a boundary must
    // never remove the last opportunity to earn the city's stamp.
    const encore=this.music&&this.lastMove==='music';
    if(!encore&&i>=this.nextBridge&&(!opening||!this.nextSong)){
      const size=speedForLeg(Math.floor(d/LEG))/10;
      if(d%LEG>16&&d%LEG+(EDGE+8)*size<LEG-5){
        this.addBridge(d,size,prev|| (rand()<.5?-1:1));
        this.scheduleBridge(i,Math.floor(d/LEG));
        return;
      }
    }
    const guide=(this.layout==='debutto'||this.layout==='scuola'||this.layout==='passo'||this.layout==='musica'||this.layout==='guida'||this.layout==='banda')&&i<3?cues[i]:'';
    const row=['','',''];
    let lane=prev,alternate=-1;
    const adjacent=()=>prev===0?(rand()<.5?-1:1):0;
    let move;
    if(!i&&(this.layout==='incroci'||this.layout==='sfilata')){
      this.opening=firstGesture(rand);
      move=this.opening==='up'?'jump':this.opening==='down'?'slide':'turn';
    }
    else if(guide)move=['turn','jump','slide'][i];
    else if(i===0)move='turn';
    else if(encore||i%4===1&&(!this.music||this.lastMove!=='fork'))move='fork';
    else{
      const moves=['turn','jump','slide','turn'];
      move=moves[Math.floor(rand()*moves.length)];
      if(move===this.lastMove)move=move==='turn'?(rand()<.5?'jump':'slide'):'turn';
    }
    this.lastMove=move;
    if(move==='turn'){
      lane=guide?-1:!i&&this.opening?(this.opening==='left'?-1:1):adjacent();
      row.fill('barrier');row[lane+1]='';
    }else if(move==='fork'){
      // The crystal is on the other side of a jump or slide, while the
      // regular lane is always open and needs no last-second lateral swipe.
      lane=i===1&&this.exitLane?this.exitLane:adjacent();
      alternate=prev+1;this.forkLane=prev;
      row[alternate]=rand()<.5?'pot':'awning';
      row[1-lane-prev]='barrier';
    }else{
      row.fill(move==='jump'?'pot':'awning');
      if(!i&&this.opening){
        // The bypass continues into the free lane of the first crystal
        // fork. Both rewards remain reachable without a double sidestep.
        this.exitLane=adjacent();
        row[this.exitLane+1]='';
      }else if(!guide&&i>1&&rand()<.55)row[adjacent()+1]='';
    }
    // Replace at most one ordinary jump or slide row per city. Preserve
    // the bypass, both original timing windows and the random stream.
    // The first three guided gestures and all forks retain their signs.
    const leg=Math.floor(d/LEG);
    let ribbon;
    if(this.bands&&leg>=this.nextBandLeg&&i>0&&!guide&&(move==='jump'||move==='slide')&&
       Math.min(d%LEG,LEG-d%LEG)>speedForLeg(leg)*.72){
      let after=0;
      for(let j=this.items.length-1;j>=0;j--){
        if(this.items[j].kind!=='star'){after=this.items[j].z;break;}
      }
      ribbon={z:d,bypass:row.indexOf('')-1,after};
      this.bands.push(ribbon);
      this.nextBandLeg=leg+1;
    }
    // A row of identical obstacles can support a second approach.
    // Keep the original star lane and every open bypass. Never send
    // someone across two lanes, or change the random stream.
    let market;
    if(this.markets&&i>0&&!guide&&!ribbon&&(move==='jump'||move==='slide')){
      const side=lane?0:row[0]&&row[2]?((this.startCity+leg+i)%2?1:-1):row[0]?-1:1;
      if(row[side+1]){
        row[side+1]=move==='jump'?'awning':'pot';
        market={z:d,x:side,slide:move==='jump',bypass:row.indexOf('')-1};
        this.markets.push(market);
      }
    }
    if(this.travel&&alternate>=0&&!this.firstFork){
      this.firstFork={z:d,x:prev,safe:lane,slide:row[alternate]==='awning'};
    }
    for(let j=0;j<3;j++){
      const kind=row[j];if(!kind)continue;
      this.items.push({z:d,x:j-1,kind,guide,ribbon,market,dir:Math.sign(lane-j+1),
        firstJump:!!this.opening&&!i&&j===1&&move==='jump',
        crystalLane:this.travel&&j===alternate,
        tram:kind==='barrier'&&j===prev+1&&(i===0||i%3!==0),festival:!guide&&(i+j)%3!==1});
    }
    // A bell hangs over the one clear lane of a turn. In particular
    // this gives the crystal path something to do when it runs straight
    // through the next row. No extra obstacle, random draw or star row.
    if(this.bells&&i>1&&move==='turn'&&Math.min(d%LEG,LEG-d%LEG)>.65*speedForLeg(leg)){
      this.bells.push({z:d,x:lane});
    }
    const rewardStart=this.items.length,lead=d-8;
    this.items.push({z:lead,x:lane,kind:'star',route:true});
    this.items.push({z:d-4.3,x:lane,kind:'star',rise:!ribbon&&move==='jump',low:!ribbon&&move==='slide'});
    this.items.push({z:d+2.6,x:lane,kind:'star',rise:!ribbon&&move==='jump',low:!ribbon&&move==='slide'});
    if(!i&&(this.portico||this.course==='slancio'))this.addLaunch(this.exitLane||lane,lead);
    if(market){
      for(let j=rewardStart;j<rewardStart+3;j++){
        const o=this.items[j],bend=j>rewardStart;
        o.paired=true;o.partner=market.x;
        this.items.push({z:o.z,x:market.x,kind:'star',option:true,paired:true,partner:lane,
          rise:bend&&!market.slide,low:bend&&market.slide});
      }
    }
    if(encore&&alternate>=0&&(this.viaducts||this.course==='ali'||this.course==='ali-guida')){
      // The clear lane is still playable without a gesture. Its last star
      // is paired with the crystal, so the two prizes cannot stack.
      this.wingStar=this.items.at(-1);
      const up=row[alternate]==='awning';
      this.wingStar.wing=up?'up':'down';
      this.items.at(-2).low=!up;
    }
    if(alternate>=0){
      this.items.push({z:lead,x:prev,kind:'star',option:true});
      this.items.push({z:d-4.3,x:prev,kind:'star',option:true,rise:row[alternate]==='pot',low:row[alternate]==='awning'});
      this.items.push({z:d+2.6,x:prev,kind:'star',gem:true,shortcut:true,rise:row[alternate]==='pot',low:row[alternate]==='awning'});
    }
    if(this.travel&&alternate>=0){
      for(let j=rewardStart;j<this.items.length;j++){
        const o=this.items[j];
        o.paired=true;o.partner=o.x===lane?prev:lane;
        o.partnerGem=o.x===lane&&o.z===d+2.6;
      }
    }
    this.route=lane;
    this.next+=guide?23:speedForLeg(leg)*(1.07+.42*Math.pow(.79,leg)+rand()*.23);
  }
  // The parade leaves the whole three-note path free, including the
  // step from the first to the second note. Historic routes stay open.
  addMusic(z,prev){
    const leg=Math.floor(z/LEG),city=(this.startCity+leg)%24;
    const speed=speedForLeg(leg),spacing=speed*beatSpan(leg);
    const turn=this.random()<.5?1:-1;
    const side=city%2===0?turn:-turn;
    // After a fork either exit must be able to reach the first beat
    // with at most one swipe. A player on the lower road can join too.
    const x=prev?0:(this.lastMove==='fork'?this.forkLane:side);
    // On the return trip the second city answers the first. Keep the
    // drum and entrance, then change the turn at the centre of the road.
    const reply=this.reply&&city>=12;
    const turnSign=reply?-1:1;
    const middle=x?0:turnSign*(city%3===0?prev:-prev);
    const end=middle?0:turnSign*(city%3===1?x:-x);
    // The pair of beats is long-short, even or short-long. The two
    // endpoints stay fixed, so the following obstacle is never too close.
    const swing=((city+(reply?1:0))%3-1)*.14;
    const song={city,z,spacing,step:0,hits:0,mask:0,lanes:[x,middle,end],
      at:[z,z+spacing*(1+swing),z+spacing*2]};
    // At a centre-side-centre passage both paths use one lateral swipe
    // per beat. Skip a city between duets and keep the opening unchanged.
    if(leg>=this.nextChordLeg&&middle&&x===0&&end===0){
      song.chord=-middle;
      this.nextChordLeg=leg+2;
    }
    if(this.parade){
      // The drum is passed before the first note becomes collectible.
      // Moving on the first chime cannot lead back into the obstacle.
      song.drum={kind:'barrier',x:prev,dir:x-prev,z:z-speed*.1,drum:true};
      // At top speed the previous row can still be in the way when
      // the sign comes into range. Never ask for a turn before it clears.
      song.readyAfter=0;
      for(let i=this.items.length-1;i>=0;i--){
        const o=this.items[i];
        if(o.kind!=='star'){song.readyAfter=o.z;break;}
      }
      song.beats=0;
      this.items.push(song.drum);
    }
    this.songs.push(song);
    this.nextSong=leg+1;
    this.next=z+spacing*2+speed*(1.35+.32*Math.pow(.8,leg));
    this.route=end;
    this.lastMove='music';
  }
  get promptedSong(){
    const s=this.songs[0];
    if(s&&s.step<3&&s.z-this.distance<this.speed*1.36&&(!s.drum||this.distance>=s.readyAfter))return s;
  }
  get bisOffer(){
    const s=this.songs[0];
    return this.bisRoute&&this.ward&&!!s&&s.step<3&&s.hits===s.step;
  }
  playMusic(signal){
    const song=this.songs[0],n=song.step;
    if(n===3){
      if(this.distance>song.at[2]+this.speed*.7)this.songs.shift();
      return;
    }
    const dt=(song.at[n]-this.distance)/this.speed;
    if(song.drum&&song.beats<2&&dt<=(song.beats ? .57:1.04)){
      song.drum.beatAt=this.clock;
      signal('drum',song.beats++);
    }
    if(dt>.075)return;
    if(dt<-.095){
      if(n===1&&song.chord&&this.lane===song.chord)song.missedChord=true;
      song.step++;this.missedNote=true;return;
    }
    // One beat, two exits. Sliding on the double note substitutes for
    // the regular note. Missing it has no collision or shield cost.
    const chord=n===1&&song.chord&&this.duck>0&&Math.abs(this.x-song.chord)<=.54;
    if(!chord&&Math.abs(this.x-song.lanes[n])>.54)return;
    song.step++;song.hits++;song.mask|=1<<n;this.notes++;this.legNotes++;this.stars++;
    this.score+=this.starValue*this.multiplier;
    if(chord){
      song.played=true;this.chords++;
      this.stars+=CHORD_BONUS;
      this.score+=CHORD_BONUS*this.starValue*this.multiplier;
    }
    signal('note',n);
    if(chord)signal('chord',song.city);
    if(song.hits===3){
      this.perfect++;
      if(this.ward){
        // The third note still accepts the ordinary ground route. Jumping
        // trades its guaranteed bonus for a run of consecutive pickups.
        if(this.bisRoute&&this.jump>0&&this.height>.6){
          this.bisLeft=BIS_ROWS;this.bisStarts++;
          signal('bis',song.city);
        }else{
          this.stars+=5;this.score+=5*this.starValue*this.multiplier;
          signal('encore',song.city);
        }
      }else{
        this.ward=true;signal('shield',song.city);
      }
    }
  }
  addBridge(z,size,side){
    const first=this.bridgeIndex++===0;
    const slide=!first&&this.random()<.5;
    const prize=!first&&this.random()<.45?side:0;
    const b={z,size,side,prize,slide,up:null,first,tickets:0};
    if(this.hoops){
      // Six approaches. A new city's roof changes the actual gestures.
      // Reuse the two old draws on later bridges, never the street RNG.
      const city=(this.startCity+Math.floor(z/LEG))%24;
      const pattern=(city+Math.floor(city/6)+(slide?1:0)+(prize?2:0))%6;
      b.enter=pattern%3===0?side:0;
      b.prize=pattern%3===0?0:pattern%3===1?-side:side;
      b.slide=!!(pattern%2);
    }
    if(this.viaducts){
      b.readyAfter=0;
      for(let j=this.items.length-1;j>=0;j--){
        if(this.items[j].kind!=='star'){b.readyAfter=this.items[j].z;break;}
      }
    }
    this.bridges.push(b);
    // One timing per pair. Collecting either side keeps the same chain.
    const pair=(t,x,extra={},street=0)=>{
      const at=z+t*size;
      this.items.push({kind:'star',z:at,x:street,route:true,ticket:this.rails&&street!==0,level:t>0?false:undefined,bridge:b,paired:t<0,partner:x});
      this.items.push({kind:'star',z:at,x,option:true,level:t>0?true:undefined,bridge:b,paired:t<0,partner:street,...extra});
    };
    this.items.push({kind:'barrier',x:-side,z,dir:side,entry:true});
    pair(-8/size,side);
    pair(-3/size,side);
    pair(2,side);
    pair(PORTICO_STAR,side);
    if(this.portico){
      // These stars still belong to separate levels. Never add another
      // row or move a ticket, even if the player ignores the bonus.
      this.items.at(-2).wing='down';
      this.items.at(-1).wing='up';
    }
    pair(CLIMB,side);
    // A wide, empty deck on either side of the prize. The player can
    // always abandon the risky line, even after choosing the upper path.
    // Below, a short detour keeps the chain alive. The straight road
    // remains safe for players who ignore the two stars.
    if(this.hoops){
      // Both lines on the roof keep the chain. The first hoop, unlike
      // an ordinary star, can only be collected in person. Its twin
      // is a direct line to the gem for runners skipping the challenge.
      const at=z+FIRST_RING*size;
      this.items.push({kind:'star',z:at,x:b.enter,level:true,bridge:b,paired:true,partner:b.prize,ring:true});
      this.items.push({kind:'star',z:at,x:b.prize,level:true,bridge:b,paired:true,partner:b.enter});
      this.items.push({kind:'star',z:z+15*size,x:-side,route:true,ticket:true,level:false,bridge:b});
    }else pair(15,prize,{},-side);
    pair(18,b.prize,{rise:!b.slide,low:b.slide},-side);
    this.items.push({z:z+21*size,kind:b.slide?'awning':'pot',x:b.prize,festival:true,level:true,bridge:b});
    if(this.lightning){
      // The centre star marks the actual return line. Both early and late
      // returners can keep the chain. The roof retains its original timing.
      this.items.push({kind:'star',z:z+23.6*size,x:b.prize,level:true,bridge:b,option:true,rise:!b.slide,low:b.slide,gem:true,shortcut:true});
      this.items.push({kind:'star',z:z+TRAM*size,x:0,level:false,bridge:b,route:true});
    }else pair(23.6,b.prize,{rise:!b.slide,low:b.slide,gem:true,shortcut:true});
    if(this.rails){
      // A streetcar in the outside lane only. At all speeds the player
      // has 0.88 s from the second ticket to the collision line.
      this.items.push({kind:'barrier',x:-side,z:z+TRAM*size,level:false,bridge:b,tram:true,underpass:true,dir:side});
    }
    this.route=0;
    this.lastMove='bridge';
    this.next=z+(47+this.random()*2)*size;
  }
  bridgeStep(dt,signal){
    const b=this.bridges[0];
    if(!b)return;
    const t=(this.distance-b.z)/b.size;
    if(t<0)return;
    if(b.up===null){
      b.up=this.x*b.side>.48;
      if(b.up){this.roofs++;signal('ramp',b.side);}
      else if(this.relay&&this.lane!==-b.side&&Math.abs(this.x)<.49)signal('under');
    }
    if(b.up){
      if(t<=EDGE){
        this.elevation=rampHeight(t);
        const u=Math.min(1,t/CLIMB);
        this.slope=6*ROOF*u*(1-u)/(CLIMB*b.size*.78);
      }else if(this.elevation>0){
        // Step off the end, fall under constant gravity, absorb the landing.
        this.drop+=dt;
        this.elevation=Math.max(0,ROOF-9*this.drop*this.drop);
        if(!this.elevation){
          this.drop=0;
          if(!this.jump)this.landing=1;
        }
      }
    }
    if(this.lightning&&!b.up&&t>=BOLT&&b.charged===undefined){
      // Sample once at the bolt. The magnet and a return to the rails
      // after crossing it cannot earn the bonus. Pay only at the tram.
      b.charged=b.tickets===2&&this.lane===-b.side&&Math.abs(this.x+b.side)<.49;
      if(b.charged)signal('charge',b.side);
    }
    if(t>EDGE+8)this.bridges.shift();
  }
  fill(){
    // Every row has a route that can be reached from the previous one.
    // The opening lessons stop at the action, not at a countdown.
    while(this.next<this.distance+96){
      if(this.course){this.festivalWave();continue;}
      const i=this.wave++,d=this.next,rand=this.random;
      let lane=this.route,kind='',row=['','',''];
      if(i<3){
        if(!i){lane=-1;row[1]=row[2]='barrier';}
        else {kind=i===1?'pot':'awning';row.fill(kind);}
      }else{
        const r=rand(),prev=lane;
        lane=clamp(lane+(rand()<.5?-1:1),-1,1);
        if(prev===lane)lane=0;
        if(r<.42){
          row[prev+1]='barrier';
          if(rand()<.7)row[3-(prev+1)-(lane+1)]=rand()<.5?'pot':'barrier';
        }else if(r<.72){
          kind=rand()<.5?'pot':'awning';
          row.fill(kind);
          lane=prev;
          if(rand()<.55)row[(lane+2)%3]='';
        }else{
          row[prev+1]=rand()<.5?'pot':'awning';
          row[3-(prev+1)-(lane+1)]='barrier';
        }
      }
      const guide=i<3?cues[i]:'';
      for(let j=0;j<3;j++)if(row[j])this.items.push({z:d,x:j-1,kind:row[j],guide,dir:Math.sign(lane-j+1),festival:i>=3&&(i+j)%3===1});
      // Stars trace a safe line. They are never inside scenery.
      const lead=kind?d-8.5:d-6;
      this.items.push({z:lead,x:lane,kind:'star'});
      // A riskier second line leads through another open lane. The original
      // star trail is always viable and has priority for the guided run.
      if(i>=4&&i%3===1){
        const alt=row.findIndex((kind,j)=>!kind&&Math.abs(j-1-lane)===1);
        if(alt>=0)this.items.push({z:lead,x:alt-1,kind:'star',gem:true,shortcut:true});
      }
      if(i>2&&rand()<.68)this.items.push({z:d+4,x:lane,kind:'star'});
      this.route=lane;
      // Tighten the rhythm as well as accelerating. The minimum interval
      // still lets a jump finish before a second jump is needed.
      const leg=Math.floor(d/LEG);
      const delay=.91+1.15*Math.pow(.78,leg)+rand()*.28;
      this.next+=i<3?23:speedForLeg(leg)*delay;
    }
    this.items.sort((a,b)=>a.z-b.z);
  }
  // A fork is a single reward. If the runner takes the crystal in person,
  // the magnet must never take its companion star first, even mid-swipe.
  pulls(o){
    if(!this.magnet||o.gem||o.ticket||o.ring||o.kind!=='star')return false;
    if(o.level!==undefined&&o.level!==o.bridge.up)return false;
    if(o.z-this.distance>this.magnet*this.speed+.6)return false;
    return !o.paired||Math.abs(this.x-o.partner)>.57;
  }
  input(dir){
    if(this.dead)return;
    if(dir==='left'||dir==='right'){
      const dest=clamp(this.lane+(dir==='left'?-1:1),-1,1);
      if(this.precision&&dest!==this.lane){
        // Only a deliberate departure from a settled lane counts. A
        // reversal in transit must never turn a head-on hit into a save.
        this.swipeAt=this.clock-this.changedAt>=.32&&Math.abs(this.x-this.lane)<.02?this.clock:-2;
        this.changedAt=this.clock;
        this.fromLane=this.lane;
      }
      this.lane=dest;
    }else if(dir==='up'&&this.jump<=0&&!this.drop){
      this.jump=JUMP;this.duck=0;
    }else if(dir==='down'&&this.duck<=0){
      this.settle=this.height;this.duck=DUCK;this.jump=0;
    }
  }
  finishBis(signal){
    this.bisEarned=BIS_ROWS-this.bisLeft;
    this.bisLeft=0;
    this.bisUntil=this.clock+1.22;
    if(this.bisEarned===BIS_ROWS)this.bisClears++;
    signal('bisEnd',this.bisEarned);
  }
  get bisEnding(){return !this.bisLeft&&this.clock<this.bisUntil;}
  breakChain(signal){
    this.chain=0;this.multiplier=1;
    if(this.bisLeft)this.finishBis(signal);
  }
  addToChain(n){
    this.chain+=n;
    this.longest=Math.max(this.longest,this.chain);
    this.multiplier=this.chain>=10?3:this.chain>=5?2:1;
  }
  // Resolve only the obstacle we were actually running towards. At
  // 120 Hz a lateral step takes nine ticks to clear its collision box.
  // Ticks 4–8 skim the corner, 9–33 are a clean last-second dodge.
  checkDodge(o,signal){
    if(this.learn||o.guide||o.entry||o.underpass||o.kind!=='barrier'||
      o.x!==this.fromLane||this.clock-this.swipeAt>.2750001)return false;
    const side=this.lane-o.x,offset=(this.x-o.x)*side;
    if(offset<.22)return false;
    // The destination has to be clear at this exact row, even when
    // the other obstacle was evaluated first in the collision loop.
    for(const next of this.items){
      if(next.z>o.z)break;
      if(next.z===o.z&&next.x===this.lane&&next.kind!=='star')return false;
    }
    this.swipeAt=-2;
    this.dodgeAt=this.clock;
    if(offset>.51){
      this.brushSide=0;
      // A late turn can forgo both stars leading into the clear lane.
      // Let the four earned stars rebuild that streak immediately.
      this.dodges++;
      this.addToChain(DODGE_BONUS);
      this.stars+=DODGE_BONUS;
      this.score+=DODGE_BONUS*this.starValue*this.multiplier;
      signal('dodge',side);
    }else{
      // Keep the shield for a full impact, but lose the city's clean
      // run and the multiplier. Do not move or teleport the player.
      this.brushSide=side;
      this.grazes++;
      this.bumped=true;
      this.breakChain(signal);
      signal('graze',side);
    }
    return true;
  }
  get height(){
    const t=this.jump/JUMP;
    return 4.5*t*(1-t)+this.settle;
  }
  tick(dt,signal){
    if(this.dead)return;
    this.clock+=dt;
    // During the narrow approach, the kerb separates the levels. Preserve
    // swipes as a target and release them at the crest, including in replays.
    const bridge=this.bridges[0];
    let target=this.lane;
    if(bridge&&bridge.up!==null&&this.distance<bridge.z+CLIMB*bridge.size){
      if(bridge.up)target=bridge.side;
      else if(target===bridge.side)target=0;
    }
    const dx=target-this.x;
    this.lean+=(clamp(dx*2,-1,1)-this.lean)*(1-Math.exp(-dt*13));
    // Soften the last third of a lane change without queuing swipes.
    this.x+=clamp(dx*(1-Math.exp(-dt*30)),-dt*7,dt*7);
    if(Math.abs(this.x-target)<.003)this.x=target;
    this.duck=Math.max(0,this.duck-dt);
    this.landing=this.jump>0&&this.jump<=dt?1:Math.max(0,this.landing-6*dt);
    this.jump=Math.max(0,this.jump-dt);
    this.slide=clamp(this.slide+(this.duck>.105?9:-9)*dt,0,1);
    this.settle=Math.max(0,this.settle-10*dt);
    this.follow+=(this.x-this.follow)*(1-Math.exp(-dt*9));
    this.cue='';
    const step=this.speed*dt;
    if(this.learn){
      for(const o of this.items){
        const ahead=o.z-this.distance;
        if(!o.guide||o.done||ahead<0)continue;
        const turn=o.guide==='left';
        if(ahead>(turn?12.5:6.5))break;
        const eta=ahead/this.speed;
        const ready=o.guide==='left'?this.lane===-1:o.guide==='up'?this.jump>eta+.055:this.duck>eta;
        if(!ready)this.cue=o.guide;
        if(!ready&&ahead<=(turn?8.2:4.2)){
          this.motion=Math.max(0,this.motion-dt*5);
          return;
        }
        break;
      }
    }
    this.motion=Math.min(1,this.motion+dt*6);
    // A quick two-metre cut through a marked open lane. Integrate the extra
    // distance across several ticks so collisions, pickups and replay all agree.
    const cut=Math.min(this.cut||0,step*.42);
    this.cut=(this.cut||0)-cut;
    if(this.magnet>0){
      // A bonus star sweeps in from the kerb each second. It never counts
      // as a missed row or advances the combo. Refreshing cannot duplicate it.
      this.pulse+=Math.min(dt,this.magnet);
      this.magnet=this.magnet<=dt+1e-8?0:this.magnet-dt;
      if(this.pulse>=1-1e-8){
        this.pulse=0;this.bonus++;this.stars++;
        this.score+=this.starValue*this.multiplier;
        signal('bonus',this.x);
      }
      if(!this.magnet)this.pulse=0;
    }
    this.distance+=step+cut;
    if(this.distance>=(this.leg+1)*LEG){
      // Count only the section just completed, even when starting abroad.
      // An unused shield carries over, an impact or a note never does.
      this.crownedAtExit=this.cleanSweep;
      if(this.crystalLeg===this.leg){
        this.golds++;
        if(this.crownedAtExit)this.crowns++;
        signal('gold',this.leg);
      }
      this.legNotes=0;this.bumped=this.missedNote=false;
      this.leg=Math.floor(this.distance/LEG);
      this.speed=speedForLeg(this.leg);
    }
    this.stride+=dt*(1.72+(this.speed-10)*.042)*Math.PI*2;
    if(this.distance>77)this.learn=false;
    if(this.bridges.length)this.bridgeStep(dt,signal);
    if(this.songs.length)this.playMusic(signal);
    if(this.bands?.length&&this.distance>=this.bands[0].z)this.bands.shift();
    if(this.markets?.length&&this.distance>=this.markets[0].z)this.markets.shift();
    for(const o of this.items){
      const gap=o.z-this.distance;
      if(gap>1.3)break;
      if(o.done)continue;
      if(o.level!==undefined&&o.level!==o.bridge.up){
        if(gap<=0)o.done=true;
        continue;
      }
      if(o.kind==='star'){
        if(gap<-.65){
          if(this.course){o.done=true;this.breakChain(signal);}
          continue;
        }
        if(gap>.6)continue;
        if(this.travel){
          // A gem right on the boundary belongs to its actual city.
          if(o.gem&&Math.floor(o.z/LEG)!==this.leg)continue;
          if(o.paired&&!o.gem&&Math.abs(this.x-o.partner)<=.57&&
            (o.partnerGem||Math.abs(this.x-o.x)>Math.abs(this.x-o.partner)))continue;
        }
        if(Math.abs(this.x-o.x)>.57){
          if(!this.pulls(o))continue;
          this.pulled++;
        }
        o.done=true;
        if(this.course){
          // Two stars abreast are one choice. Neither the unchosen prize nor
          // crossing the lane boundary can change the chain a second time.
          for(const other of this.items)if(other.kind==='star'&&other.z===o.z)other.done=true;
          this.addToChain(1);
        }
        this.stars++;
        this.score+=this.starValue*(o.gem?2:1)*this.multiplier;
        // Paired pickups already consumed both alternatives above. Only
        // an actual row earns an extra star. No recursive combo progress
        // from the magnet pulse, notes, or other skill bonuses.
        if(this.bisLeft){
          this.bisLeft--;this.bisStars++;this.stars++;
          this.score+=this.starValue*this.multiplier;
          if(!this.bisLeft)this.finishBis(signal);
        }
        if(o.shortcut)this.cut=2;
        if(this.travel&&o.gem){
          this.magnet=MAGNET;
          if(this.crystalLeg!==this.leg){this.stamps++;this.crystalLeg=this.leg;}
        }
        if(o.ticket)o.bridge.tickets++;
        if(o.ring){
          o.bridge.hitRing=true;
          signal('ring',o.x);
        }else signal(o.gem?'gem':o.ticket?'ticket':'star',o.x);
        if(o.gem&&o.bridge?.cleared&&o.bridge.hitRing){
          this.pairs++;
          this.stars+=RING_BONUS;
          this.score+=RING_BONUS*this.starValue*this.multiplier;
          signal('rings',o.x);
        }
        if(!o.wing)continue;
        const direct=Math.abs(this.x-o.x)<.45;
        const skill=direct&&(o.wing==='up'?this.jump>0&&this.height>.70:this.duck>.1&&this.slide>.6);
        if(o.bridge){
          const b=o.bridge;
          b.wingDone=true;
          // Carry the wings once, on the same level, without adding a
          // pickup, changing the chain or paying for a distant magnet.
          if(this.relay&&direct&&!skill&&!b.passedWings){
            const next=this.items.find(p=>p.bridge===b&&p.level===o.level&&p.kind==='star'&&p.z>o.z);
            if(next){
              next.wing=o.wing;
              b.passedWings=true;
              b.wingDone=false;
            }
          }
        }
        if(skill){
          this.wings++;this.wingAt=this.clock;
          if(o.bridge)this.porticoAt=this.clock;
          this.stars+=WING_BONUS;
          this.score+=WING_BONUS*this.starValue*this.multiplier;
          signal('wing',o.x);
        }
      }else if(gap<=0){
        o.done=true;
        if(o.underpass&&o.bridge.tickets===2&&Math.abs(this.x)<.49){
          const value=o.bridge.charged?FLASH_BONUS:3;
          this.passes++;this.stars+=value;
          if(o.bridge.charged)this.flashes++;
          this.score+=value*this.starValue*this.multiplier;
          signal(o.bridge.charged?'flash':'express',o.x);
        }
        if(this.precision&&this.checkDodge(o,signal))continue;
        // Adjacent stands ask for opposite gestures. At the seam resolve
        // just the nearer lane. A shield save cannot earn the market prize.
        if(o.market){
          const nearest=Math.abs(this.x)<=.5?0:Math.sign(this.x);
          if(nearest!==o.x)continue;
        }else if(Math.abs(this.x-o.x)>.51)continue;
        const jumping=this.jump>.055&&this.jump<JUMP-.025;
        if(o.ribbon){
          // Adjacent panels overlap at the lane boundary. The whole
          // ribbon can pay out once, for the gesture at the crossing.
          if(o.ribbon.passed)continue;
          if(jumping||this.duck>0){
            o.ribbon.passed=true;
            if(jumping){
              this.leaps++;this.leapAt=this.clock;
              this.stars+=RIBBON_BONUS;
              this.score+=RIBBON_BONUS*this.starValue*this.multiplier;
              signal('leap',o.x);
            }else{
              this.slides++;
              // A recharge preserves the pulse, without a second magnet,
              // a shortcut, a stamp or credit for collecting a crystal.
              this.magnet=MAGNET;
              signal('glide',o.x);
            }
            continue;
          }
        }else if(o.kind==='pot'?jumping:o.kind==='awning'&&this.duck>0){
          // A shield or a late side entry can save the run or collect
          // the gem, but neither counts as clearing the second hoop.
          if(this.hoops&&o.level)o.bridge.cleared=true;
          if(o.market&&o.x===o.market.x){
            this.stalls++;
            this.stars+=MARKET_BONUS;
            this.score+=MARKET_BONUS*this.starValue*this.multiplier;
            signal('market',o.x);
          }
          continue;
        }
        this.bumped=true;
        if(this.ward){
          // A single row can contain three touching obstacles. It costs
          // only one shield, even halfway between two lanes.
          this.ward=false;this.saving=this.clock;this.saves++;this.breakChain(signal);
          for(const row of this.items)if(row.z===o.z&&row.kind!=='star'){
            row.done=true;
            if(Math.abs(this.x-row.x)<=.51)row.broken=true;
          }
          signal('save',o.x);break;
        }
        this.drum=!!o.drum;
        this.tram=!!o.tram;
        this.stallHit=o.market?.x===o.x&&o.kind==='pot';
        this.fruit=!this.stallHit&&!o.ribbon&&o.festival&&o.kind==='pot';
        if(this.bisLeft)this.breakChain(signal);
        this.dead=o.ribbon?'ribbon':o.kind;
        signal('hit',o.x);
        break;
      }
    }
    if(this.bells?.length&&this.distance>=this.bells[0].z){
      const bell=this.bells.shift();
      // Judge contact only after resolving this row. A glancing impact,
      // shield save, slide or magnet can never ring a bell remotely.
      if(!this.dead&&this.jump>0&&this.height>=.62&&Math.abs(this.x-bell.x)<.45){
        this.bellAt=this.clock;this.bellLane=bell.x;this.bellsRung++;
        this.stars+=BELL_BONUS;
        this.score+=BELL_BONUS*this.starValue*this.multiplier;
        signal('bell',bell.x);
      }
    }
    while(this.items.length&&this.items[0].z<this.distance-9)this.items.shift();
    if(this.next<this.distance+81)this.fill();
  }
}

// Replay the inputs, never a saved score, with a bounded amount of work per frame.
export function reconstruct(record,random){
  const {tick,seed,learning,inputs}=record||{};
  if(!Number.isInteger(tick)||tick<1||tick>216000||!Number.isInteger(seed)||seed<0||seed>4294967295||
    typeof learning!=='boolean'||!Array.isArray(inputs)||inputs.length>8192)return;
  let previous=-1;
  for(const entry of inputs){
    if(!Array.isArray(entry)||entry.length!==2||!Number.isInteger(entry[0])||entry[0]<previous||
      entry[0]>tick||!['up','down','left','right'].includes(entry[1]))return;
    previous=entry[0];
  }
  const course=record.course??'';
  if(!courses.includes(course))return;
  const city=record.city??0;
  if(!Number.isInteger(city)||city<0||city>=24)return;
  const run=new Run(learning,random(seed),course,city),trace=[];
  let i=0,frame=0;
  function advance(){
    const stop=Math.min(tick,frame+72);
    while(!run.dead){
      while(inputs[i]?.[0]===frame)run.input(inputs[i++][1]);
      if(frame===stop)break;
      run.tick(1/120,()=>{});frame++;
      if(trace.length<180&&run.distance>=trace.length*6)trace.push(Math.round((run.x+1)*12));
    }
    return run.dead||frame===tick;
  }
  return {run,trace,advance,get frame(){return frame;},get index(){return i;}};
}
