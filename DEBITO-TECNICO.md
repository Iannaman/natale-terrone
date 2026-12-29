# StageBrio · Verifica tecnica del ramo giochi

29 dicembre 2026 · Base 11.8 beta 1 · Ramo `feature/regia-impostazioni`

## Interventi eseguiti

- Il catalogo della regia e la visibilità per serata dipendono da `StagePlan`. La scelta del prossimo passaggio è comune ad avanzamento manuale, automatico e indicazioni della regia. I vecchi eventi mantengono tutti i giochi e la Tombola semplice.
- Il test di coerenza in `tests/test_games.py` confronta le scene del PC, il menu del telefono e i comandi riconosciuti dal servizio Python. Prima il test del catalogo controllava soltanto la quantità delle tessere.
- Una singola raccolta locale di 90 disegni alimenta proiettore, regia e cartella. Il servizio pubblico riusa lo stesso file integrandolo nella pagina. Il cambio di modalità non crea una partita nuova.
- Le regole di Lupi del Borgo e i disegni sono in moduli indipendenti. Il server valida posto, fase e destinatario della scelta. Il conteggio viene chiuso prima di risolvere la fase. Ruoli e voti restano fuori da evento, modello e backup.
- Nessuna nuova libreria da installare. La distribuzione esplicita e il kit includono i moduli e lo sfondo. Il ramo non aggiorna Pages.

## Refactoring della regia

| Area | Modifica e verifica |
| --- | --- |
| Regia | `remote-director.js` separa stato operativo e comandi del DJ. `capture-engine.js` gestisce acquisizione e composizione, `passage.js` il brano del passaggio. `app.js` collega questi componenti e conserva il coordinamento della proiezione. |
| Cambi di scena | `scene-router.js` verifica gli impedimenti prima di uscire dalla scaletta. Durante la conferma sospende il cambio programmato. Annullando, il conto riparte dal tempo rimasto. La finestra che ha avviato il cambio ospita la conferma. |
| Album | `projection-album.js` gestisce la coda delle foto e il timer di Slideshow e Giostra. Scarta i caricamenti superati da un cambio di scena o di cartella. Solo i file importati sono di sua proprietà. Le foto scattate appartengono all’archivio della serata. |
| Sorteggio | `draw-session.js` convalida i salvataggi, riallinea i posti dopo una modifica e ritenta la scrittura dello stesso estratto prima di mostrarlo. `draw-report.js` genera il riepilogo, il testo e il PNG in base allo stesso ordine. Il test di oscuramento interrompe palla di neve, spumante e doppietta prima della scelta e controlla che i comandi tornino disponibili senza consumare un nome. |
| Partita | `round-controller.js` gestisce tempo, sospensione, scadenza, chiusura e raccolta dei risultati. Le transizioni rifiutano risposte tardive e conferme di un'altra stanza. I comandi del gioco precedono la scaletta in entrambe le viste. |
| Protocollo | `control-protocol.js` contiene il catalogo versione 1, durate e comandi comuni a PC, telefono e Python. Il servizio legge il dato JSON e mantiene compatibilità con il client precedente. La scelta dei comandi disponibili dipende dallo stato in regia. |
| Test e kit | Dieci moduli di prove browser convergono nella stessa classe di test. Il kit calcola i conteggi dai sorgenti inclusi. La build verifica le dipendenze CSS e genera riferimenti con impronta dei contenuti. La lista di distribuzione resta esplicita per evitare file personali. |
| Tombola | `arena.js` valida e salva numeri e premi manuali. `collaudo/arena.py` conserva le cartelle e calcola i premi automatici. Dopo la perdita della stanza occorre scegliere esplicitamente come continuare. |
| Lupi | `borgo.js` gestisce regole e recupero, `borgo-desk.js` i comandi e `village-music.js` i cinque brani. L’elenco nominativo e i tipi di ruolo abilitati entrano nel backup, le assegnazioni individuali e gli indizi restano nella sessione. |

## Limiti e manutenzione

- In caso di riavvio si può riprendere la partita da appunti privati. Il servizio Live non ripristina automaticamente ruoli, voti o cartelle. Salvare questi dati richiederebbe definire accesso e cancellazione.
- In `app.js` restano l’interfaccia dell’estrazione, gli effetti e il coordinamento di webcam, microfono e finale. Per separare queste parti servono ulteriori prove sulle interruzioni durante le riprese e sul rilascio dei dispositivi. Le prove automatiche verificano i flussi coperti e non garantiscono l’assenza di altri difetti.
- Prima della serata controllare sul portatile il volume reale dei brani, la leggibilità dei premi sul proiettore e il passaggio a narratore con telefoni sul Wi-Fi della sala.

## Come ripetere i controlli

Eseguire dalla radice con Node e l’ambiente Python del collaudo, incluso Chromium per le prove browser.

```sh
python scripts/build.py --sala
python -m unittest discover -s tests -p test_games.py -v
python -m unittest discover -s tests -p test_projection.py -v
python -m unittest discover -s tests -p test_pubblico.py -v
python -m unittest discover -s tests -p test_browser.py -k test_p0_desk_ -v
python -m unittest discover -s tests
python scripts/kit.py
```

La pipeline di GitHub Actions aggiunge i controlli Windows, Edge, la prova monitor, le esportazioni ZIP e una simulazione breve. Per accettare una versione da sala restano necessari un vero secondo schermo, una rete Wi-Fi con più dispositivi e una prova prolungata. Questa verifica riguarda la manutenibilità e la regressione funzionale. Non certifica l’assenza di difetti o vulnerabilità.
