// The menu needs titles and small covers only. Each simulation is imported on demand.
window.ArcadeCity=(()=>{
  const games=[
    ['passi','Passi in città','Guida il pinguino nella neve tra auto, tram e treni. Salta sui tronchi per attraversare i fiumi.',20],
    ['attico','Piano su piano','Costruisci la torre più alta. Tre centri di fila allargano il terrazzo.',15],
    ['prismi','Galleria di luce','Lancia le sfere, manda in frantumi il vetro e attraversa la città sospesa.',40],
    ['ponteggi','Via i ponteggi','Smonta le impalcature dal lato libero. Sfida il robot senza far cadere i vasi.',25],
    ['tetti','Rotta sui tetti','Guida la sfera sulle passerelle sospese. Tocca in curva per svoltare.',25],
    ['borghi','Borgo in bolla','Unisci due casette uguali. Quanto può crescere il tuo borgo?',0],
    ['vortice','Vortice in piazza','Guida un vortice nel plastico della città. Dalle stelline alle torri in 90 secondi.',0]
  ].map(([action,title,description,goal])=>({action,title,description,goal,category:goal?'competitivi':'svago'}));
  const get=id=>games.find(g=>g.action===id);
  const version=g=>g.action==='passi'?2:1;
  const art=g=>'<img alt="" loading="lazy" decoding="async" class="arc-cover" width="216" height="138" src="giochi/'+g.action+'.webp?v='+version(g)+'">';
  async function load(g){
    if(!games.includes(g))throw Error('Gioco sconosciuto');
    const [screen,game]=await Promise.all([import('./sala.js?v=1'),import('./'+g.action+'.js?v='+version(g))]);
    return (root,options)=>screen.mount(root,g,game,options);
  }
  return {games,get,art,load};
})();
