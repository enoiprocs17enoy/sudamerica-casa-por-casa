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

## Circolazione e prestazioni

- `drawRoadNetwork` in `app.js` passa al simulatore i segmenti realmente disegnati e la larghezza delle carreggiate. Segnaletica e svolte usano il lato di guida del Paese.
- Le auto rallentano prima della svolta. La distanza dipende dal guidatore, dalla velocità e dal maltempo. Pioggia e neve al suolo riducono la velocità. Le strade residenziali, quelle intermedie e i viali hanno limiti diversi.
- Gli incroci usano quattro cicli semaforici sfalsati. Il segnale disegnato e il permesso di passare provengono dallo stesso ciclo. Un pedone pronto ad attraversare attende che il veicolo impegnato liberi le strisce. Mentre attraversa, blocca nuovi ingressi. I pedoni sulle strisce conservano la priorità nel gruppo di 120 persone animate anche se la vista si sposta.
- La densità segue l'ora mostrata in città, con punte dalle 7 alle 9 e dalle 17 alle 19. In automatico si usa l'ora locale. La circolazione privilegia le strade davanti ai negozi. La panoramica distribuisce i veicoli tra zone diverse prima di riempire di nuovo la stessa zona.
- Il limite di veicoli in movimento è 72 nella vista ravvicinata e 168 in panoramica. Sotto carico il secondo limite scende a 128. Nelle viste vicine si aggiungono fino a 12 auto ferme negli stalli residenziali liberi. Condividono le geometrie della flotta e hanno le luci spente.
- Allontanandosi, il modello passa al dettaglio intermedio oltre 94 unità dalla fotocamera e alla sagoma da 30 triangoli oltre 200. Al ritorno le soglie sono 170 e 78 per evitare sfarfallii. Colore, proporzioni, posizione e orientamento seguono lo stesso veicolo a tutte le distanze. Le frecce e l'ombra di contatto restano nei primi due livelli.
- Le sagome visibili condividono una chiamata di disegno. Oltre 420 unità di zoom il traffico si aggiorna con intervalli di almeno 46 ms, oppure 65 ms se il dispositivo è sotto carico. La vista segue sempre i movimenti della fotocamera. La simulazione si sospende oltre 3.200 unità e con movimento disattivato o ridotto.
- Le luci condividono i dati di orario e meteo. I veicoli non aggiungono sorgenti luminose alla scena.

## Verifiche

Eseguire `node --test traffico.test.mjs` dalla radice. I test coprono profili, ingombri, incroci, cambi di direzione, distanze tra veicoli e spostamenti della visuale. Prima della pubblicazione verificare anche la scena WebGL di giorno e di notte e aggiornare le versioni degli script interessati in `scene-assets.js` e nelle pagine di ingresso.
