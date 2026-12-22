export const styles=`
.cup-page.playing #sim .sprint-window.running{padding:0;background:#311260}
#sim .sprint-run{
  position:relative;isolation:isolate;width:100%;height:100%;max-width:max(700px,138vh);margin:auto;
  color:#fff9df;text-align:center;overflow:hidden;font-size:16px;line-height:1.16;
  user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:none;
  -webkit-tap-highlight-color:transparent;font-weight:900;letter-spacing:0;
  --bottom:max(14px,env(safe-area-inset-bottom));--plum:#38146e;--paper:#fff9e9;
}
.sprint-run canvas{will-change:transform}
.pr-weather{position:absolute;inset:-120px -10px 24%;pointer-events:none;opacity:.65;animation:mc-rain 1.1s linear infinite;mask-image:linear-gradient(black,transparent)}
.pr-weather.rain{background-image:linear-gradient(106deg,transparent 46%,#d1efff 47% 50%,transparent 51%);background-size:50px 120px}
.pr-weather.petals{background:radial-gradient(ellipse 4px 2px at 18% 68%,#ffb7d0 75%,transparent 80%),radial-gradient(ellipse 3px 4px at 81% 23%,#fff5b4 60%,transparent 75%);background-size:148px 120px;animation-duration:3.6s}
@keyframes mc-rain{to{transform:translateY(120px)}}
.sprint-run canvas,.sprint-run .pr-cover,.sprint-run .pr-home{position:absolute;inset:0;width:100%;height:100%;display:block}
#sim .sprint-run [hidden]{display:none!important}
#sim .sprint-run button{
  display:inline-flex;align-items:center;justify-content:center;border-radius:17px;font-size:16px;
  min-height:44px;min-width:44px;padding:0 12px;border:2px solid var(--plum);
  font-weight:1000;line-height:1.1;color:var(--plum);background:var(--paper);
  box-shadow:0 3px 0 var(--plum);margin:0;width:auto;touch-action:none
}
#sim .sprint-run button:focus-visible{outline:3px solid #fff;outline-offset:3px}
#sim .sprint-run button:active{transform:translateY(2px);box-shadow:none}
#sim .sprint-run button svg{width:24px;height:24px;flex-shrink:0}
#sim .sprint-run button.pr-go{
  height:clamp(48px,7.6vh,64px);border-radius:21px;font-size:clamp(21px,3.8vh,28px);
  background:linear-gradient(#ffeb70,#ffbf1b 80%);box-shadow:inset 0 3px 0 #fffdb590,inset 0 -4px 0 #ff981a,0 4px 0 var(--plum);
  width:100%;gap:10px;letter-spacing:-.7px
}
.sprint-run .pr-home{background:linear-gradient(transparent 74%,#30105273 90%,#301052df)}
.sprint-run .pr-top,.sprint-run .pr-bar{
  position:absolute;top:max(12px,env(safe-area-inset-top));left:3.2%;right:3.2%;
  display:flex;align-items:center;justify-content:space-between;gap:6px
}
#sim .sprint-run .pr-icon{padding:0}
.sprint-run .pr-title{
  position:absolute;top:max(65px,9%);left:0;right:0;transform:rotate(-4deg) skewX(-5deg);
  font-size:clamp(31px,min(12vw,6.6vh),64px);letter-spacing:-.045em;
  color:#fff9e5;text-shadow:0 .09em 0 #361361,0 .16em .18em #3d116f50;
  -webkit-text-stroke:.13em #42137c;paint-order:stroke fill;
}
.sprint-run .pr-title span{color:#ffdc2f}
.sprint-run .pr-best,.sprint-run .pr-pill{
  color:white;padding:7px 12px;background:#361361de;border-radius:15px;
  font-weight:900;font-size:14px;box-shadow:0 2px 0 #2f1053;
}
.sprint-run .pr-choice{
  position:absolute;bottom:var(--bottom);left:50%;transform:translateX(-50%);width:min(89%,350px);
  display:grid;gap:clamp(7px,1.3vh,14px);padding-bottom:2px;
}
.sprint-run .pr-cities{
  display:flex;align-items:center;justify-content:space-between;gap:4px;
  background:#39116bee;border-radius:18px;font-size:19px;box-shadow:0 3px 0 #2b0d53;
}
#sim .sprint-run .pr-cities button{color:white;background:#ffffff1a;border:0;box-shadow:none}
.sprint-run .pr-game{position:absolute;inset:0;contain:strict}
.sprint-run .pr-bar{justify-content:center}
.sprint-run .pr-pill{display:flex;align-items:center;gap:6px;font-size:16px;min-height:44px;padding:4px 10px}
.sprint-run .pr-country,.sprint-run .pr-records{font-size:13px;font-weight:800}
.sprint-run .pr-country{color:#ffe28d}
.sprint-run .pr-records{margin-top:5px;color:#6931a7}
.sprint-run .pr-bar .pr-pill{
  display:grid;grid-template-columns:1fr auto;gap:1px 5px;padding:5px 10px 7px;
  position:relative;overflow:hidden;font-variant-numeric:tabular-nums;white-space:nowrap;
}
.sprint-run .pr-meter{flex:1;max-width:175px;min-width:0}
.sprint-run .pr-bar .pr-stars{flex:0 0 134px;grid-template-columns:20px minmax(0,1fr)}
/* The boxes stay put when the score gains a digit. Resolve changes to
   the numbers inside their own cells, including the distance to a friend. */
.sprint-run :is(.pr-distance,.pr-total,.pr-race bdi){
  contain:strict;height:1.24em;line-height:1.24;min-width:0
}
.sprint-run .pr-race bdi{flex:1}
.sprint-run .pr-total{text-align:center}
.sprint-run .pr-name{grid-column:1/-1;font-size:14px;font-weight:900;color:#ffe277}
.sprint-run .pr-distance{text-align:left}
.sprint-run .pr-speed{color:#9dfbea;font-size:14px}
.sprint-run .pr-track{
  position:absolute;bottom:0;left:0;width:100%;height:4px;
  background:#16dfc6;transform-origin:left;transform:scaleX(0)
}
.sprint-run .pr-skill{
  position:absolute;top:calc(100% + 10px);left:50%;transform:translateX(-50%);
  display:flex;align-items:center;justify-content:center;gap:6px;max-width:96%;width:max-content;
  pointer-events:none;line-height:1.12;font-size:clamp(15px,4.4vw,20px);
  color:#291047;background:#ffda46;border:2px solid #fff9d1;border-radius:20px;
  padding:4px 10px;box-shadow:0 3px 0 #361661;
}
.sprint-run .pr-skill[data-level="1"]{top:calc(100% + 65px)}
.sprint-run .pr-skill[data-level="2"]{top:calc(100% + 107px)}
.sprint-run .pr-skill strong{display:flex;align-items:center;gap:3px;color:white;background:#481587;border-radius:14px;padding:3px 7px}
.sprint-run .pr-skill svg{width:18px;height:18px}
.sprint-run .pr-skill[data-contact]{color:white;background:#8b244d;padding:8px 13px}
.sprint-run .pr-skill[data-contact] strong,.sprint-run .pr-skill:not([data-contact]) i{display:none}
.sprint-run .pr-skill i{display:flex;position:relative}
.sprint-run .pr-skill i::after{
  content:"";position:absolute;inset:calc(50% - 1px) -3px auto;height:2px;
  background:white;box-shadow:0 0 0 1px #681536;transform:rotate(-45deg)
}
@media(min-width:520px) and (max-height:590px){
  /* Reserve the same space for the counters with or without a reward. */
  .sprint-run .pr-meter{flex:0 0 clamp(150px,100% - 386px,175px)}
  .sprint-run .pr-bar .pr-skill{position:static;transform:none;width:auto;font-size:14px;gap:4px;padding-inline:6px}
  .sprint-run .pr-skill strong{flex-shrink:0;padding-inline:4px}
}
@media(prefers-reduced-motion:no-preference) and (min-height:591px){
  .cup-page:not(.mc-still,.mc-battery,.mc-easy) .pr-skill{animation:prDodge .24s ease-out}
}
@keyframes prDodge{
  from{transform:translate(-50%,8px) scale(.86)}
  60%{transform:translate(-50%,0) scale(1.05)}
}
.sprint-run .pr-chain{
  position:absolute;bottom:0;left:0;right:0;height:4px;
  transform-origin:left;transform:scaleX(0);background:#ffd13d
}
.sprint-run .pr-chain[data-multiplier="2"]{background:#75fbea}
.sprint-run .pr-chain[data-multiplier="3"]{background:linear-gradient(90deg,#ff87af,#ffcc34,#75fbea)}
.sprint-run .pr-stars svg{width:20px;height:20px}
.sprint-run .pr-stars .pr-value{grid-column:1/-1;font-size:12px;color:#ffe277}
.sprint-run [data-pr=continue][aria-busy]{
  position:relative;overflow:hidden;opacity:1;
}
.sprint-run [data-pr=continue][aria-busy]::after{
  content:"";position:absolute;inset:auto 0 0;height:5px;background:#67ffeb;
  transform-origin:left;transform:scaleX(var(--progress,0));
}
#sim .sprint-run [data-pr=continue]{
  color:#fff;border:2px solid #fff;min-height:44px;max-width:100%;background:#39116b;
  line-height:1.2;padding:6px 12px;border-radius:20px;font-size:15px;overflow-wrap:anywhere;gap:8px
}
#sim .sprint-run [data-pr=continue]::before{
  content:"";flex:none;border:7px solid transparent;border-left:11px solid #ffdc2f;border-right:0
}
.sprint-run .pr-start{
  color:var(--plum);font-size:clamp(16px,4.7vw,21px);background:#ffd13d;
  border:2px solid var(--plum);border-radius:20px;box-shadow:0 3px 0 var(--plum);
  display:flex;align-items:center;justify-content:center;gap:10px;min-width:0;
  padding:3px 12px 3px 3px;line-height:1.16
}
.sprint-run :is(.pr-tip[data-teaching],.pr-start) bdi{flex:1;overflow-wrap:anywhere}
.sprint-run :is(.pr-tip,.pr-start,.pr-drill) svg.pr-guide{
  display:block;flex:none;width:auto;height:clamp(52px,8vh,68px);
  border-radius:15px;background:#401477;box-shadow:inset 0 2px 0 #270f4e
}
@media(prefers-reduced-motion:no-preference){
  html:not(.mc-still) .sprint-run .pr-hand{animation:prFollow 1.4s ease-in-out 3}
  html.mc-battery:not(.mc-still) .sprint-run .pr-hand{animation-iteration-count:1}
}
@keyframes prFollow{
  0%,13%,100%{transform:translate(0,0);opacity:1}
  52%,65%{transform:translate(var(--dx),var(--dy));opacity:1}
  77%{transform:translate(var(--dx),var(--dy));opacity:0}
  81%{transform:translate(0,0);opacity:0}
}
.sprint-run .pr-tip{
  position:absolute;left:50%;bottom:7%;transform:translateX(-50%);background:var(--paper);color:var(--plum);
  border:2px solid var(--plum);border-radius:20px;box-shadow:0 4px 0 var(--plum);
  padding:11px 16px;display:flex;align-items:center;gap:9px;font-size:clamp(15px,4.25vw,20px);line-height:1.32;white-space:pre-line;overflow-wrap:anywhere;width:max-content;
  max-width:97%;justify-content:center;
}
.sprint-run :is(.pr-start,.pr-tip) svg{width:29px;height:29px}
.sprint-run .pr-cover{background:#260c4f80;display:flex;align-items:center;justify-content:center;overflow:auto;touch-action:pan-y}
.sprint-run .pr-sheet{
  margin:auto;background:var(--paper);color:var(--plum);width:min(90%,340px);border:3px solid var(--plum);
  border-radius:28px;padding:22px;box-shadow:0 6px 0 var(--plum);display:grid;gap:14px;
}
.sprint-run .pr-share:empty{display:none}
#sim .sprint-run .pr-cover button{touch-action:pan-y}
.sprint-run .pr-restart{display:flex;flex-wrap:wrap;gap:9px}
#sim .sprint-run .pr-restart button{flex:1 1 43%;height:auto;min-width:0;min-height:50px;padding:7px;overflow-wrap:anywhere}
#sim .sprint-run .pr-restart .pr-go{font-size:clamp(18px,5vw,22px)}
#sim .sprint-run .pr-restart [data-pr=rematch]{
  flex-direction:column;gap:3px;letter-spacing:0;font-size:16px;line-height:1.13
}
#sim .sprint-run [data-pr=rematch] strong{
  display:flex;align-items:center;gap:4px;padding:2px 8px;border-radius:12px;
  background:#39136d;color:#fff;font-size:14px;font-variant-numeric:tabular-nums
}
#sim .sprint-run [data-pr=rematch] svg{width:17px;height:17px}
#sim .sprint-run .pr-restart [data-pr=again]:not(.pr-go){background:#e8ddff}
#sim .sprint-run .pr-restart .pr-trip{
  flex:1 0 100%;display:grid;grid-template-columns:58px minmax(0,1fr) 20px;
  padding:7px;gap:8px;text-align:start;background:linear-gradient(110deg,#a4f5ea,#e2fff3);
  color:#301252;box-shadow:inset 0 2px 0 #fff8,0 3px 0 var(--plum);
}
#sim .sprint-run .pr-trip:is([data-goal=gold],[data-goal=pair]){background:linear-gradient(110deg,#ffd376,#fff4c4)}
#sim .sprint-run .pr-trip[data-goal=crown]{background:linear-gradient(110deg,#d9bcff,#fff0fe)}
.sprint-run .pr-scene{
  display:block;background:#fff8e4;border-radius:8px;padding:3px;box-shadow:0 2px 0 #31146175;
  aspect-ratio:1;transform:rotate(-4deg);pointer-events:none
}
.sprint-run .pr-scene canvas{position:static;object-fit:cover;border-radius:5px;will-change:auto}
.sprint-run .pr-ticket{display:grid;gap:3px;line-height:1.16;font-size:14px;font-weight:800}
.sprint-run .pr-ticket>span:first-child{display:flex;flex-wrap:wrap;align-items:center;font-size:13px;gap:4px;color:#43306c}
.sprint-run .pr-ticket bdi{white-space:nowrap;font-weight:1000}
.sprint-run .pr-ticket strong{font-size:17px;font-weight:1000}
#sim .sprint-run .pr-ticket svg{display:block;width:17px;height:17px}
#sim .sprint-run .pr-trip>svg{width:20px;height:20px}
.sprint-run .pr-trip:dir(rtl)>svg{transform:scaleX(-1)}
.sprint-run .pr-complete{flex-basis:100%;display:flex;align-items:center;justify-content:center;gap:8px;border-radius:15px;background:#ffdd70;padding:10px}
@media(max-width:350px){
  #sim .sprint-run .pr-restart .pr-trip{grid-template-columns:46px minmax(0,1fr) 18px;gap:5px}
  .sprint-run .pr-ticket strong{font-size:16px}
}
#sim .sprint-run [data-pr=drill]{font-size:16px;background:#5724ad;color:white;box-shadow:inset 0 2px 0 #9c64ff,0 3px 0 var(--plum)}
.sprint-run .pr-cover{overscroll-behavior:contain}
.sprint-run .pr-tip[data-teaching]{
  width:min(90%,340px);font-size:clamp(16px,4.5vw,19px);padding:3px 12px 3px 3px;
  line-height:1.16;bottom:max(4%,var(--bottom))
}
@media(max-height:500px){
  .sprint-run :is(.pr-tip,.pr-start,.pr-drill) svg.pr-guide{height:48px}
  .sprint-run .pr-tip[data-teaching]{bottom:2%;font-size:15px}
}
.sprint-run .pr-head{font-size:18px;color:#7526bc}
.sprint-run .pr-score{font-size:42px;letter-spacing:-1.6px}
.sprint-run .pr-info{font-size:16px;font-weight:800;line-height:1.35}
.sprint-run .pr-row{display:flex;gap:10px}
#sim .sprint-run .pr-row button{flex:1;font-size:15px}
@media (max-height:680px){
  .sprint-run .pr-title{top:60px;font-size:clamp(29px,6.3vh,39px)}
  .sprint-run .pr-top,.sprint-run .pr-bar{top:max(6px,env(safe-area-inset-top))}
  .sprint-run .pr-choice{bottom:max(9px,env(safe-area-inset-bottom))}
  .sprint-run .pr-tip{bottom:5%}
  .sprint-run .pr-pill{font-size:14px}
}
@media (orientation:landscape) and (max-height:590px){
  .sprint-run .pr-title{left:5%;right:auto;font-size:7.6vh;top:24%}
  .sprint-run .pr-choice{
    width:min(94%,550px);grid-template-columns:minmax(0,9fr) minmax(0,11fr);
    bottom:max(7px,env(safe-area-inset-bottom))
  }
  .sprint-run .pr-cities{overflow-wrap:anywhere;font-size:16px}
  .sprint-run .pr-start{font-size:16px}
  .sprint-run .pr-sheet{gap:7px;padding:12px}
  .sprint-run .pr-score{font-size:30px}
  .sprint-run .pr-tip{bottom:3%;font-size:16px;padding:5px 10px}
  .sprint-run .pr-bar{justify-content:space-between}
  .sprint-run .pr-stars{margin-inline-end:auto}
}
@media(max-width:366px){
  .sprint-run .pr-bar .pr-pill{padding-inline:7px;font-size:14px}
  .sprint-run .pr-name,.sprint-run .pr-speed{font-size:13px}
  .sprint-run .pr-tip{font-size:14px;padding-inline:9px}
  .sprint-run .pr-country{font-size:12px}
}
.sprint-run .pr-tools{
  position:absolute;top:calc(max(65px,9%) + clamp(53px,min(17vw,9.3vh),88px));left:50%;transform:translateX(-50%);
  width:min(94%,360px);display:flex;flex-direction:column;align-items:center;gap:10px
}
.sprint-run .pr-collection{display:flex;align-items:center;gap:8px;max-width:100%}
#sim .sprint-run .pr-collection [data-pr=style]{padding:0 10px;border-radius:20px;background:#ffe374;position:relative}
#sim .sprint-run [data-pr=style]:is([data-retry],[aria-busy]) svg{display:none}
#sim .sprint-run [data-pr=style][data-retry]::before{content:"↻";font-size:23px}
#sim .sprint-run [data-pr=style][aria-busy]::before{content:"…"}
#sim .sprint-run [data-pr=style][data-new]::after{content:"";position:absolute;top:-3px;right:-3px;border-radius:50%;background:#ff325e;width:13px;height:13px;border:2px solid #fff}
#sim .sprint-run .pr-sheet [data-pr=style]{background:#ffe375;gap:6px;margin-top:8px;width:100%}
#sim .sprint-run [data-pr=book]{
  gap:7px;white-space:nowrap;border-radius:22px;padding:3px 8px 3px 12px;font-size:15px;
}
.sprint-run [data-pr=book] b{font-size:13px;border-radius:15px;background:#532291;padding:6px 9px;color:#ffeb83}
.sprint-run .pr-seal,.sprint-run .pr-power{
  position:absolute;top:calc(max(12px,env(safe-area-inset-top)) + 57px);pointer-events:none;
  display:flex;align-items:center;gap:6px;font-size:13px;font-weight:900;line-height:1.16;
  border:2px solid #351361;box-shadow:0 2px 0 #351361;border-radius:15px;
}
.sprint-run .pr-power{
  right:3.2%;padding:5px 9px 7px;overflow:hidden;max-width:39%;
  color:#fff;background:#29174c;overflow-wrap:anywhere;border-color:#86fff3;
}
.sprint-run .pr-power svg{flex:none;width:22px;height:22px}
.sprint-run .pr-power i{position:absolute;height:4px;inset:auto 0 0;background:#60ffe3;transform-origin:left}
.sprint-run .pr-seal{left:3.2%;max-width:52%;padding:4px 9px 4px 4px;background:var(--paper);color:#44196c;text-align:start}
.sprint-run .pr-seal canvas{position:static;width:46px;height:40px;flex-shrink:0;border:2px dashed #5e338e;border-radius:9px;will-change:auto}
.sprint-run .pr-seal strong,.sprint-run .pr-seal span{display:block;overflow-wrap:anywhere}
.sprint-run .pr-seal strong{color:#008175;font-size:12px}
.sprint-run .pr-seal[data-grade="2"]{background:#ffdf60}
.sprint-run .pr-seal[data-grade="2"] strong{color:#753106}
@keyframes prStamp{0%{transform:scale(1.13) rotate(-5deg);opacity:.2}65%{transform:scale(.94) rotate(2deg)}}
@media(prefers-reduced-motion:no-preference){
 .cup-page:not(.mc-still,.mc-battery,.mc-easy) .pr-seal{animation:prStamp .25s ease-out}
}
.sprint-run .pr-album{
  width:min(94vw,420px);max-width:96vw;max-height:94vh;max-height:94dvh;margin:auto;
  padding:0 14px 14px;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;
  text-align:center;border:3px solid #391466;box-shadow:0 5px 0 #28104b;border-radius:24px;
  color:var(--plum);background:repeating-linear-gradient(90deg,#fffaed 0 17px,#fff6e3 17px 18px);font-size:15px;
}
.pr-album::backdrop{background:#1b0933b8}
.pr-album header,.pr-album footer,.pr-album .pr-count{display:flex;align-items:center;justify-content:space-between;gap:9px}
.pr-album header{color:#fff7d4;text-align:start;margin:0 -14px;padding:10px 12px;background:#501994}
.pr-album header>svg{width:32px;height:32px}
.pr-album h2{flex:1;margin:0;color:inherit;font-size:23px;font-weight:1000;line-height:1.1}
#sim .pr-album [data-book]{padding:0;font-size:28px;line-height:1;background:#ffe077;touch-action:manipulation}
.pr-album .pr-count{margin-top:11px;border-bottom:1px dashed #8963a3;padding:0 3px 8px}
.pr-album .pr-count b{font-size:17px}
.pr-album .pr-count>span{display:inline-flex;align-items:center;gap:4px;background:#ffdd6a;border-radius:24px;padding:4px 7px;font-size:14px;color:#673202}
.pr-album .pr-count i{font-style:normal}
.pr-album p{margin:10px 0 11px;font-size:14px;font-weight:800;line-height:1.25;color:#462168}
.pr-album small{display:block;font-size:13px;padding:9px 0 0}
.pr-album footer{margin-top:13px;direction:ltr}
.pr-album .pr-pages{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.94fr) minmax(0,1fr);gap:8px;align-items:stretch}
.pr-album details summary{display:list-item;cursor:pointer;padding:10px 0;font-weight:900;color:#582098}
.pr-album details{margin-bottom:-9px}
#sim .pr-album .pr-pair{
  display:flex;flex-direction:column;justify-content:center;align-items:center;gap:6px;min-width:0;
  border:0;padding:2px;color:#42206b;font-size:13px;font-weight:950;line-height:1.13;
  overflow-wrap:anywhere;align-self:center;
}
.pr-pair b{max-width:100%}
.pr-pair span{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px;
  min-height:30px;background:#efe2ff;border-radius:12px;padding:2px 6px}
.pr-pair svg{width:24px;height:20px;flex-shrink:0}
#sim .pr-album button.pr-pair{background:#56209e;color:white;box-shadow:0 3px #311355;
  min-height:64px;touch-action:manipulation;gap:4px;padding:6px 3px;border-radius:13px}
.pr-album button.pr-pair span{background:#ffdf72;color:#311355;padding:2px 4px}
#sim .sprint-run .pr-restart [data-pr=reward]{flex:1 0 100%;display:flex;align-items:center;
  justify-content:center;flex-wrap:wrap;gap:5px 8px;background:linear-gradient(115deg,#471090,#7a2eb7);color:white}
.pr-restart [data-pr=reward] svg{width:31px;height:26px}
.pr-restart [data-pr=reward] bdi{color:#ffdc5f}
.sprint-run .pr-viewer{
  width:min(94vw,420px);max-width:96vw;max-height:96vh;max-height:96dvh;margin:auto;
  padding:0 12px 12px;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;
  border-radius:23px;border:2px solid #fff3af;background:#361066;color:#fff4c4;text-align:center;
}
.pr-viewer::backdrop{background:#180931cc}
.pr-viewer header{display:flex;background:transparent;box-shadow:none;border:0;border-radius:0;gap:8px;align-items:center;justify-content:space-between;padding:8px 0;font-size:19px}
#sim .pr-viewer header button{font-size:28px;line-height:1;padding:0;min-width:44px}
.pr-viewer [role=status]{display:grid;place-items:center;min-height:84px;font-size:20px}
.sprint-run .pr-viewer img{width:100%;height:auto;max-height:calc(94vh - 146px);max-height:calc(94dvh - 146px);
  object-fit:contain;display:block;border-radius:12px;pointer-events:auto;-webkit-touch-callout:default}
.pr-viewer>button{margin:0 auto}
.pr-viewer [download]{display:flex;min-height:48px;align-items:center;justify-content:center;
  margin-top:10px;background:#ffdc59;border-radius:15px;box-shadow:0 3px #f59827;
  color:#381259;text-decoration:none;font-size:18px;font-weight:1000}
#sim .pr-album [data-city]{
  display:flex;flex-direction:column;justify-content:flex-start;gap:4px;
  padding:4px;border-radius:14px;border:2px dashed #9f82b4;box-shadow:none;background:#f2ecf6;
  min-width:0;touch-action:manipulation;font-size:13px;line-height:1.06;
}
#sim .pr-album [data-city]:focus-visible{outline-color:#782bc3}
.pr-album [data-city] b{margin:auto;max-width:100%;overflow-wrap:anywhere;line-height:1.12}
#sim .pr-album [data-grade="1"]{background:#cefff7;border:2px solid #007b78;box-shadow:0 2px 0 #00716d}
#sim .pr-album [data-grade="2"]{background:linear-gradient(120deg,#ffe975,#fff9bd,#ffc239);border:2px solid #b65b09;box-shadow:0 2px 0 #974913}
.pr-album .pr-postcard{position:relative;display:block;width:100%;overflow:hidden;border-radius:8px;height:clamp(47px,9vh,87px)}
.pr-album .pr-postcard canvas{position:static;width:100%;height:100%;object-fit:cover;will-change:auto}
.pr-album [data-grade="0"] canvas{filter:grayscale(.85);opacity:.76}
.pr-album .pr-postcard i{position:absolute;bottom:2px;right:2px;display:grid;place-items:center;
  border:1.5px solid white;width:23px;height:23px;border-radius:50%;background:#49226c;color:#fff;font-size:16px;font-style:normal}
.pr-album [data-grade="1"] i{background:#006c61}
.pr-album [data-grade="2"] i{background:#ffcc2f;color:#49216c}
@media (max-height:660px) and (orientation:portrait){
  .sprint-run .pr-album{max-height:96vh;max-height:96dvh}
  .pr-album .pr-postcard{height:clamp(40px,7.3vh,48px)}
  .pr-album header{padding-block:4px}
  .pr-album .pr-count{padding-bottom:4px}
  #sim .pr-album button.pr-pair{padding-block:3px}
  .pr-album details summary{padding-block:8px}
  .pr-album .pr-pair span{min-height:26px}
  .pr-album footer,.pr-album .pr-count{margin-top:7px}
  .pr-album p{margin-block:6px;font-size:13px}
  .pr-album small{padding-top:5px}
  .pr-album .pr-pages{row-gap:5px}
  .pr-album .pr-postcard i{width:19px;height:19px;font-size:14px}
}
@media (max-width:350px){
  #sim .pr-album .pr-pair{font-size:12px}
  .pr-pair svg{width:19px}
}
@media (orientation:landscape) and (max-height:590px){
  #sim .pr-album .pr-pair{font-size:12px}
  .sprint-run .pr-viewer[open]{width:min(94vw,680px);display:grid;align-items:center;
    grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;padding:8px}
  .pr-viewer [role=status]{grid-column:1;grid-row:1/3}
  .sprint-run .pr-viewer img{max-height:calc(94vh - 22px)}
  .pr-viewer header{grid-column:2;grid-row:1}
}
@media(max-height:680px){
 .sprint-run .pr-tools{top:calc(65px + 8.3vh)}
 .sprint-run .pr-seal,.sprint-run .pr-power{top:calc(max(6px,env(safe-area-inset-top)) + 54px)}
}
@media(max-width:350px){
 .sprint-run .pr-album{padding-inline:9px}
 .pr-album header{margin-inline:-9px}
 .pr-album .pr-pages{gap:5px}
 #sim .pr-album [data-city]{font-size:12px;padding:3px}
 .sprint-run .pr-seal,.sprint-run .pr-power{font-size:12px}
 .sprint-run .pr-seal canvas{width:36px;height:34px}
}
@media(orientation:landscape) and (max-height:590px){
 .sprint-run .pr-tools{top:36%;left:3%;width:94%;transform:none;flex-direction:row;justify-content:space-between}
 #sim .sprint-run [data-pr=continue]{max-width:44%;padding:5px 8px}
 #sim .sprint-run [data-pr=book] span{display:none}
 #sim .sprint-run [data-pr=book]{gap:3px;padding:2px 6px}
 .sprint-run .pr-album{width:min(95vw,680px);display:none;max-height:96dvh}
 .sprint-run .pr-album[open]{display:grid;grid-template-columns:36% 1fr;column-gap:12px;align-items:center}
 .pr-album header{grid-column:1;padding:2px 6px;margin-inline:0;gap:4px;box-shadow:none;border-radius:15px}
 .pr-album header>svg{display:none}
 .pr-album h2{font-size:17px}
 .pr-album details summary{padding:7px 0}
 .sprint-run .pr-album{padding-block:5px}
 .pr-album .pr-count>span{padding:3px 6px;font-size:12px}
 .pr-album .pr-count b{font-size:14px}
 .pr-album .pr-pages{grid-column:2;grid-row:1/7;align-self:center;gap:6px}
 .pr-album .pr-count,.pr-album p,.pr-album small,.pr-album details,.pr-album footer{grid-column:1;margin:2px 0;padding:0;font-size:12px}
 .pr-album .pr-postcard{height:clamp(34px,13vh,64px)}
 #sim .pr-album [data-city]{font-size:12px}
}
.sprint-run .pr-song,.sprint-run .pr-ward{
  pointer-events:none;position:absolute;display:flex;align-items:center;
  border:2px solid #fff4ad;background:#341662;color:#fff9e5;
  box-shadow:0 3px 0 #280f46;line-height:1.13;
}
.sprint-run .pr-ward{
  left:3.2%;top:calc(max(12px,env(safe-area-inset-top)) + 57px);
  font-size:14px;max-width:45%;gap:5px;border-radius:20px;padding:4px 11px 4px 5px;
}
.sprint-run .pr-ward svg{width:26px;height:28px;flex-shrink:0}
.sprint-run .pr-seal:not([hidden])+.pr-ward{
  left:auto;right:3.2%;top:calc(max(12px,env(safe-area-inset-top)) + 103px);
}
.sprint-run .pr-song{
  bottom:max(var(--bottom),5%);left:50%;transform:translateX(-50%);width:max-content;
  max-width:94%;gap:10px;padding:8px 11px 8px 14px;border-radius:19px;
  font-size:clamp(14px,4vw,18px);
}
.sprint-run .pr-song b{font-weight:900;max-width:15em}
.sprint-run .pr-song.pr-chord{direction:ltr;gap:6px;padding:5px 8px 5px 5px}
.sprint-run .pr-song.pr-chord b{display:flex;align-items:center;gap:3px}
.sprint-run .pr-song [data-note]{
  display:flex;align-items:center;justify-content:center;gap:3px;white-space:nowrap;
  min-height:32px;padding:2px 6px;border-radius:13px;font-weight:1000;
  background:#772cba;color:white
}
.sprint-run .pr-song [data-note=gold]{background:#ffd842;color:#25123a}
.sprint-run .pr-song [data-note] svg{width:18px;height:18px;stroke-width:4}
.sprint-run .pr-song [data-selected]{outline:2px solid white;outline-offset:1px}
.sprint-run .pr-song.pr-bis{color:#fffadd;background:#083f52;border-color:#76fff2}
.sprint-run .pr-song.pr-bis b{white-space:pre-line;line-height:1.26}
.sprint-run .pr-song.pr-bis i:last-child{outline:2px solid #6afff2;outline-offset:1px}
.sprint-run .pr-stars[data-bis]{background:#063b53;outline:2px solid #68ffef;outline-offset:-2px}
.sprint-run .pr-stars[data-bis] .pr-value{color:#fff492;font-size:13px;font-weight:1000}
.sprint-run .pr-stars[data-bis] .pr-chain{background:#ffdf49}
.sprint-run .pr-stars[data-bis-miss]{background:#73204a;outline-color:#ffb99e}
.sprint-run .pr-bis-result,.sprint-run .pr-chord-result{display:inline-block;margin-top:5px;border-radius:14px;padding:4px 10px;background:#064455;color:#ffef86;font-size:14px}
.sprint-run .pr-chord-result{background:#ffdf60;color:#351456}
.sprint-run .pr-song.pr-dodge{background:#971c45;border-color:#ffe281}
.sprint-run .pr-dodge .next{outline:2px solid #fff;outline-offset:1px}
.sprint-run .pr-song div{display:flex;gap:4px}
.sprint-run .pr-song i{
  display:grid;place-items:center;width:29px;height:29px;font-size:19px;
  border-radius:50%;font-style:normal;color:#ffeb74;background:#5c259b;border:2px solid currentColor
}
.sprint-run .pr-song .next{color:#351456;background:#fff9e5;border-color:#ffc82f}
.sprint-run .pr-song .next svg{width:93%;height:93%;stroke-width:3.6}
.sprint-run .pr-song .caught{background:#ffde51;border-color:#fff8ce;color:#321059}
.sprint-run .pr-song .pr-double{width:auto;min-width:36px;border-radius:12px;padding:0 3px;font-size:14px}
@media(max-width:390px){
  .sprint-run .pr-song.pr-chord{font-size:13px}
  .sprint-run .pr-song.pr-chord i{width:23px;height:23px;font-size:16px}
  .sprint-run .pr-song.pr-chord div{gap:2px}
  .sprint-run .pr-song [data-note]{padding-inline:4px}
}
.sprint-run .pr-song .miss{background:#322643;color:#fee3dd;border-color:#ccaecc}
@media(max-height:680px){
  .sprint-run .pr-ward{top:calc(max(6px,env(safe-area-inset-top)) + 54px)}
}
@media(max-height:420px){
  .sprint-run .pr-song{font-size:14px;bottom:3%;padding:4px 9px}
  .sprint-run .pr-song b{max-width:none}
  .sprint-run .pr-song i{width:24px;height:24px;font-size:16px}
}
.sprint-run .pr-tip:is([data-cue=wingLeft],[data-cue=wingRight],[data-cue=safeLeft],[data-cue=safeRight],[data-cue=sideLeft],[data-cue=sideRight],[data-cue=exitLeft],[data-cue=exitRight]){
  direction:ltr;gap:0;pointer-events:none;padding:0;overflow:hidden;font-size:clamp(14px,4vw,17px)
}
.sprint-run .pr-tip[data-cue^=ribbon]{
  direction:ltr;gap:0;pointer-events:none;padding:0;overflow:hidden;font-size:clamp(14px,4vw,17px);
  background:#ffdf60;color:#321049;border-color:#47104f
}
.sprint-run .pr-tip[data-cue^=ribbon] b:first-child:not(.pr-prize) svg:last-child path{fill:#fff6a0;stroke:#441059;stroke-width:2}
.sprint-run .pr-tip[data-cue^=ribbon]:not([data-cue=ribbon]){outline:2px solid white}
.sprint-run .pr-tip[data-cue=market],.sprint-run .pr-tip[data-cue^=ramp]{
  direction:ltr;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;pointer-events:none;
  padding:0;width:min(94%,365px);overflow:hidden;font-size:clamp(14px,4vw,16px)
}
.sprint-run .pr-tip[data-cue=market] b{justify-content:center;padding:6px 1px;gap:3px}
.sprint-run .pr-tip[data-cue=market] b+b{border-left:2px solid #39155030}
.sprint-run .pr-tip[data-cue=market] .pr-open{background:#e2fff4;color:#126657;font-size:21px}
.sprint-run .pr-tip[data-cue=market] .pr-triple{background:#ffdf60;color:#321049}
.sprint-run .pr-tip[data-cue=market] .pr-triple svg:last-child path{fill:#fff6a0;stroke:#441059;stroke-width:2}
.sprint-run .pr-tip[data-cue^=ramp] b{height:100%;justify-content:center;padding:8px 2px;gap:3px}
.sprint-run .pr-tip[data-cue^=ramp] .pr-closed{background:repeating-linear-gradient(130deg,#782440 0 9px,#9c2a43 9px 18px)}
.sprint-run .pr-tip[data-lane] b:not(.pr-closed){padding:4px 2px}
.sprint-run .pr-tip[data-lane] b:not(.pr-closed) svg{width:clamp(29px,9vw,38px);height:34px}
.sprint-run .pr-tip[data-lane] bdi{overflow-wrap:normal}
.sprint-run .pr-tip[data-lane="1"] b:first-child,
.sprint-run .pr-tip[data-lane="2"] b:nth-child(2),
.sprint-run .pr-tip[data-lane="3"] b:last-child{box-shadow:inset 0 -4px #ffbb0a}
.sprint-run .pr-tip[data-cue^=ring]{
  direction:ltr;gap:5px;background:#491974;color:white;border-color:#ffdd52;
  font-size:clamp(14px,4vw,17px);padding:7px 12px
}
.sprint-run .pr-tip[data-cue^=ring] svg,.sprint-run .pr-tip[data-cue^=roof] svg{flex-shrink:0}
.sprint-run .pr-tip[data-cue^=roof]{
  direction:ltr;background:#084c67;color:white;border-color:#85fbff;gap:8px;padding:7px 13px
}
.sprint-run .pr-tip[data-cue^=rail]{
  direction:ltr;font-size:clamp(14px,4vw,17px);gap:7px;line-height:1.12;padding:7px 12px;
  color:#fff;background:#084c67;border-color:#ffe98e
}
.sprint-run .pr-tip[data-cue^=rail] strong{
  display:flex;gap:3px;align-items:center;font-size:18px;color:#ffef83
}
.sprint-run .pr-tip[data-cue^=rail] svg{flex-shrink:0;color:#ffef57}
.sprint-run .pr-tip:is([data-cue=railLeft],[data-cue=railRight],[data-cue^=railFlash]){background:#8c1f3b}
.sprint-run .pr-tip:is([data-cue=railPreview],[data-cue^=railChoice]){padding:5px 9px;gap:6px}
.sprint-run .pr-tip:is([data-cue=railPreview],[data-cue^=railChoice]) strong{font-size:16px;gap:1px;color:white}
.sprint-run .pr-tip:is([data-cue=railPreview],[data-cue^=railChoice]) svg{width:21px;height:24px}
.sprint-run .pr-tip:is([data-cue=railPreview],[data-cue^=railChoice]) strong+strong{
 background:#43107a;box-shadow:inset 0 0 0 1.5px #83fff2;border-radius:12px;padding:2px 6px 2px 3px
}
.sprint-run .pr-tip[data-cue=railWon]{background:#43107a;border-color:#83fff2}
.sprint-run .pr-tip b{display:flex;align-items:center;gap:5px;padding:8px 11px;font-weight:900}
.sprint-run .pr-tip:is([data-cue=wingUp],[data-cue=wingDown],[data-cue^=launch]){
  direction:ltr;padding:3px 4px 3px 10px;line-height:1.1;font-size:clamp(14px,4vw,17px)
}
.sprint-run .pr-tip:is([data-cue=launchLeft],[data-cue=launchRight]){
  background:#481674;border-color:#ffe376;color:white;padding:7px 15px 7px 10px
}
.sprint-run .pr-tip:is([data-cue=launchLeft],[data-cue=launchRight]) svg{color:#ffdc44}
.sprint-run .pr-tip b.pr-wings{background:#571589;color:#fff4af;gap:3px}
.sprint-run .pr-tip>bdi+.pr-wings{border-radius:15px}
.sprint-run .pr-tip b.pr-prize{background:#084c67;color:white}
.sprint-run .pr-tip b svg{width:24px;height:24px;flex-shrink:0}
.sprint-run .pr-tip bdi{line-height:1.1}
.sprint-run .pr-crown{width:25px;height:22px;vertical-align:middle;flex-shrink:0}
.sprint-run .pr-album .pr-wins,.sprint-run .pr-seal[data-grade=crown]{background:#351667;color:white;border-color:#ffc82b}
.sprint-run .pr-wins{display:flex;align-items:center}
.sprint-run .pr-seal[data-grade=crown] strong{color:#ffe772}
.sprint-run .pr-seal[data-grade=crown] .pr-crown{margin-inline-end:3px}
.sprint-run .pr-seal[data-grade=crown] canvas{border-color:#ffe672}
.pr-album strong{display:block;color:#542099;margin-top:3px}
.pr-album .pr-postcard .pr-crown{position:absolute;top:3px;left:2px;filter:drop-shadow(0 1px 0 #fff)}
.pr-album [data-crowned] .pr-postcard{outline:2px solid #511991}
.pr-album .pr-count{gap:4px;flex-wrap:wrap;justify-content:space-evenly}
.sprint-run .pr-earned{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;margin:4px 0;border-radius:20px;background:#ffe06a;font-size:14px}
.sprint-run .pr-mission{background:#ede5fe;border-radius:14px;padding:6px;line-height:1.2}
.sprint-run .pr-mission>div{display:flex;align-items:center;justify-content:center;gap:4px}
.sprint-run .pr-mission b{margin-inline-start:auto;white-space:nowrap;background:#451489;color:white;padding:3px 7px;border-radius:12px}
.sprint-run .pr-mission div+div{display:grid;grid-template-columns:1fr 1fr;text-align:start;font-size:14px;margin-top:4px;line-height:1.2;padding-inline:5px;column-gap:6px}
.sprint-run .pr-mission i{display:inline-block;font-size:15px;line-height:1;font-style:normal;margin-inline-end:2px}
.sprint-run .pr-mission .ok{color:#006153}
.sprint-run .pr-mission .lost{color:#a41632}
@media(max-width:355px),(max-height:420px){
  .pr-album .pr-count>span{padding:4px;font-size:12px}
  .pr-album .pr-count b{font-size:15px}
  .sprint-run .pr-tip b{padding:7px 8px}
  .sprint-run .pr-mission div+div{font-size:12px;column-gap:4px}
}

.sprint-run .pr-race,.sprint-run .pr-duel,.sprint-run .pr-best[data-match]{
  display:flex;align-items:center;justify-content:center;gap:6px;line-height:1.16;
  font-variant-numeric:tabular-nums;
}
.sprint-run .pr-best[data-match]{background:#102f60;border:2px solid #64f6ee;min-width:0;flex-wrap:wrap;gap:4px;padding:4px 8px}
.sprint-run .pr-flag{width:20px;height:20px;flex-shrink:0;display:block}
.sprint-run .pr-race{
  grid-column:1/-1;color:#18214b;background:#adf7ff;border-radius:12px;padding:1px 5px;
  min-height:21px;font-size:14px;letter-spacing:0;
}
.sprint-run .pr-race svg{width:17px;height:17px}
@media(max-width:366px){
  .sprint-run .pr-bar .pr-stars{flex-basis:118px}
  .sprint-run .pr-meter .pr-race{font-size:13px;gap:3px;padding-inline:3px}
}
.sprint-run .pr-stars[data-bis] .pr-value:lang(ja){font-size:11px;letter-spacing:-.25px}
.sprint-run .pr-race[data-near]{background:#ffe067}
.sprint-run .pr-race[data-won]{background:#60ffbc}
.sprint-run .pr-game[data-race] .pr-bar{align-items:flex-start}
.sprint-run .pr-game[data-race] :is(.pr-ward,.pr-seal){margin-top:22px}
.sprint-run .pr-duel{
  border-radius:14px;background:#401878;color:#fff4b7;padding:7px 9px;margin:6px auto;
  font-size:15px;overflow-wrap:anywhere;flex-wrap:wrap;
}
.sprint-run .pr-duel bdi{font-variant-numeric:tabular-nums;white-space:nowrap}
.sprint-run .pr-duel[data-won]{background:#075544;color:#fff}
.sprint-run .pr-duel[data-near]{background:#ffdf70;color:#301448}
.sprint-run .pr-duel strong{margin-inline-end:auto;text-align:start}
@media(max-height:680px){
  .sprint-run .pr-sheet{gap:9px;padding:13px}
  .sprint-run .pr-score{font-size:32px}
  .sprint-run .pr-duel{font-size:14px;padding-block:5px}
}
@media(max-height:680px) and (max-width:366px){
  .sprint-run .pr-sheet{width:calc(100% - 12px);padding:10px;gap:7px}
  #sim .sprint-run .pr-share .mc-links{margin-block:3px}
  .sprint-run :is(.pr-head,.pr-score){display:inline-block;vertical-align:middle;margin-inline:4px}
}
`;
