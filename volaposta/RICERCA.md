# Posta al volo

[Apri il minigioco](https://mundo.city/mondiali.html#volaposta) e seleziona un codice di prova, ad esempio DEMO-4821. Nella schermata iniziale si può cambiare città con uno scorrimento laterale. Scorrendo in su si parte.

## Cosa ho studiato

Le [schede archiviate di Google Play](https://github.com/halmonchaquayla/Google-Play-Store-Analysis/blob/a956c6333e152232025c45a5f817dbdf8554d61b/data/app_info.csv) e un [secondo catalogo](https://github.com/atmikshetty/Game-Recommender-LLM/blob/653200230817ca641951339bc9e5b79e3c03fa65/best_games.csv) descrivono Subway Surfers come una corsa basata su schivate rapide, ricompense temporanee e confronto dei risultati. Le due schede riguardano lo stesso prodotto e possono condividere il testo promozionale. Ho confrontato le [note sui comandi dei giochi di corsa](https://github.com/RenRMT/untitled-space-game/blob/main/notes/race-research.md) e la [descrizione degli input](https://github.com/NaGaa95/subwaysurfers_nx/blob/main/README.md).

La rete di sviluppo impediva l'accesso diretto al produttore e agli store. Non ho potuto provare o guardare il gioco originale. Le fonti documentano i gesti e le caratteristiche generali. Tempi, distanze, grafica, personaggio, percorso e regole di Posta al volo sono scelte di progetto per MundoCity.

## Dal gesto alla corsa

| Esigenza | Soluzione per MundoCity |
| --- | --- |
| Tenere gli occhi sul percorso | Tutta l'area di gioco riceve gli swipe. La direzione prevalente comanda la mossa appena il dito supera una soglia di circa 16 px su un telefono largo 360 px. |
| Evitare il salto involontario di due corsie | Un gesto laterale sposta di una corsia. Per attraversare tutte e tre le corsie si fanno due gesti. Uno swipe in giù interrompe un salto e uno in su interrompe la scivolata. |
| Imparare giocando | Alla prima corsa una mano mostra il gesto. Il percorso aspetta davanti al comignolo, alla fioriera e alla tenda. Si può sbagliare dopo i tre esempi. Alla fine si vede quale ostacolo ha fermato la corsa e come superarlo. |
| Scegliere una traiettoria | Le lettere indicano una via percorribile. La distanza fra gli ostacoli cresce con la velocità. Il tempo fra due file resta almeno 1,26 secondi alla massima velocità di progetto. |
| Avere una ricompensa visibile | Alla sesta lettera si apre un aliante di carta. Il volo si allunga se un ostacolo è troppo vicino al punto di atterraggio. |
| Riconoscere i luoghi | Ogni 230 metri il panorama cambia. Parigi ha tetti a mansarda e una torre in ferro, Venezia campanile e cupole, New York grattacieli Art Déco, Tokyo pagoda e insegne luminose, Londra torre dell'orologio e ruota panoramica. |

Il record resta nel browser per casa simulata. La categoria è “Giochi per svago”, senza assegnazione di punti o EXP.

## Costo e prove

Ho seguito le indicazioni MDN per [preparare elementi ripetuti su canvas separati](https://github.com/mdn/content/blob/main/files/en-us/web/api/canvas_api/tutorial/optimizing_canvas/index.md) e per [calcolare il movimento dal tempo trascorso](https://github.com/mdn/content/blob/main/files/en-us/web/api/window/requestanimationframe/index.md). Il gioco riutilizza le facciate, gli ostacoli e 24 pose di corsa. Adatta la risoluzione se i fotogrammi rallentano. Le collisioni sono calcolate a intervalli di al massimo 1/120 di secondo. Suoni, edifici e animazioni vengono generati localmente.

- Chromium in emulazione mobile, 360 × 720, densità 2. Nei primi 90 metri, circa 60 fotogrammi/s in media e circa 36 con CPU rallentata 4 volte. Il 95° percentile dell'intervallo tra fotogrammi è stato rispettivamente 16,8 e 50 ms. Sono misure di laboratorio con sincronizzazione del browser. Servono ancora prove su telefoni fisici per valutare fluidità, consumi e temperatura.
- Da cache vuota su server locale con gzip, 400 kbit/s e latenza simulata di 160 ms, circa 4,4 secondi fino alla partenza con accesso automatizzato. Circa 177 KB complessivi di contenuti compressi, di cui 20 KB di moduli e illustrazione del nuovo minigioco. Su Internet i tempi dipendono anche dal server e dalla rete.
- A rete disattivata dopo il caricamento, verificati gli swipe con input touch simulati. Una corsa automatizzata accelerata ha superato un giro delle cinque città senza altre richieste di rete. Una nuova apertura della pagina richiede la connessione.
- Test di logica ripetibili con Node 22.7 o successivo dalla radice del progetto.

```sh
node --test volaposta/corsa.test.mjs
```
