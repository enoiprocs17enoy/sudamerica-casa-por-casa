# Traffico nelle città di MundoCity

La vista 3D pubblica usa la stessa rete per tutti i quartieri standard. Il quartiere storico di Roma mantiene il suo tracciato speciale e resta escluso dalla simulazione.

## Come personalizzare un profilo

In `releases/9.36.1/city-vehicles.js` la tabella `profiles` usa le stesse chiavi delle case in `world-architecture.js`. Per modificare la flotta italiana basta cambiare la voce `italy`. Le città ereditano il profilo attraverso `WorldArchitecture.forCity(city)`.

```js
italy: fleet('hatch', city, 'taxi', [0xfffcf4], 18),
```

I primi due argomenti scelgono carrozzeria e colori delle utilitarie. Gli altri indicano il secondo tipo di veicolo, la sua tavolozza e il suo peso percentuale. La proporzione si riferisce ai veicoli generati e può variare in una singola inquadratura. Un profilo mancante eredita la flotta standard.

Per creare una sagoma nuova si aggiunge una voce in `bodies`. Le misure sono in metri. L'asse Y indica l'altezza, il muso punta verso +Z e il centro è sul piano stradale. I campi `back` e `front` delimitano la cabina, `slope` regola l'inclinazione del parabrezza.

Per una carrozzeria interamente personalizzata si può fornire una funzione `build(T)` nella specifica di un veicolo della flotta. Deve restituire una nuova `BufferGeometry` con posizione, normale, colore RGB e due attributi scalari per vertice. `tint` vale 1 sulla vernice e 0 sulle parti a colore fisso. Per `signal` si usano 1 sui fari, −1 sugli stop, 2 sulla freccia sinistra e −2 sulla destra. Carrozzeria e vetri hanno valore 0. Ogni veicolo ha un solo valore dinamico che controlla frenata, lampeggio e luci spente in sosta. Anche con `build(T)` occorre indicare una voce `body` con le dimensioni per le due viste semplificate. Controllare le dimensioni con i test prima di integrare veicoli più grandi.

## Veicoli e fermate

La flotta locale fornisce i taxi e i furgoni quando già previsti. Le categorie mancanti usano modelli comuni. Il minibus lungo 4,60 m percorre un circuito chiuso di dieci, otto, sei o quattro segmenti, secondo le strade disponibili. Se il circuito è incompleto, viene scelto un altro veicolo. Le fermate si trovano sui lati orizzontali. Vicino alla fermata si vedono due passeggeri in attesa che salgono uno alla volta. I taxi caricano o lasciano una persona. I corrieri portano il pacco dal furgone al marciapiede davanti al negozio e tornano al veicolo. Sono animazioni locali, indipendenti dai residenti e dagli acquisti reali.

Il simulatore usa le ore della città. Dalle 8 alle 20 privilegia le strade commerciali. Nei giorni feriali dalle 5 alle 9 circolano più furgoni per le consegne. Gli orari sono convenzioni della simulazione. La presenza delle auto negli stalli residenziali varia gradualmente al mattino e alla sera. Il cambio di occupazione si applica fuori inquadratura per evitare sparizioni sotto gli occhi di chi guarda.

Le strade di servizio conservano gli stalli generati da `drawServicePlan`. Quando due posti liberi sullo stesso lato distano abbastanza, una vettura può uscire dal primo, percorrere la via ed entrare nel secondo. Entrambi sono riservati durante la manovra. Le altre auto in sosta hanno le luci spente.

## Circolazione

- `drawRoadNetwork` fornisce al simulatore i segmenti della città e le larghezze delle carreggiate. Segnaletica e svolte seguono il lato di guida del Paese.
- Sui viali da 11,5 m si possono superare bici o veicoli in sosta di servizio. La coppia rimane nella propria metà strada. Il sorpasso inizia solo con spazio sufficiente prima del prossimo incrocio e con buona aderenza. I conducenti si accostano per l’ambulanza, che rispetta semafori e strisce pedonali.
- Le curve sono cubiche e tangenti alle corsie. I tempi di reazione, la traiettoria, la velocità e la distanza di sicurezza variano per guidatore. Pioggia e neve al suolo rallentano la marcia.
- Quattro fasi sfalsate coordinano i viali alla velocità di circa 36 km/h. La luce visibile e il permesso di entrare usano lo stesso orologio. Due veicoli in direzioni opposte possono attraversare insieme se entrambi procedono dritti. Le strade più larghe hanno precedenza agli incroci senza semafori, con un limite all'attesa. I pedoni attraversano a gruppi di massimo quattro. I veicoli già impegnati liberano prima le strisce. Se l’uscita è occupata, il conducente può cambiare strada prima di impegnare l’incrocio. Gli autobus rispettano il proprio percorso.
- Nei giorni feriali le punte cadono fra le 7 e le 9 e fra le 17 e le 19. Nei giorni di riposo il traffico si concentra nel pomeriggio e privilegia i punti di interesse. L'ora segue il controllo della città. La data civile usa il fuso locale quando disponibile. Il calendario riconosce i fine settimana tramite il browser, il primo gennaio e alcune feste fisse in Italia, Regno Unito, Stati Uniti, Francia e Spagna. Le festività mobili e locali restano escluse.

## Prestazioni

- La simulazione riutilizza le auto uscite dalla zona. Il limite è 72 veicoli in strada da vicino, 168 in panoramica e 128 in panoramica sotto carico. Fino a 12 veicoli aggiuntivi usano gli stalli nelle vicinanze.
- I tre livelli dipendono dalla dimensione proiettata in pixel CSS. Durante lo zoom le soglie di andata e ritorno sono distinte. La sagoma lontana ha 32 triangoli, inclusi i due dell'insegna riservata ai taxi o al lampeggiante. Tutte le sagome lontane condividono una chiamata di disegno.
- In panoramica i passi di simulazione sono distanziati di almeno 46 ms o 65 ms sotto carico. Nei primi piani sotto carico l'intervallo scende a 24 o 33 ms. La scheda grafica interpola le posizioni fra due passi. La visuale continua a seguire la fotocamera e il dettaglio si adatta ai gesti rapidi. Oltre 3.200 unità e con movimento disattivato o ridotto, la simulazione si sospende.
- Le ruote girano in base allo spazio percorso. Riflessi e fari sfruttano i dati di luce e meteo senza sorgenti luminose individuali. Spruzzi e tracce nella neve usano un unico gruppo di geometrie riutilizzabili, solo da vicino. Si disattivano durante i gesti rapidi e sotto carico.
- La vernice resta associata al guidatore durante lo zoom. Per 24 secondi di simulazione si conservano fino a 96 veicoli usciti dalla zona, limitatamente ai rettilinei liberi. Al ritorno si recuperano identità, posizione e percorso solo se la strada è ancora libera.
- Se il tempo tra i fotogrammi supera ripetutamente il ritmo richiesto, il traffico riduce il lavoro anche da vicino. Il recupero richiede una sequenza di fotogrammi regolari. Passeggeri e corrieri condividono un solo gruppo di massimo 64 elementi, visibile da vicino e sospeso nei gesti rapidi e sotto carico.

## Prova sul telefono

Aprire [Londra](https://mundo.city/?city=gn-2643743&country=GB&prova=traffico) e premere **Prova traffico**. In alternativa aggiungere `&prova=traffico` a un collegamento con città e Paese. Il test richiede le animazioni attive ed è caricato soltanto su richiesta. I risultati restano sul dispositivo.

La prova dura circa 28 secondi. Quattro giri con la stessa traiettoria alternano traffico attivo, spento, spento e attivo. Si esclude il primo secondo di ogni giro. Restano visibili strade, edifici, veicoli statici dell’arredo e residenti. Il confronto include la simulazione e il disegno dei veicoli dinamici, le soste, i passeggeri e le tracce meteo. Un tocco fuori dal pannello, un cambio di scheda o una rotazione dello schermo interrompono la prova.

Gli FPS misurano i fotogrammi inviati dal gioco al browser. Il P95 è il tempo entro cui si conclude il 95% degli intervalli tra fotogrammi. Valori più bassi e meno intervalli oltre 50 ms indicano meno scatti. Per confronti ripetibili tenere uguali orario, meteo e orientamento e fare due prove a dispositivo fresco.

## Verifiche

Eseguire `node --test traffico.test.mjs` dalla radice. I test coprono profili, ingombri, incroci, cambi di direzione, distanze tra veicoli e spostamenti della visuale. Prima della pubblicazione verificare anche la scena WebGL di giorno e di notte e aggiornare le versioni degli script interessati in `scene-assets.js` e nelle pagine di ingresso.
