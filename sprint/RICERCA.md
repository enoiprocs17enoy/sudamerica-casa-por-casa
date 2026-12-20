# Mundo Sprint

[Apri il minigioco](https://mundo.city/mondiali.html#sprint) e seleziona un codice di prova, ad esempio DEMO-4821. Nella schermata iniziale si può cambiare città con uno scorrimento laterale. Scorrendo in su si parte.

## Cosa ho studiato

Le [schede archiviate di Google Play](https://github.com/halmonchaquayla/Google-Play-Store-Analysis/blob/a956c6333e152232025c45a5f817dbdf8554d61b/data/app_info.csv) e un [secondo catalogo](https://github.com/atmikshetty/Game-Recommender-LLM/blob/653200230817ca641951339bc9e5b79e3c03fa65/best_games.csv) descrivono Subway Surfers come una corsa basata su schivate rapide, ricompense temporanee e confronto dei risultati. Le due schede riguardano lo stesso prodotto e possono condividere il testo promozionale. Ho confrontato le [note sui comandi dei giochi di corsa](https://github.com/RenRMT/untitled-space-game/blob/main/notes/race-research.md) e la [descrizione degli input](https://github.com/NaGaa95/subwaysurfers_nx/blob/main/README.md).

La rete di sviluppo impediva l'accesso diretto al produttore e agli store. Non ho potuto provare o guardare il gioco originale. Le fonti documentano i gesti e le caratteristiche generali. Tempi, distanze, grafica, personaggio, percorso e regole di Mundo Sprint sono scelte di progetto per MundoCity.

## La corsa di MundoCity

Si parte dal livello della strada e si attraversano Parigi, Venezia, New York, Tokyo e Londra. Ogni 230 metri cambia il quartiere. La ragazza con le cuffie indossa i colori di MundoCity. Le stelle dorate suggeriscono una traiettoria percorribile e il contatore mostra quante ne sono state raccolte nella corsa. La categoria è “Giochi per svago”, senza punti o EXP. Il record di distanza si conserva nel browser per casa simulata.

| Gesto durante la corsa | Azione |
| --- | --- |
| Scorrere a sinistra o a destra | Cambia di una corsia per evitare la barriera |
| Scorrere in su | Salta la fioriera |
| Scorrere in giù | Scivola sotto la tenda |

La prima corsa si ferma prima dei tre ostacoli finché il giocatore non prova il gesto. In seguito un urto termina la partita e la schermata finale spiega come evitare l'ostacolo. Le stelle lasciano invariati velocità, movimenti e collisioni.

## Disegno e movimento

- Il browser disegna in WebGL la strada, i palazzi, gli alberi, gli ostacoli e la protagonista. I colori delle facciate riprendono quelli delle [case di MundoCity](../house-review-models.js). I monumenti lontani sono fondali disegnati localmente su canvas e sfumano al cambio di città.
- I segmenti di strada si riutilizzano. Le facciate lontane hanno meno dettagli e il browser prepara gli edifici della prossima città durante la corsa. La risoluzione si adatta alla durata dei fotogrammi.
- Il movimento usa il [tempo trascorso fra i fotogrammi](https://github.com/mdn/content/blob/main/files/en-us/web/api/window/requestanimationframe/index.md). La simulazione procede in passi di al massimo 1/120 di secondo. La traiettoria della scarpa determina l'angolo del ginocchio e la caviglia si solleva in base all'inclinazione della suola. Braccia, busto, testa e coda di capelli seguono la falcata. La telecamera segue gradualmente gli spostamenti di lato.
- Se il browser perde il contesto WebGL, la corsa si ferma. Una volta ripristinata la grafica si può riprendere la stessa partita.

## Prove

In Chromium con emulazione mobile e disegno WebGL via software, ho provato i gesti, la rotazione dello schermo, la pausa, il ripristino del 3D e il recupero dei record precedenti. Il vecchio collegamento rimanda a Mundo Sprint. In una corsa automatica accelerata ho percorso oltre 1.170 metri e attraversato tutte e cinque le città senza richieste di rete dopo il caricamento.

Nei primi 90 metri, con schermo emulato da 360 × 720 e densità 2, l’ultima prova con SwiftShader ha dato in media circa 45 fotogrammi/s. Con la CPU rallentata quattro volte ha dato circa 28 fotogrammi/s. Mancano misure su GPU di telefoni fisici.

Una prova da cache vuota su server locale con gzip, 400 kbit/s e latenza simulata di 160 ms ha richiesto circa 4,9 secondi fino alla schermata di partenza con accesso automatizzato. Circa 181 KB di contenuti complessivi, di cui circa 24 KB per i moduli e la copertina di Mundo Sprint. Per aprire la pagina serve la connessione. Per il 3D occorre WebGL. I tempi osservati in laboratorio non garantiscono le prestazioni di un singolo telefono.

Per ripetere i test della logica di gioco e del movimento delle gambe con Node 22.7 o successivo, eseguire dalla radice del progetto

```sh
node --test sprint/corsa.test.mjs
```
