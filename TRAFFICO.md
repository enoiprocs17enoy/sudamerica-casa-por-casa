# Traffico nelle città di MundoCity

La vista 3D pubblica usa la stessa rete per tutti i quartieri standard. Il quartiere storico di Roma mantiene il suo tracciato speciale e resta escluso dalla simulazione.

## Come personalizzare un profilo

In `releases/9.36.1/city-vehicles.js` la tabella `profiles` usa le stesse chiavi delle case in `world-architecture.js`. Per modificare la flotta italiana basta cambiare la voce `italy`. Le città ereditano il profilo attraverso `WorldArchitecture.forCity(city)`.

```js
italy: fleet('hatch', city, 'taxi', [0xfffcf4], 18),
```

I primi due argomenti scelgono carrozzeria e colori delle utilitarie. Gli altri indicano il secondo tipo di veicolo, la sua tavolozza e il suo peso percentuale. La proporzione si riferisce ai veicoli generati e può variare in una singola inquadratura. Un profilo mancante eredita la flotta standard.

Per creare una sagoma nuova si aggiunge una voce in `bodies`. Le misure sono in metri. L'asse Y indica l'altezza, il muso punta verso +Z e il centro è sul piano stradale. I campi `back` e `front` delimitano la cabina, `slope` regola l'inclinazione del parabrezza.

Per una carrozzeria interamente personalizzata si può fornire una funzione `build(T)` nella specifica di un veicolo della flotta. Deve restituire una nuova `BufferGeometry` con posizione, normale, colore RGB e due attributi scalari per vertice. `tint` vale 1 sulla vernice e 0 sulle parti a colore fisso. `signal` vale 1 sui fari, −1 sugli stop e 0 altrove. Il motore aggiunge la frenata per istanza. Controllare le dimensioni con i test prima di integrare veicoli più grandi.

## Circolazione e prestazioni

- `drawRoadNetwork` in `app.js` passa al simulatore i segmenti realmente disegnati e la larghezza delle carreggiate. Segnaletica e svolte usano il lato di guida del Paese.
- `city-traffic.js` assegna le corsie, controlla il distacco, coordina i semafori e riserva gli incroci a un veicolo per volta. I pedoni seguono ancora il proprio sistema.
- La simulazione locale gestisce fino a 72 veicoli. In panoramica oltre 215 unità di distanza o con movimento ridotto si ferma. La vista 3D raggruppa le auto visibili per modello e usa al massimo due gruppi per profilo.
- Le luci condividono i dati di orario e meteo. I veicoli non aggiungono sorgenti luminose alla scena.

## Verifiche

Eseguire `node --test traffico.test.mjs` dalla radice. I test coprono profili, ingombri, incroci, cambi di direzione, distanze tra veicoli e spostamenti della visuale. Prima della pubblicazione verificare anche la scena WebGL di giorno e di notte e aggiornare le versioni degli script interessati in `scene-assets.js` e nelle pagine di ingresso.
