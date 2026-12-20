export const styles=`
.cup-page.playing #sim .mail-window.running{padding:0;background:#311260}
#sim .post-run{
  position:relative;isolation:isolate;width:100%;height:100%;max-width:max(700px,138vh);margin:auto;
  color:#fff9df;text-align:center;overflow:hidden;font-size:16px;line-height:1.16;
  user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:none;
  -webkit-tap-highlight-color:transparent;font-weight:900;letter-spacing:0;
  --bottom:max(14px,env(safe-area-inset-bottom));--plum:#38146e;--paper:#fff9e9;
}
.post-run canvas{will-change:transform}
.post-run canvas,.post-run .pr-cover,.post-run .pr-home{position:absolute;inset:0;width:100%;height:100%;display:block}
#sim .post-run [hidden]{display:none!important}
#sim .post-run button{
  display:inline-flex;align-items:center;justify-content:center;border-radius:17px;font-size:16px;
  min-height:44px;min-width:44px;padding:0 12px;border:2px solid var(--plum);
  font-weight:1000;line-height:1.1;color:var(--plum);background:var(--paper);
  box-shadow:0 3px 0 var(--plum);margin:0;width:auto;touch-action:none
}
#sim .post-run button:focus-visible{outline:3px solid #fff;outline-offset:3px}
#sim .post-run button:active{transform:translateY(2px);box-shadow:none}
#sim .post-run button svg{width:24px;height:24px;flex-shrink:0}
#sim .post-run button.pr-go{
  height:clamp(48px,7.6vh,64px);border-radius:21px;font-size:clamp(21px,3.8vh,28px);
  background:linear-gradient(#ffeb70,#ffbf1b 80%);box-shadow:inset 0 3px 0 #fffdb590,inset 0 -4px 0 #ff981a,0 4px 0 var(--plum);
  width:100%;gap:10px;letter-spacing:-.7px
}
.post-run .pr-home{background:linear-gradient(transparent 74%,#30105273 90%,#301052df)}
.post-run .pr-top,.post-run .pr-bar{
  position:absolute;top:max(12px,env(safe-area-inset-top));left:3.2%;right:3.2%;
  display:flex;align-items:center;justify-content:space-between;gap:6px
}
#sim .post-run .pr-icon{padding:0}
.post-run .pr-title{
  position:absolute;top:max(65px,9%);left:0;right:0;transform:rotate(-4deg) skewX(-5deg);
  font-size:clamp(31px,min(12vw,6.6vh),64px);letter-spacing:-.045em;
  color:#fff9e5;text-shadow:0 .09em 0 #361361,0 .16em .18em #3d116f50;
  -webkit-text-stroke:.13em #42137c;paint-order:stroke fill;
}
.post-run .pr-title span{color:#ffdc2f}
.post-run .pr-best,.post-run .pr-pill{
  color:white;padding:7px 12px;background:#361361de;border-radius:15px;
  font-weight:900;font-size:14px;box-shadow:0 2px 0 #2f1053;
}
.post-run .pr-choice{
  position:absolute;bottom:var(--bottom);left:50%;transform:translateX(-50%);width:min(89%,350px);
  display:grid;gap:clamp(7px,1.3vh,14px);padding-bottom:2px;
}
.post-run .pr-cities{
  display:flex;align-items:center;justify-content:space-between;gap:4px;
  background:#39116bee;border-radius:18px;font-size:19px;box-shadow:0 3px 0 #2b0d53;
}
#sim .post-run .pr-cities button{color:white;background:#ffffff1a;border:0;box-shadow:none}
.post-run .pr-bar{justify-content:center}
.post-run .pr-pill{display:flex;align-items:center;gap:6px;font-size:16px;min-height:44px;padding:4px 10px}
.post-run .pr-meter{font-variant-numeric:tabular-nums;flex:1;justify-content:center;max-width:175px}
.post-run .pr-name{font-size:13px;font-weight:800;color:#ffe277}
.post-run .pr-letters{min-width:88px;justify-content:center}
.post-run .pr-letters svg{width:25px;height:25px}
.post-run .pr-letters.flying{color:var(--plum);background:#ffdb34}
.post-run .pr-start{
  height:clamp(47px,7.3vh,59px);color:var(--plum);font-size:clamp(17px,4.7vw,21px);background:#ffd13d;
  border:2px solid var(--plum);border-radius:20px;box-shadow:0 3px 0 var(--plum);
  display:flex;align-items:center;justify-content:center;gap:12px
}
.post-run :is(.pr-tip,.pr-start) span{display:inline-flex;animation:prSwipe 1.4s infinite ease-in-out;--dx:0px;--dy:-12px}
.post-run .pr-tip[data-cue=left] span{--dx:-14px;--dy:0px}
.post-run .pr-tip[data-cue=down] span{--dy:12px}
@keyframes prSwipe{
  0%,12%{transform:translate(calc(var(--dx) * -.5),calc(var(--dy) * -.5));opacity:.6}
  48%,83%{transform:translate(calc(var(--dx) * .5),calc(var(--dy) * .5));opacity:1}
  100%{opacity:.6}
}
@media(prefers-reduced-motion:reduce){.post-run :is(.pr-tip,.pr-start) span{animation:none}}
.post-run .pr-tip{
  position:absolute;left:50%;bottom:7%;transform:translateX(-50%);background:var(--paper);color:var(--plum);
  border:2px solid var(--plum);border-radius:20px;box-shadow:0 4px 0 var(--plum);
  padding:11px 16px;display:flex;align-items:center;gap:9px;font-size:clamp(16px,4.7vw,21px);white-space:nowrap;
}
.post-run :is(.pr-start,.pr-tip) svg{width:29px;height:29px}
.post-run .pr-cover{background:#260c4f80;display:flex;align-items:center;justify-content:center;overflow:auto;touch-action:pan-y}
.post-run .pr-sheet{
  margin:auto;background:var(--paper);color:var(--plum);width:min(90%,340px);border:3px solid var(--plum);
  border-radius:28px;padding:22px;box-shadow:0 6px 0 var(--plum);display:grid;gap:14px;
}
.post-run .pr-head{font-size:18px;color:#7526bc}
.post-run .pr-score{font-size:42px;letter-spacing:-1.6px}
.post-run .pr-info{font-size:16px;font-weight:800;line-height:1.35}
.post-run .pr-row{display:flex;gap:10px}
#sim .post-run .pr-row button{flex:1;font-size:15px}
@media (max-height:680px){
  .post-run .pr-title{top:60px;font-size:clamp(29px,6.3vh,39px)}
  .post-run .pr-top,.post-run .pr-bar{top:max(6px,env(safe-area-inset-top))}
  .post-run .pr-choice{bottom:max(9px,env(safe-area-inset-bottom))}
  .post-run .pr-tip{bottom:5%}
  .post-run .pr-pill{font-size:14px}
}
@media (orientation:landscape) and (max-height:590px){
  .post-run .pr-title{left:5%;right:auto;font-size:7.6vh;top:24%}
  .post-run .pr-choice{display:flex;width:min(78%,510px);bottom:max(7px,env(safe-area-inset-bottom))}
  .post-run .pr-cities{width:45%}
  .post-run .pr-start{flex:1;font-size:16px}
  .post-run .pr-sheet{gap:7px;padding:12px}
  .post-run .pr-score{font-size:30px}
  .post-run .pr-tip{bottom:3%;font-size:16px;padding:5px 10px}
  .post-run .pr-bar{justify-content:space-between}
  .post-run .pr-letters{margin-right:auto}
}
@media(max-width:350px){
  .post-run .pr-name{display:none}
  .post-run .pr-pill{padding-inline:6px}
}
`;
