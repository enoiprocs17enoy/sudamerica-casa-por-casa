// Loaded only when a player starts a trial. One in-memory total per minute,
// no absolute timestamps, saved game, account, device or network identifiers.
const maxTime=30*60*1000;
const rate=r=>Math.round(r.frames*1000/r.ms);
export class Trial{
  constructor(){
    this.game=null;
    this.ms=0;
    this.rows=[];
    this.done=false;
  }
  channel(id,{light,battery}){
    if(this.done||this.game&&this.game!==id)return;
    const mode=(light?'light':'auto')+(battery?'+battery':'');
    return (gap,level,half)=>{
      if(this.done||this.game&&this.game!==id||!(gap>0&&gap<=maxTime))return;
      // Entering a game without playing it does not select it.
      this.game=id;
      const minute=Math.floor((this.ms+.0001)/60000);
      let row=this.rows.at(-1);
      if(!row||row.minute!==minute){
        row={minute,ms:0,frames:0,gaps:0,longest:0,lower:0,half:0,mode};
        this.rows.push(row);
      }
      if(row.mode!==mode)row.mode='mixed';
      row.ms+=gap;row.frames++;
      if(gap>50.5)row.gaps++;
      if(gap>row.longest)row.longest=gap;
      if(level>0)row.lower+=gap;
      if(half)row.half+=gap;
      this.ms+=gap;
      if(this.ms>=maxTime-.0001)this.done=true;
    };
  }
  csv(){
    // Restrict the game column to letters, independent of the UI language.
    if(!/^[a-z]{3,16}$/.test(this.game||'')||!this.rows.length)return '';
    const data=['game,minute,mode,seconds,frames,fps,gaps_over_50ms,max_gap_ms,reduced_scale_s,capped_30_s'];
    for(const r of this.rows){
      data.push([this.game,r.minute+1,r.mode,(r.ms/1000).toFixed(3),r.frames,(r.frames*1000/r.ms).toFixed(2),
        r.gaps,r.longest.toFixed(1),(r.lower/1000).toFixed(3),(r.half/1000).toFixed(3)].join(','));
    }
    return data.join('\r\n')+'\r\n';
  }
  download(){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([this.csv()],{type:'text/csv;charset=utf-8'}));
    a.download='MundoCity-'+this.game+'-fps.csv';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  view(container){
    if(!this.game)return;
    const heading=document.createElement('b');
    heading.textContent=this.game==='sprint'?'Mundo Sprint':window.ArcadeCity.get(this.game).title;
    const time=document.createElement('span'),seconds=Math.floor((this.ms+.0001)/1000);
    time.dir='ltr';
    time.textContent=Math.floor(seconds/60)+'′ '+seconds%60+'″ / 30′';
    const bar=document.createElement('progress');
    bar.max=maxTime;bar.value=this.ms;bar.setAttribute('aria-label',heading.textContent);
    container.append(heading,time,bar);
    const table=document.createElement('table');
    table.innerHTML='<thead><tr><th>Min</th><th>fps</th><th>Pause oltre 50 ms</th></tr></thead>';
    const body=table.createTBody();
    for(const r of this.rows){
      const tr=body.insertRow();
      const minute=tr.insertCell();minute.textContent=r.minute+1;
      const fps=tr.insertCell();fps.textContent=rate(r);
      fps.style.setProperty('--fps',Math.min(100,rate(r)/.6)+'%');
      tr.insertCell().textContent=r.gaps;
    }
    return table;
  }
}
