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
.sprint-run .pr-bar{justify-content:center}
.sprint-run .pr-pill{display:flex;align-items:center;gap:6px;font-size:16px;min-height:44px;padding:4px 10px}
.sprint-run .pr-country,.sprint-run .pr-records{font-size:13px;font-weight:800}
.sprint-run .pr-country{color:#ffe28d}
.sprint-run .pr-records{margin-top:5px;color:#6931a7}
.sprint-run .pr-bar .pr-pill{
  display:grid;grid-template-columns:1fr auto;gap:1px 5px;padding:5px 10px 7px;
  position:relative;overflow:hidden;font-variant-numeric:tabular-nums;white-space:nowrap;
}
.sprint-run .pr-meter{flex:1;max-width:175px}
.sprint-run .pr-name{grid-column:1/-1;font-size:14px;font-weight:900;color:#ffe277}
.sprint-run .pr-distance{text-align:left}
.sprint-run .pr-speed{color:#9dfbea;font-size:14px}
.sprint-run .pr-track{
  position:absolute;bottom:0;left:0;width:100%;height:4px;
  background:#16dfc6;transform-origin:left;transform:scaleX(0)
}
.sprint-run .pr-stars{min-width:97px}
.sprint-run .pr-chain{
  position:absolute;bottom:0;left:0;right:0;height:4px;
  transform-origin:left;transform:scaleX(0);background:#ffd13d
}
.sprint-run .pr-chain[data-multiplier="2"]{background:#75fbea}
.sprint-run .pr-chain[data-multiplier="3"]{background:linear-gradient(90deg,#ff87af,#ffcc34,#75fbea)}
.sprint-run .pr-stars svg{width:20px;height:20px}
.sprint-run .pr-stars .pr-value{grid-column:1/-1;font-size:12px;color:#ffe277}
.sprint-run [data-pr=continue]{color:#fff;border:2px solid #fff;min-height:44px;background:#491286;line-height:1.2;padding:6px;border-radius:20px;font-size:15px}
.sprint-run .pr-start{
  height:clamp(47px,7.3vh,59px);color:var(--plum);font-size:clamp(17px,4.7vw,21px);background:#ffd13d;
  border:2px solid var(--plum);border-radius:20px;box-shadow:0 3px 0 var(--plum);
  display:flex;align-items:center;justify-content:center;gap:12px
}
.sprint-run :is(.pr-tip,.pr-start) span{display:inline-flex;animation:prSwipe 1.4s infinite ease-in-out;--dx:0px;--dy:-12px}
.sprint-run :is(.pr-tip,.pr-home .pr-start) span{animation-iteration-count:3}
.mc-battery .sprint-run :is(.pr-tip,.pr-home .pr-start) span{animation-iteration-count:1}
.mc-still .sprint-run .pr-tip span{animation:none}
.sprint-run .pr-tip[data-cue=left] span{--dx:-14px;--dy:0px}
.sprint-run .pr-tip[data-cue=down] span{--dy:12px}
@keyframes prSwipe{
  0%,12%{transform:translate(calc(var(--dx) * -.5),calc(var(--dy) * -.5));opacity:.6}
  48%,83%{transform:translate(calc(var(--dx) * .5),calc(var(--dy) * .5));opacity:1}
  100%{opacity:.6}
}
@media(prefers-reduced-motion:reduce){.sprint-run :is(.pr-tip,.pr-start) span{animation:none}}
.sprint-run .pr-tip{
  position:absolute;left:50%;bottom:7%;transform:translateX(-50%);background:var(--paper);color:var(--plum);
  border:2px solid var(--plum);border-radius:20px;box-shadow:0 4px 0 var(--plum);
  padding:11px 16px;display:flex;align-items:center;gap:9px;font-size:clamp(15px,4.25vw,20px);line-height:1.32;white-space:pre;
  max-width:97%;justify-content:center;
}
.sprint-run :is(.pr-start,.pr-tip) svg{width:29px;height:29px}
.sprint-run .pr-cover{background:#260c4f80;display:flex;align-items:center;justify-content:center;overflow:auto;touch-action:pan-y}
.sprint-run .pr-sheet{
  margin:auto;background:var(--paper);color:var(--plum);width:min(90%,340px);border:3px solid var(--plum);
  border-radius:28px;padding:22px;box-shadow:0 6px 0 var(--plum);display:grid;gap:14px;
}
.sprint-run .pr-share:empty{display:none}
.sprint-run .pr-cover{overscroll-behavior:contain}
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
  .sprint-run .pr-choice{display:flex;width:min(78%,510px);bottom:max(7px,env(safe-area-inset-bottom))}
  .sprint-run .pr-cities{width:45%}
  .sprint-run .pr-start{flex:1;font-size:16px}
  .sprint-run .pr-sheet{gap:7px;padding:12px}
  .sprint-run .pr-score{font-size:30px}
  .sprint-run .pr-tip{bottom:3%;font-size:16px;padding:5px 10px}
  .sprint-run .pr-bar{justify-content:space-between}
  .sprint-run .pr-stars{margin-right:auto}
}
@media(max-width:350px){
  .sprint-run .pr-bar .pr-pill{padding-inline:7px;font-size:14px}
  .sprint-run .pr-name,.sprint-run .pr-speed{font-size:13px}
  .sprint-run .pr-tip{font-size:14px;padding-inline:9px}
  .sprint-run .pr-country{font-size:12px}
}
`;
