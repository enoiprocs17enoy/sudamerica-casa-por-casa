// The menu needs titles and small covers only. Each simulation is imported on demand.
window.ArcadeCity=(()=>{
  const games=[
    ['passi','Passi in città','Guida il pinguino nella neve tra auto, tram e treni. Salta sui tronchi per attraversare i fiumi.',20],
    ['attico','Piano su piano','Segui l’ombra e tocca per posare il piano. Tre centri di fila allargano il terrazzo.',15],
    ['prismi','Galleria di luce','Segui il bersaglio sul vetro che gira. Anticipa il tiro e apri un varco fra le lastre.',40],
    ['ponteggi','Via i ponteggi','Smonta le impalcature dal lato libero. Sfida il robot senza far cadere i vasi.',25],
    ['tetti','Rotta sui tetti','Corri sui tetti al tramonto. Ogni tocco fa girare la sfera nel punto esatto in cui si trova.',25],
    ['borghi','Borgo in bolla','Fai rotolare le bolle e unisci due casette uguali per far crescere il borgo.',0],
    ['vortice','Vortice in piazza','Cresci, scatta e affronta cinque vortici rivali. Vince l’ultimo rimasto in piazza.',0]
  ].map(([action,title,description,goal])=>({action,title,description,goal,category:goal?'competitivi':'svago'}));
  const get=id=>games.find(g=>g.action===id);
  const coverVersion=g=>g.action==='prismi'?4:3;
  const art=g=>'<img alt="" loading="lazy" decoding="async" class="arc-cover" width="216" height="138" src="giochi/'+g.action+'.webp?v='+coverVersion(g)+'">';
  async function load(g){
    if(!games.includes(g))throw Error('Gioco sconosciuto');
    const [screen,game]=await Promise.all([import('./sala.js?v=31'),import('./'+g.action+'.js?v='+(['ponteggi','borghi'].includes(g.action)?26:g.action==='passi'?25:g.action==='vortice'?22:g.action==='prismi'?21:g.action==='tetti'?30:g.action==='attico'?31:17))]);
    return (root,options)=>screen.mount(root,g,game,options);
  }
  return {games,get,art,load};
})();
