# Mundo Sprint

[Apri il minigioco](https://mundo.city/mondiali.html#sprint) e seleziona un codice di prova, ad esempio DEMO-4821. Nella schermata iniziale si può cambiare città con uno scorrimento laterale. Scorrendo in su si parte.

## Cosa ho studiato

Le [schede archiviate di Google Play](https://github.com/halmonchaquayla/Google-Play-Store-Analysis/blob/a956c6333e152232025c45a5f817dbdf8554d61b/data/app_info.csv) e un [secondo catalogo](https://github.com/atmikshetty/Game-Recommender-LLM/blob/653200230817ca641951339bc9e5b79e3c03fa65/best_games.csv) descrivono Subway Surfers come una corsa basata su schivate rapide, ricompense temporanee e confronto dei risultati. Le due schede riguardano lo stesso prodotto e possono condividere il testo promozionale. Ho confrontato le [note sui comandi dei giochi di corsa](https://github.com/RenRMT/untitled-space-game/blob/main/notes/race-research.md) e la [descrizione degli input](https://github.com/NaGaa95/subwaysurfers_nx/blob/main/README.md).

La rete di sviluppo impediva l'accesso diretto al produttore e agli store. Non ho potuto provare o guardare il gioco originale. Le fonti documentano i gesti e le caratteristiche generali. Tempi, distanze, grafica, personaggio, percorso e regole di Mundo Sprint sono scelte di progetto per MundoCity.

## La corsa di MundoCity

La ragazza con le cuffie indossa i colori di MundoCity. Le stelle dorate suggeriscono una traiettoria percorribile. La barra sotto il nome della città mostra quanto manca alla tappa successiva.

### Le 24 città

Si può partire da qualsiasi città. Partendo da Parigi si segue la prima colonna di città fino a Rio de Janeiro e si prosegue nella seconda da Lione a Brasilia. Poi si torna a Parigi senza rallentare.

| Paese | Primo giro | Secondo giro |
| --- | --- | --- |
| Francia | Parigi | Lione |
| Marocco | Marrakech | Casablanca |
| Italia | Venezia | Firenze |
| Cina | Shanghai | Pechino |
| Inghilterra | Londra | Liverpool |
| Giappone | Tokyo | Kyoto |
| Emirati Arabi Uniti | Dubai | Abu Dhabi |
| Stati Uniti | New York | San Francisco |
| Argentina | Buenos Aires | Rosario |
| Australia | Sydney | Melbourne |
| Grecia | Atene | Salonicco |
| Brasile | Rio de Janeiro | Brasilia |

### Velocità e stelle

Ogni partita inizia a 10 m/s. La velocità rimane costante per tutta la città e aumenta ogni 230 metri. Nelle prime sei tappe passa da 10 a 20 m/s a scatti di 2 m/s, poi cresce più gradualmente verso 34 m/s. Il tempo fra i gruppi di ostacoli si accorcia, lasciando sempre il tempo di completare un salto.

Il valore base di una stella è di 100 punti moltiplicati per la velocità rispetto alla partenza, arrotondati all’intero più vicino. A ×1,2 si ottengono 120 punti, a ×2 se ne ottengono 200. Le stelle già raccolte mantengono il valore di quando le hai prese.

Nelle nuove corse una fila di stelle alte suggerisce di saltare e una bassa di scivolare. Al bivio puoi prendere la corsia libera oppure superare un ostacolo per ottenere il cristallo. Vale il doppio e ti fa guadagnare due metri. Le stelle affiancate sono alternative. Basta raccoglierne una per continuare la serie. Dalla quinta presa consecutiva il valore raddoppia, dalla decima triplica. Se salti una fila, torni al valore base. Le partite salvate e le sfide precedenti conservano percorso e punteggio originali.

Il punteggio vale soltanto in Mundo Sprint. Nella categoria “Giochi per svago” non si guadagnano EXP o punti in classifica. Alla fine di ogni corsa il browser conserva separatamente la distanza migliore e il punteggio più alto per il codice casa usato.

### Il bivio dei portici · 20.1

Nelle nuove corse il primo portico arriva dopo circa 10–11 secondi, oppure 13 secondi nella prima corsa guidata, escluse le soste. Puoi attraversarlo al centro senza saltare. Per mantenere la serie in strada, segui la deviazione di due stelle sul lato opposto alla rampa e rientra al centro.

Per salire, spostati sulla rampa prima del suo inizio. Le stelle ti portano sul tetto. Se scorri di lato durante la salita, il cambio di corsia avviene sulla sommità. Sul primo portico salta l’ostacolo centrale per prendere il cristallo oppure restagli di fianco. Sui portici successivi possono cambiare lato, ostacolo e gesto. Dal bordo si ricade sulla strada per gravità. I portici hanno lanterne o decorazioni in ceramica in base alla città.

Le corse aperte prima dell’aggiornamento, i loro replay e i link di sfida mantengono il tracciato precedente.

### La sfilata · 34.1

Il tamburo rosso porta una freccia verso la prima nota. Se il tamburo ti viene incontro, scarta di lato. Per caricare lo scudo raccogli le tre note in sequenza. Nella guida la mano mostra le prime due sulla stessa strada della dimostrazione. La terza è sulla sinistra e il gioco aspetta il tuo gesto.

### Il traguardo fra amici · 35.1

Dalla schermata finale scegli **Condividi** e poi **Copia link della sfida**. Chi apre l’invito vede la distanza e può correre sulla stessa strada. A 24 metri, se il tuo amico ne ha percorsi 24, siete pari. Passa le bandiere a scacchi a 25 metri per vincere e continua per aumentare il vantaggio. **Rivincita** ripropone lo stesso percorso.

Le impronte azzurre indicano la posizione laterale ogni sei metri, fino a 180 campioni. La distanza finale viaggia separatamente nel link e resta visibile anche dopo l’ultima impronta. Gli inviti più vecchi conservano solo i dati che contenevano. Una sfida è un confronto locale. Il traguardo si può modificare nel link e non certifica un risultato di classifica. Il codice della casa resta privato.

Anche quando corri da solo puoi vedere le bandiere del tuo record. Se scegli **Sfida il record**, oltre al traguardo ritrovi le impronte della tua corsa migliore.

### Il primo gesto · 36.1

Il gioco può iniziare a caricare il codice di Sprint quando selezioni una casa simulata o ne digiti il codice completo. Se il browser segnala risparmio dati o una connessione 2G, aspetta il comando di ingresso. La scelta della casa da sola non crea la scena 3D e non avvia i suoni.

Il pulsante di ingresso prepara l’audio della sala se i suoni sono attivi. La prima scivolata del dito può così avviare subito il movimento. L’uscita scollega gli effetti della corsa, lasciando disponibile il canale audio della sala per gli altri giochi.

### La stella alata · 38.1

Dopo le tre note si vedono due premi, anche se hai mancato qualche nota. Il cristallo si trova sopra l’ostacolo. Per prenderlo devi superare l’ostacolo con il gesto indicato. Nell’altra corsia c’è una stella con due ali bianche.

Puoi seguire le stelle senza fare altro. Se vuoi cinque stelle in più, entra nella corsia libera e guarda la freccia. Scorri in su per la stella alta oppure in giù per quella bassa. Se manchi il tempo, prendi comunque la stella normale passando nella sua corsia. La calamita può raccogliere il valore ordinario. Le cinque stelle extra richiedono il passaggio diretto durante il salto o la scivolata.

Le cinque stelle valgono quanto le altre della città, inclusa la combo. Il bivio assegna un solo premio. Per avere il timbro nella stessa tappa occorre prendere un cristallo a un altro bivio o sul portico. Gli inviti e i salvataggi precedenti conservano la corsa originale.

### L’obiettivo in pausa · 39.1

Il [resoconto delle schermate di due giochi di corsa](https://github.com/simaklaw/Sandbox-dumpling67/blob/9a5e5bbf03b083fe0b39695d058ffbf801b27b6d/replicas/replica%202/recon.md) descrive nella scheda SS07 le missioni visibili durante la pausa del gioco classico. È una fonte indiretta. Le regole della corona, del timbro e del portico sono di MundoCity.

In pausa il consiglio segue la partita. Con tre note, un cristallo e zero urti resta da attraversare l’arco per la corona. Dopo un urto assorbito dallo scudo o una nota persa, chi ha il cristallo può ancora ottenere il timbro d’oro. Quando il tratto fino all’arco è stato generato e tutti i cristalli sono sfumati, appare una croce accanto al cristallo. Contano anche i due livelli del portico. Chi sta sotto non può prendere un premio sul tetto.

Il controllo avviene solo all’apertura del pannello, usando gli oggetti già generati. Non anticipa la sequenza casuale e non modifica i punti.

### La scelta della rampa · 40.1

Il cartello ripete l’ordine delle tre corsie, anche con una lingua che si legge da destra verso sinistra. La X indica la barriera, il portico è al centro e il cristallo indica il lato della rampa. Sul tetto una freccia laterale aiuta a raggiungere la corsia del cristallo. Quando serve saltare o scivolare compare il gesto corrispondente. Il suggerimento sparisce se il gesto è già iniziato. I segnali non muovono il personaggio.

Le vecchie corse misuravano la distanza fra i portici contando i gruppi di ostacoli. Alle alte velocità ogni gruppo occupa più metri, e in certe città finiva lo spazio per la salita, la discesa e le tre note. Nelle nuove corse la disposizione dei primi quindici tratti rimane uguale. Dal primo portico della quindicesima tappa o di una successiva il gioco riserva una rampa ogni due o tre città. Lo stesso intervallo si può ripetere due volte di seguito. Salvataggi, inviti e record esistenti conservano la sequenza originale.

In una prova su 256 percorsi normali e 256 guidati da 256 tappe ciascuno, il massimo di città consecutive senza una rampa è passato da sette a due. Ho controllato la presenza delle melodie e dei cristalli e simulato sedici corse da mezz’ora senza grafica con ricostruzione dei gesti. I test aiutano a trovare tratti impossibili. Restano da verificare la comprensione dei segnali e il divertimento sul telefono.

### Una schivata di precisione · 41.1

Nelle nuove corse, fuori dal portico, un cambio di corsia può evitare all’ultimo un tram, una barriera o un tamburo. Si può sempre uscire in anticipo seguendo le stelle. Chi aspetta e schiva appena in tempo riceve quattro stelle che contano anche per la serie. Così il premio compensa le stelle a cui si rinuncia aspettando. La lezione mostra la barriera al metro 98 e consente di ripetere il gesto a strada ferma.

Si parte da una corsia stabile e si mira a quella libera accanto. La simulazione a 120 passi al secondo distingue tre esiti. Fino a tre passi fra il gesto e la collisione c’è un impatto pieno. Fra quattro e otto passi si urta di lato, si perde la serie e si rinuncia alla corona della città. Lo scudo rimane disponibile. Fra nove e trentatré passi si schiva e si ottiene il bonus. Salti, scivolate, cambi ripetuti in rapida successione, vie di uscita occupate, primi gesti obbligatori, rampa e tram sotto il portico mantengono le regole precedenti. Il primo movimento è valutato sulla posizione simulata, indipendentemente da quanti fotogrammi disegna il telefono.

Ho confrontato le tre scelte al tamburo su 512 partenze. Con i gesti anticipati le due versioni hanno restituito gli stessi punteggi. Le prove con un contatto di lato deliberato isolano il nuovo margine di recupero. I vecchi percorsi conservano la risposta, i punti e le regole originali anche nei replay.

### Tornare al ritmo normale · 42.1

Il gioco può ridurre i pixel della strada quando il telefono rallenta. I profili della città sullo sfondo conservano la risoluzione di partenza, comprese le parti della città successiva che il gioco ha già preparato. La rotazione del telefono aggiorna anche lo sfondo. Ho verificato in Chromium tutti e 24 gli scenari e la seconda vista di Parigi.

Quando il gioco deve limitarsi a 30 fotogrammi al secondo, riprova dopo quattro intervalli di circa un secondo con almeno 55 aggiornamenti al secondo e al massimo il 5% di ritardi. Se il telefono torna subito in difficoltà, l’attesa raddoppia fino a 32 intervalli. Il risparmio scelto nel menu rimane attivo.

In due confronti da 30 secondi con gli stessi 17 gesti, ho limitato per cinque secondi gli aggiornamenti a circa 20 al secondo. Dal termine del rallentamento al ritorno al ritmo libero sono passati 8,78 secondi in entrambe le prove della 41.1 e 4,43 e 7,45 secondi con la 42.1. In una corsa senza rallentamento forzato la media è passata da 59,14 a 58,70 fps. Si tratta di Chromium con CPU rallentata quattro volte e WebGL software. Durata della batteria, calore e fluidità sui telefoni fisici richiedono prove separate.

### Il nastro della festa · 43.1

Le [note dell’adattamento indipendente NumPlay](https://github.com/Mason363/NumPlay/blob/18893dd493a86f56a1993c325234abe92d7b12a9/games/subway/README.md) hanno suggerito una domanda. Quanto cambia la corsa se davanti allo stesso ostacolo si possono fare due gesti corretti? La fonte riguarda un’altra realizzazione. Le regole del nastro e i due premi sono una proposta di MundoCity.

Nelle nuove corse, al massimo una volta per città, una fila di fioriere o tende lascia il posto a un nastro. Se c’era una corsia aperta, rimane libera. Al nastro, scorri in su per prendere subito quattro stelle al valore attuale della serie oppure in giù per attivare la calamita per 3,5 secondi. Il nastro lascia invariati i timbri. Se non lo superi e non hai uno scudo, la corsa finisce. Le prime tre mosse guidate e i vecchi inviti mantengono le regole originali.

Sul [percorso di Parigi](https://mundo.city/mondiali.html#gara-1-sprint-00000049-0-nastri), il nastro è al metro 108. Ho ripetuto i gesti fino al tram sotto il portico. Seguendo tutte le stelle, al metro 153 il salto porta a 10.800 punti e la scivolata a 10.500. Con una deviazione a sinistra e il rientro al centro, il salto porta a 8.800 punti. La calamita recupera due stelle, conserva la serie e porta ancora a 10.500.

Su 512 partenze simulate entrambe le mosse hanno funzionato. Ho controllato i segnali e i gesti in Chromium con le dieci lingue del gioco. Restano da verificare con chi gioca la leggibilità delle frecce e il tempo per decidere.

### Il guardaroba · 45.1

Tocca la maglia accanto al passaporto. Puoi provare tutti e quattro i completi. Trascina il personaggio per girarlo oppure tocca il simbolo di rotazione. Scegli **Indossa** per usare un completo sbloccato. Chiudi con la X per tornare alla schermata precedente senza cambiare.

- **MundoCity** è disponibile da subito.
- **Corallo** si sblocca con il primo cristallo, anche se la corsa termina prima dell’arco.
- **Laguna** si sblocca con il primo timbro d’oro. Prendi un cristallo e supera l’arco di quella città nella stessa corsa.
- **Regale** si sblocca con la prima corona. Nella stessa città raccogli un cristallo e tutte e tre le note, poi supera l’arco senza urti.

Contano anche i timbri e le corone già presenti nel passaporto. Quando ottieni un nuovo completo puoi provarlo dal risultato. La scelta resta nel browser per la casa selezionata. Il completo cambia l’aspetto della protagonista e lascia invariati i comandi e i risultati. Gli inviti continuano a descrivere il percorso e il traguardo della sfida.

### Due anelli sul tetto · 47.1

Nella 46.1 la prima salita di ogni città portava al centro e richiedeva un salto. Adesso ci sono sei combinazioni. Sali sulla rampa e cerca la stella con l’anello dorato. Quando la attraversi, il secondo anello compare sul cristallo della corsia accanto. Salta la fioriera oppure scivola sotto la tenda per prenderlo. Ricevi altre sei stelle al valore attuale della serie. La calamita può raccogliere le stelle normali. Gli anelli richiedono il passaggio di persona e lo scudo non sostituisce il gesto.

- [Parigi](https://mundo.city/mondiali.html#gara-1-sprint-00000049-0-anelli) · Rampa a destra, resta a destra, poi vai al centro e salta.
- [Marrakech](https://mundo.city/mondiali.html#gara-1-sprint-00000049-1-anelli) · Rampa a destra, passa al centro, poi vai a sinistra e scivola.

Si può anche puntare subito al cristallo o rimanere in strada e prendere i due biglietti del tram. Nei primi 30 secondi di 480 corse simulate in strada ho verificato che gli stessi gesti della versione precedente danno lo stesso punteggio. I salvataggi e gli inviti precedenti conservano i loro percorsi.

### Tram lampo · 50.1

Sul [percorso di Parigi](https://mundo.city/mondiali.html#gara-1-sprint-00000049-0-lampo) il primo portico offre tre scelte in strada. Puoi restare al centro e lasciare passare il tram. Se prendi le due stelle sui binari a sinistra e torni al centro, ottieni 3 stelle extra. Se invece aspetti il fulmine e poi scorri subito a destra, il rientro vale 9 stelle extra in totale. Quando i binari sono a destra, il gesto è verso sinistra.

Il fulmine si prende di persona. Lo scudo assorbe un urto, ma in quel caso perdi il bonus. Fra il fulmine e il tram passano 0,54 secondi. Una parte del tempo serve al cambio di corsia. La distanza in metri aumenta con la velocità. La stella al centro coincide con il punto di passaggio del tram, così entrambe le uscite permettono di mantenere la serie.

Le partite salvate e gli inviti precedenti conservano percorso, regole e punteggio. Il test di ripresa si interrompe anche dopo il fulmine, prima del premio. Il disegno aggiunge soltanto un oggetto di 34 triangoli mentre il fulmine è raggiungibile. I collaudi automatici non misurano il tempo di reazione di una persona.

### Comandi

| Gesto durante la corsa | Azione |
| --- | --- |
| Scorrere a sinistra o a destra | Cambia di una corsia per evitare la barriera o il tram |
| Scorrere in su | Salta la fioriera |
| Scorrere in giù | Scivola sotto la tenda |

La prima corsa si ferma prima dei tre ostacoli finché il giocatore non prova il gesto. In seguito un urto pieno senza scudo termina la partita e la schermata finale spiega come evitare l’ostacolo. Dopo l’apprendimento, la prima schivata può richiedere un cambio di corsia, un salto o una scivolata. Il tram si avvicina più rapidamente della strada e la freccia suggerisce il lato libero.

### Bis · 53.1

Segui le tre note per guadagnare lo scudo. Se lo hai già, guarda la terza nota con due frecce. Puoi prendere cinque stelle extra restando a terra, oppure scorrere in su e raccogliere la nota durante il salto. In questo caso inizia il **Bis**. Tieni lo scudo e guadagni una stella in più per ogni fila che raccogli di seguito, fino a dieci. Due stelle affiancate sono una sola scelta. La calamita può aiutarti. I premi dei gesti speciali e le note non fanno avanzare il contatore.

Se salti una fila, sfiori un ostacolo o subisci un urto, la serie si ferma. Conservi le stelle già guadagnate. La spunta o la croce accanto al punteggio mostra come è finita anche se in basso compare il gesto per evitare un ostacolo. In pausa e a fine partita leggi il totale delle stelle extra dei Bis.

[Percorso di esempio da Parigi](https://mundo.city/mondiali.html#gara-1-sprint-00000049-0-bis). Nella simulazione che raccoglie tutte le note, la scelta arriva a Marrakech dopo circa 27 secondi. Su 480 percorsi fra corsa normale e guidata, restare a terra ha conservato il punteggio della 52.1. Completare il Bis ha richiesto un gesto in più. La versione del percorso negli inviti e nei salvataggi precedenti resta invariata. Le prove con persone dovranno chiarire se l’indicazione si legge in tempo e se il rischio vale la pena.

### Rifai la mossa · 52.1

Dopo un urto, **Riprova** avvia una nuova corsa o la rivincita prevista dall’invito. **Rifai la mossa** riporta alla stessa strada poco prima dell’errore. Una mano indica uno swipe e la scena aspetta la risposta. Quando è necessario un secondo gesto, il personaggio si ferma di nuovo. Se il movimento sbagliato ha portato il personaggio davanti all’ostacolo, **Guarda** mostra cosa sarebbe successo aspettando.

L’allenamento è facoltativo e viene caricato su richiesta. Il gioco ricostruisce il percorso dal seme e dai gesti in gruppi di 72 passi al massimo. Negli ultimi istanti prova le direzioni sulla stessa simulazione fisica. Mostra una soluzione e accetta anche le alternative verificate. Consumare lo scudo o sfiorare la barriera non vale come passaggio pulito. La prova non aggiorna i risultati, i timbri o il salvataggio. Si può ripetere o chiudere. È disponibile se ci sono ancora i comandi registrati e la corsa è durata al massimo 30 minuti. Il limite di registrazione è di 8.192 comandi.

In 2.400 sconfitte simulate il gioco ha proposto un gesto in 1.865 casi, due gesti in 318 e l’attesa in 217. Ho controllato le soluzioni anche su 16 corse accelerate da 15 a circa 29 minuti e mezzo. Serve osservare chi gioca per sapere se riconosce l’ostacolo e se alla corsa successiva riesce a superarlo senza aiuto.

## Disegno e movimento

- Il browser disegna in WebGL la strada, i palazzi, gli alberi, gli ostacoli e la protagonista. I colori delle facciate riprendono quelli delle [case di MundoCity](../house-review-models.js). I monumenti lontani sono fondali disegnati localmente su canvas e sfumano al cambio di città.
- I segmenti di strada si riutilizzano. Le facciate lontane hanno meno dettagli e il browser prepara gli edifici della prossima città durante la corsa. In memoria restano gli scenari di al massimo tre città. La risoluzione si adatta alla durata dei fotogrammi.
- Il movimento usa il [tempo trascorso fra i fotogrammi](https://github.com/mdn/content/blob/main/files/en-us/web/api/window/requestanimationframe/index.md). La simulazione procede in passi di al massimo 1/120 di secondo. La traiettoria della scarpa determina l'angolo del ginocchio e la caviglia si solleva in base all'inclinazione della suola. Braccia, busto, testa e coda di capelli seguono la falcata. La telecamera segue gradualmente gli spostamenti di lato.
- Su dispositivi con poche risorse e in modalità leggera le curve più piccole del modello usano meno triangoli. La posizione di ogni articolazione rimane identica.
- Se il browser perde il contesto WebGL, la corsa si ferma. Una volta ripristinata la grafica si può riprendere la stessa partita.

### Gli edifici alla partenza · 51.1

In modalità leggera, quando l’anteprima è ferma, i primi due isolati dettagliati mancanti venivano costruiti per intero appena entravano in vista. Ora il gioco prepara prima un lato della strada, poi l’altro e infine invia il modello a WebGL. Usa i fotogrammi già previsti nel menu e nei primi metri di corsa. Se il modello serve subito lo completa prima di mostrarlo.

Ogni vertice occupa 16 byte. Le tre coordinate conservano la precisione precedente. Tre byte descrivono il colore e il quarto consente di rappresentare anche i riflessi più luminosi. In un confronto di 384 coppie di immagini WebGL delle 24 città, il contorno è rimasto uguale e la differenza massima per canale è stata di 2 su 255. Dopo una perdita simulata del contesto WebGL, la scena ricostruita a 320 × 568 è tornata identica, con e senza l’estensione per gli array di vertici.

Nelle quattro corse di prova sul percorso di Parigi con seme 73, dopo 30 secondi i vertici e gli indici dei 75 modelli residenti sono passati da 1.516.716 a 1.065.708 byte. Il singolo passaggio più lungo per i due isolati ha richiesto 4,0 e 2,7 ms nella 50.1, 2,1 e 1,9 ms nella 51.1. Ogni corsa ha registrato un intervallo sopra i 50,5 ms, dopo i primi 27 metri. Prova in Chromium con grafica software, CPU rallentata quattro volte e limite a 30 fps. Il risparmio riguarda solo la geometria. Restano da misurare fluidità, consumi e temperatura su dispositivi fisici.

### Preparare la città successiva · 39.1

Il gioco costruisce in anticipo il cielo in cinque passaggi, poi gli edifici lontani, i due lati delle strade più vicine e l’arco. Se serve subito un elemento in seguito a una rotazione o alla ripresa della partita, ne completa la costruzione prima del disegno. Rispetto alla 38.1 coincidono tutti i pixel di 100 panorami e i dati di 192 tratti di strada.

In 96 confronti su Chromium, con CPU rallentata quattro volte e WebGL software, la mediana del passaggio più lungo per città è scesa da 5,4 a 3,5 ms. Il tempo mediano totale di preparazione è salito da 16,8 a 19,25 ms. Il lavoro viene distribuito in più fotogrammi. Serve una misura sul dispositivo per valutarne il costo energetico.

In una corsa automatica da 15 minuti con la nuova grafica attiva, vista da 375 × 812, modalità ultraleggera e risparmio energetico, ho misurato 29,95 fotogrammi al secondo, con 33 intervalli sopra 50,5 ms e un massimo di 133,4 ms. La ripresa ha conservato i 25.299 metri e 1.897.200 punti. La prova in browser simulato non misura il consumo o il calore di un telefono.

## Prove delle versioni precedenti

In Chromium con emulazione mobile e disegno WebGL via software, ho provato i gesti, la rotazione dello schermo, la pausa, il ripristino del 3D e il recupero dei record precedenti. Il vecchio collegamento rimanda a Mundo Sprint. In una corsa automatica accelerata ho percorso oltre 5.600 metri, attraversato tutte e 24 le città e raggiunto di nuovo Parigi senza richieste di rete dopo il caricamento.

Nei primi 90 metri, con schermo emulato da 360 × 720 e densità 2, l’ultima prova con SwiftShader ha dato in media circa 59 fotogrammi/s. Con la CPU rallentata quattro volte ha dato circa 46 fotogrammi/s. Mancano misure su GPU di telefoni fisici.

Una prova da cache vuota su server locale con gzip, 400 kbit/s e latenza simulata di 160 ms ha richiesto circa 4,7 secondi fino alla schermata di partenza con accesso automatizzato. Circa 187 KB di contenuti complessivi, di cui circa 31 KB per i moduli e la copertina di Mundo Sprint. Oggi il primo download richiede la connessione. Una volta scaricato il pacchetto di Mundo Sprint dalla sala si può giocare anche offline sullo stesso dispositivo finché il browser conserva i dati. Per il 3D occorre WebGL. I tempi osservati in laboratorio non garantiscono le prestazioni di un singolo telefono.

Con Node 22.7 o successivo, dalla radice del progetto si possono verificare il percorso, gli edifici, le velocità, le stelle, le collisioni e il movimento delle gambe.

```sh
node --test sprint/*.test.mjs
```
