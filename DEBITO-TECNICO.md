# StageBrio · Architettura e debito tecnico della regia

31 dicembre 2026 · Base 11.8 beta 1 · Ramo `feature/regia-collaudo`

## Interventi eseguiti

- Il catalogo della regia e la visibilità per serata dipendono da `StagePlan`. La scelta del prossimo passaggio è comune ad avanzamento manuale, automatico e indicazioni della regia. I vecchi eventi mantengono tutti i giochi e la Tombola semplice.
- Il test di coerenza in `tests/test_games.py` confronta le scene del PC, il menu del telefono e i comandi riconosciuti dal servizio Python. Prima il test del catalogo controllava soltanto la quantità delle tessere.
- Una singola raccolta locale di 90 disegni alimenta proiettore, regia e cartella. Il servizio pubblico riusa lo stesso file integrandolo nella pagina. Il cambio di modalità non crea una partita nuova.
- Le regole di Lupi del Borgo e i disegni sono in moduli indipendenti. Il server valida posto, fase e destinatario della scelta. Il conteggio viene chiuso prima di risolvere la fase. Ruoli e voti restano fuori da evento, modello e backup.
- Nessuna nuova libreria da installare. La distribuzione esplicita e il kit includono i moduli e lo sfondo. Il collaudo si svolge su `feature/regia-collaudo`. Il ramo precedente `feature/regia-impostazioni` ha pubblicato automaticamente su Pages.

## Giochi e temi modulari

La regia coordina i passaggi tra scene, il salvataggio e le finestre. L’editor della scaletta vive in `plan-panel.js`, la preparazione e la conduzione dei turni in `round-panel.js`, le sessioni dei tabelloni in `board-session.js`. Quest’ultimo gestisce anche la perdita della stanza Live e ferma la musica del narratore all’uscita dal gioco. Una scena fuori onda non può ricevere estrazioni o trasmettere il proprio tabellone.

Le definizioni di giochi a turni e temi alimentano anche il menu del telefono, la ricerca in regia e i modelli di serata, secondo la rispettiva funzione. I modelli incompatibili restano nell’archivio locale e un salvataggio successivo conserva le loro voci. Una lista illeggibile blocca la sovrascrittura. La [guida alle estensioni](SVILUPPO.md#estendere-giochi-e-temi) descrive i contratti e le prove.

I test simulano sette varianti dei motori a turni e una serata con un tema e un quiz aggiunti per la prova. Il catalogo è locale e viene caricato all’avvio. Una meccanica inedita richiede implementazione e collaudo, in particolare quando cambia il formato dei dati sul telefono. Le sfide della webcam hanno un ciclo di acquisizione distinto. I comandi Crowd ed effetti video restano sottosistemi separati.

## Refactoring della regia

La pagina della regia è passata da uno script di 2.908 righe e numerosi script globali a un punto di avvio e 91 moduli ES. Le applicazioni di regia, archivio e diagnostica caricano i servizi con import espliciti. Le pagine Telefono e Pubblico ricevono dal servizio locale il protocollo e le illustrazioni necessari, nello stesso modulo privato della loro interfaccia. Nessuna API del prodotto viene registrata su `window`.

La proiezione offre tre interfacce dedicate. Il sorteggio usa l’ingresso audio e i comandi di avvio. Il salvataggio accede alle operazioni di ripristino e verifica delle copie. La regia legge lo stato della proiezione e dispone di comandi per scene, automatismi, riprese, media e dispositivi. Il monitor riceve una lettura dello stato a ogni aggiornamento. Solo l’anteprima locale usa lo stream. Il telefono riceve una selezione esplicita di dati operativi.

I test verificano che le pagine funzionino senza API globali, che le transizioni blocchino i comandi al momento opportuno e che i servizi di registrazione siano condivisi nella sessione. Se una risorsa di salvataggio non arriva, il caricatore usa un secondo URL con la stessa impronta. Un secondo errore blocca l’apertura della serata. In Sala restano disponibili le prove senza salvataggio.

| Area | Modifica e verifica |
| --- | --- |
| Regia | `remote-director.js` separa stato operativo e comandi del DJ. `capture-engine.js` gestisce acquisizione e composizione, `passage.js` il brano del passaggio. `director-session.js` coordina le finestre, `projection-session.js` le scene e `camera-session.js` le riprese. |
| Cambi di scena | `scene-router.js` verifica gli impedimenti prima di uscire dalla scaletta. Durante la conferma sospende il cambio programmato. Annullando, il conto riparte dal tempo rimasto. La finestra che ha avviato il cambio ospita la conferma. |
| Album | `projection-album.js` gestisce la coda delle foto e il timer di Slideshow e Giostra. Scarta i caricamenti superati da un cambio di scena o di cartella. Solo i file importati sono di sua proprietà. Le foto scattate appartengono all’archivio della serata. |
| Sorteggio | `draw-session.js` convalida i salvataggi, riallinea i posti dopo una modifica e ritenta la scrittura dello stesso estratto prima di mostrarlo. `draw-report.js` genera il riepilogo, il testo e il PNG in base allo stesso ordine. Il test di oscuramento interrompe palla di neve, spumante e doppietta prima della scelta e controlla che i comandi tornino disponibili senza consumare un nome. |
| Partita | `round-controller.js` gestisce tempo, sospensione, scadenza, chiusura e raccolta dei risultati. Le transizioni rifiutano risposte tardive e conferme di un'altra stanza. I comandi del gioco precedono la scaletta in entrambe le viste. |
| Protocollo | `control-protocol.js` contiene il catalogo versione 1, durate e comandi comuni a PC, telefono e Python. Il servizio legge il dato JSON e mantiene compatibilità con il client precedente. La scelta dei comandi disponibili dipende dallo stato in regia. |
| Test e kit | Dieci moduli di prove browser convergono nella stessa classe di test. Il kit calcola i conteggi dai sorgenti inclusi. La build verifica le dipendenze CSS e genera riferimenti con impronta dei contenuti. La lista di distribuzione resta esplicita per evitare file personali. |
| Tombola | `arena.js` valida e salva numeri e premi manuali. `collaudo/arena.py` conserva le cartelle e calcola i premi automatici. Dopo la perdita della stanza occorre scegliere esplicitamente come continuare. |
| Lupi | `borgo.js` gestisce regole e recupero, `borgo-desk.js` i comandi e `village-music.js` i cinque brani. L’elenco nominativo e i tipi di ruolo abilitati entrano nel backup, le assegnazioni individuali e gli indizi restano nella sessione. |

## Affidabilità della versione di prova

| Componente | Responsabilità | Verifica automatica |
| --- | --- | --- |
| `device-panel.js`, `av-session.js` | Selezione, prova e chiusura degli ingressi, blocco sospensione e rilascio delle tracce aperte per errore | Consenso parziale, disconnessione, cambio di sessione e risposte tardive |
| `applause-meter.js` | Misura il volume e segnala una sola volta il superamento della soglia. Usa la sessione audio della regia. | Microfono negato con estrazione manuale, disattivazione prima dell’arrivo dell’audio |
| `capture-schedule.js` | Un timer monotono per foto, video e sfide. Ricontrolla i blocchi anche alla scadenza. | Pausa, cambio intervallo, tentativo fallito, scadenze obsolete |
| `show-reel.js` | Selezione dei media, riproduzione, chiusura e rilascio dei file temporanei | Replay precedente, cartella chiusa, prove webcam escluse e doppio avvio del finale |
| `visual-effects.js`, `visual-engine.js` | Catalogo effetti indipendente dalla regia e ciclo di disegno unico per Giostra e annuncio | Ciascun effetto nei due contesti, coordinate valide, fotogrammi annullati |
| `evolution.js`, `tournament-panel.js` | Regole e punteggi separati dalla presentazione del torneo. Rimosso il riferimento circolare con la scaletta. | Classifiche e tornei con ripresa, prove Live e controllo delle dipendenze dichiarate |
| `collaudo/runtime_catalog.py` | Un elenco di distribuzione per build e avvio locale | Moduli mancanti, duplicati o caricati fuori ordine. Archivio temporaneo verificato prima della sostituzione. |

## Registrazioni, recupero e album

- `movie-recorder.js` gestisce formato, sequenza dei blocchi, arresto e consegna della clip per Slideshow, Giostra, Crowd Control e prova SALA. Il chiamante sceglie se conservare la ripresa e dove scriverla.
- `recording-journal.js` serializza i frammenti e ne controlla la proprietà fra schede. `recovery.js` promuove la clip con una sola transazione IndexedDB. I dati precedenti rimangono leggibili.
- `capture-archive.js` conserva la copia di sicurezza se l’indice non si aggiorna, gestisce nomi coincidenti, verifica e pulizia. `capture-panel.js` presenta i problemi e consente di scaricare o rimuovere soltanto i frammenti. `album-export.js` controlla nomi, dimensioni e limiti di ZIP32 prima di leggere i contenuti.
- Il recupero è parziale. Un arresto improvviso può lasciare un contenitore video senza indice o senza l’ultimo blocco. I file recuperati restano fuori dalla proiezione. Sotto carico occorre misurare memoria e latenza sul portatile di sala, soprattutto con video lunghi e disco lento.

## Preferenze trasferibili

`event-preferences.js` limita il formato della serata ai controlli registrati. I campi temporanei aggiunti alla regia non modificano il backup. Prima della migrazione si verificano tema, partecipanti, sottosistemi multimediali, intervalli e opzioni. Una convalida fallita lascia invariati i dati di ingresso. Le prove coprono le vecchie serate, il rifiuto di valori non validi e la riapertura con un’interfaccia diversa.

## Durata e chiusura delle sessioni

La proiezione separa countdown, automatismi, cornici, messaggi, microfono e cambio scena. Il sorteggio conserva la decisione sul vincitore e sulla fase. Effetti, applausometro, audio, risultato, foto di gruppo e festeggiamenti non possono estrarre un secondo nome durante il ripristino.

Proiezione, sorteggio e regia usano `session-resources.js`. La finestra separata ha un proprio gruppo di risorse. Alla chiusura definitiva si fermano anche gli aggiornamenti di diagnostica, regia e scaletta. Il lettore gestisce i brani locali di scaletta e giochi e ne rilascia gli URL all’uscita. Il ritorno dalla cache del browser tiene conto del tempo trascorso. La chiusura di una ripresa interrompe le tracce temporanee. Una foto già acquisita o una registrazione completa proseguono il salvataggio con il registro esistente.

I test di `test_runtime.py` simulano sei scadenze di otto ore, 10.000 acquisizioni del microfono e 2.000 sospensioni. Un secondo scenario alterna 1.440 riprese in otto ore virtuali e verifica che la conferma di salvataggio sopravviva alla chiusura dell’anteprima. Il test del sorteggio ripete 1.104 partite da 2 a 24 partecipanti con e senza catena. Confronta gli estratti salvati prima e dopo gli effetti, anche quando occorre ritentare la scrittura. Per verificare deriva, temperature e uso della memoria sul portatile di sala si usa `NOTTE.cmd` per otto ore effettive.

## Limiti e manutenzione

- In caso di riavvio si può riprendere la partita da appunti privati. Il servizio Live non ripristina automaticamente ruoli, voti o cartelle. Salvare questi dati richiederebbe definire accesso e cancellazione.
- La regia mantiene ancora parte dei collegamenti fra finestre e della gestione dei comandi in `director-session.js`. I moduli di proiezione e sorteggio hanno un ciclo di vita comune. Le riprese e il salvataggio dei dati hanno durate distinte.
- I video completi rimangono nella scheda finché l’operatore libera le copie verificate.
- Per una distribuzione commerciale restano aperte la verifica dei diritti su immagini, musica e marchi, la revisione indipendente di rete e dati personali e una procedura di aggiornamento con recupero della versione precedente. L’impronta di build identifica il frontend. Non autentica il pacchetto di installazione.
- Prima della serata controllare sul portatile il volume reale dei brani, la leggibilità dei premi sul proiettore e il passaggio a narratore con telefoni sul Wi-Fi della sala.

## Come ripetere i controlli

Eseguire dalla radice con Node e l’ambiente Python del collaudo, incluso Chromium per le prove browser.

```sh
python scripts/build.py --sala
python -m unittest discover -s tests -p test_games.py -v
python -m unittest discover -s tests -p test_projection.py -v
python -m unittest discover -s tests -p test_runtime.py -v
python -m unittest discover -s tests -p test_recordings.py -v
python -m unittest discover -s tests -p test_preferences.py -v
python -m unittest discover -s tests -p test_browser.py -k test_p0_fragments -v
python -m unittest discover -s tests -p test_pubblico.py -v
python -m unittest discover -s tests -p test_browser.py -k test_p0_desk_ -v
python -m unittest discover -s tests
python scripts/kit.py
```

La pipeline di GitHub Actions aggiunge i controlli Windows, Edge, la prova monitor, le esportazioni ZIP e una simulazione breve. Per accettare una versione da sala restano necessari un vero secondo schermo, una rete Wi-Fi con più dispositivi e una prova prolungata. Questa verifica riguarda la manutenibilità e la regressione funzionale. Non certifica l’assenza di difetti o vulnerabilità.
