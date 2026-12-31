# Percorso di sviluppo

## Come lavorare

- Prosegui il collaudo su `feature/regia-collaudo`. Un [deployment automatico di Pages](https://github.com/Iannaman/natale-terrone/actions/runs/52619731971) ha pubblicato il commit `2da03cb0` da `feature/regia-impostazioni`. Verifica la sorgente configurata in **Settings → Pages** prima di usare quel ramo. La pubblicazione gestita da GitHub è indipendente da `develop.yml`.
- Per una nuova attività parti dal ramo concordato e usa `feature/nome` o `fix/nome`. Accompagna le modifiche al comportamento con una prova ripetibile e aggiorna le istruzioni.
- [GitHub Actions](.github/workflows/develop.yml) verifica push su questi rami e pull request verso develop con permessi di sola lettura. Esegue i controlli JavaScript, prepara una distribuzione con elenco esplicito di file e prova in Chromium la cartella risultante.
- Dopo il successo di un push su `develop`, Actions consegna la cartella `dist` come artefatto identificato dal commit, disponibile per 14 giorni. Non usa segreti, non crea release, non scrive su Pages e non effettua merge automatici. La configurazione non impone protezioni sui branch.
- Per ripetere una prova usa l’artefatto dello stesso commit oppure ricostruiscilo dal codice. Prima di usare un’altra build conserva backup e cartelle. Non aprire un archivio di sviluppo con una versione precedente senza averne verificato la compatibilità.

## Riproduzione delle verifiche

Dalla radice del progetto con Python 3.12 e Node.js 22 o successivo, in un ambiente Python dedicato, esegui i comandi seguenti.

```sh
python -m pip install -r tests/requirements.txt
python -m playwright install chromium
python scripts/build.py
python -m unittest discover -s tests -v
python -m http.server 8110 --bind 127.0.0.1 --directory dist
```

Per usare un eseguibile Chromium già presente imposta `TEST_CHROMIUM` al suo percorso. Le prove usano un server temporaneo su interfaccia locale, profili isolati, nomi inventati e periferiche simulate. La cartella `dist` è ricreata a ogni build. Conserva i contenuti personali fuori dal progetto.

## Componenti

| File | Responsabilità |
| --- | --- |
| event-preferences.js | Campi trasferibili, lettura, migrazione e convalida delle preferenze della serata |
| event-store.js | Archivio IndexedDB, versioni, gestione conflitti, serializzazione, migrazione iniziale |
| mixer.js | Livelli di uscita, riduzione automatica del sottofondo, microfono delle registrazioni e transizioni |
| regia.js e regia.css | Ricerca condivisa, tasti rapidi e disposizione della console |
| media-jobs.js | Calcoli ZIP e confronto riprese in Web Worker, con alternativa a blocchi |
| scripts/bench_regia.py | Prova ripetibile del pannello e dello ZIP con dati sintetici, descritta in [REGIA.md](REGIA.md) |
| movie-recorder.js | Registratore condiviso e finalizzazione della clip una sola volta |
| recording-journal.js | Scritture ordinate, blocco per singola registrazione e lettura dei frammenti interrotti |
| capture-archive.js | Indice serata, conferma disco e criteri per il rilascio delle copie |
| capture-panel.js, album-export.js | Pannello Album, gestione della cartella e creazione dello ZIP |
| recovery.js | Copie locali delle riprese in sospeso, confronto dei file e gestione degli errori di scrittura |
| serate.js e serate.css | Gestione delle serate e controlli operatore |
| app.js | Apre la serata e collega le sessioni |
| draw-scene.js | Coordina estrazione, rubrica, scenografia, identità dell’evento, sottofondo e karaoke |
| projection-session.js | Collega le interfacce di regia, sorteggio e salvataggio alla proiezione |
| projection-controls.js, projection-frame.js, projection-assets.js | Conferme, cornici e precaricamento |
| projection-clock.js, projection-automation.js, camera-cues.js | Scadenza assoluta del finale, intervalli di ripresa e messaggi |
| draw-effects.js, draw-meter.js, draw-reveal.js | Interazione prima della scelta, applausometro e presentazione del risultato già registrato |
| draw-audio.js, draw-celebration.js, draw-layout.js, draw-pointer.js | Audio, personaggi, foto di gruppo, riepilogo e puntatore |
| session-resources.js, audio-input.js, hall-microphone.js | Rilascio delle risorse, richieste audio e collegamento della Giostra |
| camera-session.js | Gestisce preavviso, scatto, filmato, annullamento e salvataggi in corso |
| director-session.js | Collega regia locale, finestra separata, telefono e giochi |
| director-settings.js, director-status.js, director-keys.js | Separano impostazioni, stato dei comandi e scorciatoie |
| event-session.js | Ripristina la serata, applica le preferenze e collega l’archivio |
| runtime-services.js | Carica e verifica i servizi di salvataggio, con un solo nuovo tentativo per file |
| projection-state.js | Fornisce lo stato in sola lettura e le condizioni che bloccano i comandi |
| archive.js, collaudo/sala.js | Avviano Archivio e diagnostica con dipendenze esplicite |
| av-session.js, device-panel.js, applause-meter.js | Sessione audio e video, prova degli ingressi, soglia dell’applausometro |
| capture-schedule.js, capture-engine.js | Pianificazione automatica e acquisizione di foto e video |
| show-reel.js | Preparazione e rilascio dei media per replay e montaggio finale |
| visual-engine.js, visual-effects.js | Ciclo grafico e catalogo degli effetti per musica e microfono |
| theme-profiles.js, stage-themes.js | Temi, modelli di serata, regole grafiche e predefiniti |
| control-protocol.js, game-rules.js | Scene, motori dei giochi a turni, convalida e punteggi |
| show-desk.js, plan-panel.js | Coordinamento tra finestre, avanzamento ed editor della scaletta |
| board-session.js, round-panel.js | Ciclo dei tabelloni, preparazione dei turni e comandi di gioco |
| camera-games.js | Sfide webcam, scorciatoie, suggerimenti e rotazione automatica |
| evolution.js, tournament-panel.js | Regole di classifica e interfaccia per tornei e premiazioni |
| collaudo/runtime_catalog.py | Moduli, dipendenze e file autorizzati nella distribuzione |
| draw-session.js e draw-report.js | Elenco invitati, ripresa partita, conferma dell’estrazione e riepiloghi |
| scene-router.js | Cambio di proiezione e sospensione del timer della scaletta durante una conferma |
| projection-album.js | Coda condivisa fra proiezioni, immagini importate e ciclo di vita dei caricamenti |
| tests/test_projection.py | Prove con orologio controllato, errori di scrittura e caricamento asincrono delle foto |
| title.js | Selezione, formattazione e disegno del titolo su pagina e canvas |
| logo.js e logo.css | Editor del logo, validazione, anteprima e composizione per destinazione |
| cam-scene.js | Grafica delle attività webcam |
| archivio.html | Galleria locale, filtro temporale e recupero da cartella |
| scripts/build.py | Verifica delle risorse e assemblaggio dell’artefatto |
| tests/test_browser.py | Prove complete con Chromium |

## Tappe

| Versione | Obiettivo | Verifica per procedere |
| --- | --- | --- |
| 11.0 alpha | Salvataggio, recupero, duplicazione e album | Prove automatiche e ripristino su un secondo profilo |
| 11.0 stabile | Affidabilità in sala | Sessione di 8 ore, esaurimento spazio, revoca permessi, distacco webcam, arresto improvviso e verifica dei file |
| 11.5 | Configurazione guidata, diagnosi e accessibilità | Un organizzatore esterno avvia una festa di prova senza assistenza |
| 12 | Temi personalizzabili | Due temi distinti senza modifiche al motore |
| 13 | Distribuzione desktop | Prova di installazione, utilizzo offline e aggiornamento con ripristino |
| 14 | Portale invitati e telecomando | Prova con più dispositivi, controllo accessi e moderazione |
| 15 | Commercializzazione | Verifica delle licenze di grafica e musica, privacy, assistenza e pagamenti |

## Prove di recupero nella 11.0-alpha.4

Esegui `python -m unittest discover -s tests -k test_recovery -v` dopo la build. Il gruppo verifica la conferma del turno prima della rivelazione, la riapertura durante l’animazione, il recupero su un profilo pulito, la revoca dei permessi, il disco pieno simulato, i contenuti discordanti, la separazione fra serate, la pulizia delle copie e il distacco simulato della webcam.

Il database separato `nt-pending-captures` contiene le copie in sospeso per serata e nome file. Il backup JSON mantiene il formato precedente. Prima di tornare a un’altra versione recupera o esporta le copie in sospeso, che le versioni precedenti non mostrano.

## Collaudo in sala prima di una versione stabile

1. Esegui una prova su un portatile di riferimento, proiettore esteso, webcam USB e microfono reali. Registra modello, sistema, versione del browser e commit.
2. Crea una serata con 20 partecipanti, inclusi assenti. Verifica proiezione, audio, scatto, video e salvataggio. Confronta il file registrato con il relativo elemento dell’album.
3. Alterna Slideshow, Giostra, cam e gioco attraverso la mezzanotte. Lascia attiva la proiezione per otto ore. Registra periodicamente memoria, rallentamenti, errori e dimensioni delle riprese.
4. Su dati di prova scollega la webcam, revoca accesso alla cartella e riavvia il programma dopo un abbinamento. Controlla che la regia segnali il problema, che la copia salvata resti disponibile e che il gioco riprenda senza ripetere turni.
5. Concludi la catena, controlla il riepilogo, genera il Gran finale e verifica il backup in un profilo pulito. Riassocia una copia della cartella live e verifica il numero di file leggibili.
6. Registra l’esito di ogni passaggio. Per qualunque errore che causa perdita di dati mantieni la build in prova fino alla correzione e aggiungi un test di regressione.

## StageBrio Alpha 6

Con Python e Node.js esegui `python scripts/kit.py` dalla radice. Il pacchetto contiene solo la distribuzione verificata, le prove e i file espliciti di `collaudo`. La pipeline web continua a pubblicare solo la cartella dist. Apri AVVII.cmd per le 20 prove di apertura o RAPIDO.cmd per l'intero percorso breve. Ogni avvio usa un nuovo contesto nella stessa istanza del browser.

Le prove attendono lo stato `data-stage="ready"` della pagina principale, con limite di 30 secondi e segnalazione separata dello stato di errore. L'avvio comprende il ripristino della serata e il collegamento dei comandi. Immagini, album e recupero dei media possono completarsi in seguito. Il log iniziale resta disponibile anche se il secondo tentativo riesce.

## StageBrio Alpha 7

Il modulo `live-guest.js` vive nella sessione della regia separata. `director-session.js` collega lo stato alle scene, alla musica, alla pianificazione delle riprese e al countdown. `live-guest.css` usa lo stesso ritaglio in anteprima e in sala. Il modulo non richiede migrazioni e non scrive nella serata. Il progetto mantiene il formato dei backup di Alpha 6.

- Stato iniziale → richiesta → anteprima → in onda. Fuori onda conserva l’anteprima e revoca la conferma. La disconnessione rimuove il video, arresta anche le tracce audio e libera i timer. Una risposta tardiva del selettore viene scartata. Il browser può mantenere aperto il proprio selettore fino alla scelta o all’annullamento.
- L’anteprima e il monitor audio restano nella regia. Il video di sala viene creato da una traccia video senza audio. Lo stesso rettangolo di ritaglio limita le due immagini anche durante zoom e spostamento. Le modifiche all’inquadratura invalidano la conferma.
- La richiesta esclude desktop e audio di sistema. Una verifica successiva ammette solo superfici identificate come scheda o finestra. Capture Handle permette di rifiutare le schede StageBrio riconoscibili nello stesso ambiente. Non consente di riconoscere tutte le finestre o i cambi di contenuto. Nessuna analisi di account, titoli o messaggi.
- Le riprese rimangono escluse anche durante l’attesa del permesso e l’anteprima. Alla chiusura del collegamento il programma ricalcola la prossima scadenza. La soglia di video fermo è di 6,5 secondi, controllata ogni 750 ms. Un video scuro che continua a produrre fotogrammi può passare il controllo. L’operatore resta responsabile della messa in onda.

Dopo la build, per i soli test locali della funzione esegui `python -m unittest discover -s tests -k test_guest -v`. Per il kit esegui `python scripts/kit.py`. Il launcher `STAGEBRIO.cmd` serve solo `dist` su loopback, senza avviare le prove. `OSPITE.cmd` usa lo stesso esecutore di RAPIDO con il filtro per Live Guest. I test sintetici usano un video generato in memoria o la webcam fittizia di Chromium. La serata automatica alterna i formati a ogni ciclo con periferiche simulate. La modalità con dispositivi reali evita di creare un ospite aggiuntivo.

La prova aggiuntiva `tests/test_chromium_tab.py` è riservata al runner Linux di GitHub. Usa un desktop virtuale dedicato e un profilo Chromium temporaneo. L’unica scheda bersaglio è un segnale locale dal titolo casuale. Il test controlla la ricezione di fotogrammi tramite il browser e la rimozione dell’ospite quando la scheda viene chiusa.

### Verifica manuale prima di un evento

1. Con Windows e schermo esteso prova una chiamata dedicata, una diretta verticale e l’eventuale webcam virtuale. Usa contenuti di prova e verifica il proiettore dalla sala. Nessuna anteprima o finestra di selezione deve apparire sul secondo display.
2. Controlla l’uscita audio e il ritorno all’ospite con musica attiva. Prova con e senza audio di scheda. Interrompi da StageBrio prima di terminare la chiamata.
3. Prova Esc e Alt + X, revoca dal browser, finestra ridotta a icona, cambio risoluzione e distacco webcam. Controlla la ripresa degli automatismi e del volume, la continuità del countdown e l’assenza di fotogrammi ospite nell’album.
4. Esegui il collaudo di otto ore sul portatile di riferimento. Se un servizio cambia il proprio layout, ripeti il controllo dei bordi e della privacy prima dell’uso in sala.

## Estendere giochi e temi

I moduli fanno parte della distribuzione verificata. Un backup contiene identificatori e dati di serata. Nessun codice viene importato dal file dell’utente. Mantieni gli ID già distribuiti e conserva la durata storica dei turni. Per una variante con tempi o regole diversi assegna un ID nuovo.

### Un gioco con regole esistenti

Aggiungi una voce a `scenes` in `control-protocol.js`. Il contenuto dopo `window.StageProtocol = ` deve essere JSON valido. Questa voce dimostra una variante da dodici secondi.

```json
"rapido": {
  "name": "Quiz rapido", "engine": "question", "round": 12, "points": true,
  "start": "Apri domanda {n}", "phone": "Apri quiz rapido"
}
```

La variante compare nelle impostazioni di visibilità, in Scene, nella scaletta, nella ricerca, sul telefono del conduttore e nei tornei. `short`, `icon` (tracciato SVG) e `hint` personalizzano la tessera. Con `quick: true` i giochi locali senza giudice ricevono anche una scorciatoia nella regia libera.

| Motore | Configurazione | Ingresso |
| --- | --- | --- |
| `question` | `points: true` | Domande e tre risposte gestite dalla regia |
| `vote` | Ometti `points` | Due opzioni senza punteggio |
| `mime` | `points: true` | Una squadra e un suggerimento privato |
| `challenge`, `speed`, `song` | `points: true` e `live: true` | Stanza Live, prima risposta in `speed`, sorgente audio in `song` |
| `duel` | `points: true` | Due squadre e decisione del conduttore |

I motori collegati al pubblico trasmettono al massimo 20 secondi. Mimo e duello accettano fino a 3.600 secondi. Il campo `wire` in `game-rules.js` conserva il codice della meccanica accettata da Live, mentre `kind` nello storico identifica la variante. Il telecomando riceve l’ID di scena nel campo opzionale `scene`. Usa il servizio Python e la pagina della stessa build. Il servizio aggiornato accetta anche gli stati precedenti.

Una nuova meccanica richiede regole, interfaccia e prove dedicate. Per un tabellone registra un motore e una sessione in `board-session.js`. Esplicita il proprietario dei dati permanenti, le informazioni pubbliche, l’uscita e la disconnessione. `bingo` e `village` hanno ciascuno un solo stato per serata. Per nuovi messaggi di rete aggiorna anche validazione Python e pagina del pubblico. Le sfide della webcam si definiscono in `camera-games.js`. Le attività della rotazione mancanti nei vecchi backup vengono inizializzate disattivate.

### Un tema grafico

In `theme-profiles.js` aggiungi un elemento a `themes` seguendo il profilo `neutral`. Imposta un ID univoco, `rule: 'sequence'`, testi, cornice, colori esadecimali, tracciato `art`, eventuale `highlight`, due percorsi audio locali e la scaletta `steps` con ID separati da spazi. La regola `chain` è riservata al tema storico. Ogni tema genera il proprio modello iniziale. Per riusare un tema con un altro ordine aggiungi soltanto un elemento a `templates`. Registra eventuali nuovi file in `collaudo/runtime_catalog.py`.

### Verifica delle estensioni

La build con Node verifica chiavi duplicate del protocollo, motori, durate, profili, audio e riferimenti delle scalette. Il percorso locale senza Node esegue il controllo JSON e demanda il caricamento dei moduli al browser. Le prove in `tests/test_games.py` esercitano le varianti, i dati rifiutati, le copie e il ripristino. I casi `test_p0_desk_extension_theme_and_round` e `test_p0_desk_unavailable_model_kept_on_save` verificano l’interfaccia e la riapertura di una serata in un browser isolato.

## Alpha 9 · Contratti e limiti

Il commit 468dd98 è il riferimento di Alpha 8.4 R3. I nomi dei file di backup e i formati precedenti restano validi. `eventTheme` identifica il profilo nel record e nelle impostazioni. L’assenza del campo significa `natale`. I profili sono definiti in `theme-profiles.js` e convalidati in `stage-themes.js`. L’importazione respinge profili sconosciuti o incoerenti. Il nome della serata e il logo restano indipendenti. La duplicazione mantiene il tema e azzera sorteggio e indice delle riprese.

Il sorteggio storico conclude il giro tra ultimo e primo. Le nuove serate `neutral` e `birthday` usano l’ordine dei presenti, senza abbinamenti. Entrambe le regole registrano il risultato prima di mostrarlo. Il limite di 24 partecipanti riguarda il sorteggio.

### Arena Evolution 11.8

`evolution.js` valida il blocco opzionale `show.evo`. Le tre posizioni di squadra sono stabili. Un torneo seleziona le discipline e un intervallo della cronologia confermata, inclusivo all’inizio ed esclusivo alla fine. Un estremo finale nullo indica il torneo corrente. I punteggi si ricalcolano senza accumulare due volte lo stesso turno. Il modello pulito e le serate precedenti continuano a funzionare senza questo blocco.

`lampo` e `canzone` usano la stanza Live. Le assegnazioni di posto sono temporanee. Nel lampo il servizio serializza la prima risposta per squadra e trasmette l’ordine alla regia solo a turno chiuso. L’esito e il punteggio sono pubblicati dopo la scrittura confermata. Per il duello il verdetto esplicito precede la conferma. La scena `premi` è di sola lettura. Il brano locale passa dal mixer e viene rilasciato al termine del turno. Il canale del DJ riceve le etichette delle squadre e la coppia del duello, senza nomi dei file o soluzione.

Le prove `test_evolution_*` e `test_live_desk_evolution_*` in `tests/test_pubblico.py` coprono assegnazioni, concorrenza, risultati, backup, scaletta, audio sintetico e conduzione via telefono. Esegui lo stesso comando delle prove Live. La raccolta schermate include i file `evo-*.png`.

### Accesso Live 11.7

La richiesta pubblica `lobby` restituisce solo un identificativo casuale di stanza e lo stato degli ingressi. Il client genera un codice di recupero casuale da 128 bit per il tentativo di ingresso e lo invia con `room` e `receipt` in `join`. Il servizio verifica il codice pubblico anche per il rientro e riconosce le ripetizioni sotto il lock della stanza. La stessa coppia riutilizza il posto, anche dopo la chiusura degli ingressi. Buio, blocco e revoca prevalgono. Le richieste dei client precedenti senza i due campi rimangono valide.

Il browser conserva il token nella sessione della scheda e salva in modo persistente solo il recupero su richiesta esplicita, con scadenza massima di otto ore e controllo della stanza. I dati scaduti vengono scartati alla lettura. Il servizio dimentica le associazioni alla chiusura. Nessuna credenziale si trova nel QR o nelle esportazioni. Le perdite di rete comportano riletture dello stato, con ritardo progressivo fino a circa otto secondi. Gli invii non confermati non vengono ripetuti. Il termine del turno resta sul server.

La regia ritenta le sincronizzazioni interrotte, conserva il riferimento della stanza, nasconde l’invito e sospende le estrazioni fino alla risposta. Il rifiuto del servizio chiude la sessione. Restano valide le scadenze di 12 secondi senza sincronizzazioni della regia e otto ore complessive. I test in `tests/test_pubblico.py` simulano perdita della conferma, sospensione della rete, ricarica, rientro da nuova scheda, scadenza e revoca.

### Arena 11.6

Le scene `sfida` e `tombola` sono passaggi della scaletta a conduzione manuale, disponibili anche al DJ. Solo il PC può ricominciare la tombola, previa conferma. La stanza assegna una squadra ai posti a rotazione. Per la sfida il servizio calcola la risposta prevalente per squadra solo a turno chiuso. La regia congela il conteggio prima di confermare la scrittura del turno. Senza conteggio valido il turno può essere annullato. Ogni squadra può guadagnare al massimo un punto per sfida.

`arena.js` estrae da 1 a 90 senza reinserimento. `show.board` conserva identificativo e sequenza, esclusi dai modelli. `collaudo/arena.py` distribuisce cartelle 3 × 9 con cinque numeri per riga. I telefoni ricevono solo la cartella del proprio posto. Ogni premio viene assegnato alla prima estrazione utile ed è condiviso in caso di parità. Alla chiusura della stanza scadono cartelle e premi. Un tabellone già iniziato senza cartelle resta consultabile.

### StageBrio Live 11.5 e Arena

`LIVE.cmd` avvia il servizio del pubblico e quello del DJ su origini distinte. `collaudo/pubblico.py` accetta il controllo della stanza solo dal server locale. La pagina ospiti ha accesso unicamente alla propria sessione. La regia separata usa `audience.js` per sincronizzare il turno di `show-desk.js`, identificato al suo avvio. Il servizio applica la scadenza con orologio monotono. La pubblicazione delle risposte segue la conferma di salvataggio del turno delle squadre. Solo dopo aver confermato una sfida i telefoni ricevono le scelte e i punteggi delle tre squadre. Nomi degli eventi, password, flussi audiovisivi ed elenchi delle richieste sono esclusi dalla vista dei partecipanti.

Esegui le prove del pubblico con `python -m unittest discover -s tests -p test_pubblico.py -v`. Verifica anche l’invito con un dispositivo fisico nella rete della sala prima di un evento. Per riprodurre le schermate imposta `STAGEBRIO_LIVE_SHOTS=1` sullo stesso comando. La simulazione non contatta l’IP dimostrativo del QR.

### Prototipo storico della partecipazione

`participation.js` espone `StageParticipation.create(room, now)`. La regia mantiene in memoria un’istanza per apertura, con identificatore effimero distinto dall’ID della serata. Oscuramento e uscita mettono in pausa il turno. Mancano ancora il servizio di rete, l’accesso QR, il salvataggio dei turni attraverso un riavvio e l’interfaccia dei giochi.

- **Arena**, lato regia, registra posti e squadre, apre un turno con opzioni e durata, gestisce pausa, ripresa, scadenza, chiusura e pubblicazione. Con una risposta corretta assegna un punto alla squadra per ogni posto che ha indovinato. Senza risposta corretta pubblica un sondaggio. La classifica resta alla regia.
- **Live** riceve solo `submit(seat, message)` e `view()`. Un messaggio della versione 1 contiene esclusivamente `version`, `room`, `round`, `type` (answer) e `choice`. La prima risposta valida vale per tutto il turno. Una ritrasmissione uguale è idempotente. Il rientro può usare la vista corrente e lo stesso posto. I totali compaiono solo dopo `reveal`.
- **Trasporto futuro**. Autenticare la connessione e associare il posto dal lato del servizio. Non accettare identità dichiarate nel messaggio. Prima dell’apertura al pubblico occorrono limiti di frequenza e dimensione, scadenza delle sessioni e prove di rete. Il modulo non richiede microfono, webcam, album o accesso a Live Guest.

Le prove `test_theme_*` esercitano i tre profili, una ripresa di partita senza i campi Alpha 9, 60 posti virtuali, risposte estranee al turno e scadenza con orologio simulato. Actions prova anche il kit estratto con tre ZIP e una simulazione di 120 secondi.

## 11.0 Beta 1 · Regressioni obbligatorie

Ogni funzionalità nuova o modificata deve includere nello stesso sviluppo un test automatico ripetibile, con una verifica del risultato osservabile. Per i salvataggi e i permessi coprire anche il caso di errore e la ripresa. Ogni difetto corretto richiede una prova che lo riproduca. Le prove hardware restano distinte dalle simulazioni.

La suite del kit registra l’elenco selezionato in `piano-test.json` prima dell’esecuzione. Il rapporto verifica le singole identità e gli esiti. La CI verifica l’esclusione del pilota dalla distribuzione e la coerenza del numero di prove indicato dal kit. Le prove `test_p0_*` girano anche su Edge.

## Estendere la regia

Il punto di composizione è `app.js`. Passa ai moduli le funzioni che leggono lo stato aggiornato e le azioni consentite. Un modulo può essere provato in isolamento con un orologio o un dispositivo simulato. Il proprietario di una risorsa deve rilasciarla sia alla chiusura normale sia quando un’operazione termina in ritardo. Il replay prende in prestito un URL dell’archivio. Il montaggio genera e rilascia URL temporanei propri.

Le funzioni `createRoundController` e `createRemoteDirector` ricevono il catalogo con cui lavorano. La prova `test_round_variants_use_the_same_engine_without_merging_history` collega lo stesso codice a un catalogo alternativo, riproduce le varianti e verifica che risultati e comandi restino distinti.

### Prove di durata

Per il collaudo accelerato esegui `python -m unittest discover -s tests -p test_runtime.py -v`. Per isolare un errore puoi eseguire anche i due scenari con `node tests/draw_endurance.cjs` e `node tests/session_endurance.cjs`.

Per confrontare i profili a 24, 30 e 60 fps su Chromium, il ramo `feature/regia-collaudo` riconosce `[durata]` nel messaggio del commit. Il flusso estrae una copia del kit per ciascun profilo ed esegue una serata da 30 minuti con dispositivi simulati. Il log riporta consumo di memoria dei processi Chromium, tempi e frequenza degli effetti. I dati dei runner virtuali servono al confronto tra esecuzioni. Il collaudo include 20 avvii puliti e la suite Live Guest del kit, senza pubblicare artefatti. La prova in sala si esegue con `NOTTE.cmd` sul portatile di riferimento.

### Proprietà delle risorse

`app.js` apre un gestore per la pagina e assegna una sessione figlia a proiezione e sorteggio. Per una ripresa o un test dei dispositivi usa `resources.child()`. Registra subito le operazioni di pulizia con `defer`, gli ascoltatori con `listen`, le tracce di proprietà con `stream` e gli URL temporanei con `url`. I comandi restituiti da `timeout`, `frame` e `interval` annullano il lavoro anche se la callback è già in coda. La chiusura con `dispose()` è ripetibile e gestisce anche risorse arrivate dopo una cancellazione. Controlla `closed` dopo ogni attesa prima di modificare la scena.

La sospensione ferma le acquisizioni e i controlli in corso. Il ripristino da cache conserva i file della serata, riallinea il countdown e riattiva gli effetti visibili. Il sorteggio espone `pauseTurn()` per i passaggi e `interrupt()` per il buio. Dopo `commitDraw` il vincitore è fissato. Le operazioni di codifica e salvataggio già confermate devono terminare anche quando si chiude l’anteprima.

### Confini delle sessioni

`createProjection` restituisce tre interfacce immutabili, `desk`, `draw` ed `events`. Consegna a ogni destinatario solo quella che usa. La regia raggruppa i comandi in `scenes`, `automation`, `camera`, `media` e `devices`. Per la disponibilità immediata consulta `state`. Una transizione in attesa di conferma imposta `locked` anche quando `busy` è falso. Il monitor legge `readStatus()` una volta per aggiornamento. La diagnostica serializza soltanto le proprietà previste. Non passare l’intera lettura al telefono o ai log.

`createDirector` restituisce `projection` ed `events`. Durante l’avvio il riferimento alla regia può ancora mancare. Le richieste di aggiornamento risolvono il destinatario al momento della chiamata, così il cambio di finestra non lascia riferimenti obsoleti. I comandi di apertura, pausa e chiusura restano nella sessione proprietaria.

La creazione di un nuovo modulo non deve avviare dispositivi o modificare la pagina. Per una prova browser importa il servizio nella funzione passata a Playwright. Per accedere alla stessa istanza dei servizi multimediali usa `loadMedia()` da `runtime-services.js`. Le pagine mobili devono funzionare anche con il solo documento HTML restituito dal servizio locale.

### Aggiungere un modulo

1. Registra il file senza estensione in `MODULES` dentro `collaudo/runtime_catalog.py`. Esporta funzioni con `export function`, `export async function` o `export const`. Inizializza il DOM quando la sessione chiama la funzione. Gli ID della pagina si risolvono con `$` importato da `stage-tools.js`.
2. Importa dal modulo che utilizza la funzione. Usa una riga come `import { createKaraoke } from './karaoke.js'`. Il solo punto d’ingresso HTML della regia è `app.js`. La build verifica i nomi, i cicli e la raggiungibilità, poi genera una mappa con l’impronta di ogni file. Archivio e Sala hanno ingressi separati in `ENTRY_POINTS`. Riserva `ROOM_MODULES` alle dipendenze specifiche della diagnostica. Per una modifica condivisa verifica tutte le pagine interessate.
3. Isola la logica di dominio da pulsanti, archivi e finestre. Per una nuova operazione asincrona prova l’esito normale, l’annullamento e la risposta tardiva dopo un riavvio.
4. Esegui `python scripts/build.py --sala`, `python -m unittest discover -s tests -v` e `python scripts/kit.py`. Il pacchetto include soltanto i file autorizzati. Non aggiungere cartelle personali all’elenco.

### Aggiungere un effetto

Scrivi una funzione in `visual-effects.js` che disegna un fotogramma con il contesto canvas e i dati musicali ricevuti. Aggiungila al catalogo con un ID numerico positivo nuovo e stabile e i due nomi visualizzati. Il valore zero indica rotazione automatica. Conserva gli ID già salvati negli eventi. Il motore gestisce orologio, frequenza, movimento ridotto e risoluzione. Il test di catalogo prova tutte le funzioni in Giostra e durante l’annuncio.

### Assistenza e distribuzione

Nel rapporto diagnostico la proprietà `build` corrisponde a quella di `dist/build-manifest.json`. Identifica il contenuto web generato, inclusi gli asset. I soli cambi di launcher o test possono lasciare invariato questo valore. Per identificare lo ZIP completo registra anche il commit e l’impronta dell’archivio. I nomi e le date degli elementi ZIP sono deterministici a parità di input e strumenti. L’archivio precedente viene sostituito dopo la verifica della copia temporanea.

## Contratto di salvataggio delle riprese

1. Il registratore conserva i blocchi originali fino alla consegna finale. Se il chiamante fornisce il registro, ogni blocco non vuoto è anche accodato a IndexedDB. Una scrittura fallita interrompe solo la coda progressiva di quella clip.
2. Nell’archivio `nt-pending-captures` versione 1 lo store `pending` usa le chiavi `[idSerata, nome]` per le copie complete e `[[idSerata], idClip, sequenza]` per i frammenti. Il prefisso con array mantiene separati gli intervalli, anche se si apre una versione precedente. Un Web Lock per clip impedisce il recupero di una registrazione attiva. In assenza di Web Locks resta il salvataggio a fine ripresa.
3. La promozione elimina i frammenti e aggiunge il file completo nella stessa transazione. Un nome duplicato o una scrittura interrotta ripristina lo stato precedente. Se la copia locale fallisce, si tenta comunque il disco o il download.
4. La scrittura su disco richiede un confronto dei byte. Il registro viene ripulito solo dopo la conferma dell’indice. Un conflitto di revisione lascia la copia recuperabile. La cancellazione manuale richiede conferma.
5. Il recupero ricompone solo i blocchi contigui da zero. I frammenti non entrano nell’indice della serata e restano separati in Album. Durante il collaudo usare `test_recordings.py` e `test_p0_fragments` per simulare quota, concorrenza, perdita della scheda e annullamento della registrazione.

## Estendere le impostazioni

Aggiungi un controllo persistente in `event-preferences.js` al gruppo appropriato. Usa un ID univoco e aggiungi in `migrate` il valore previsto per le serate precedenti. Mantieni i campi usati per costruire le opzioni prima dei relativi selettori. Il collegamento avviene una sola volta, dopo la creazione dei controlli dinamici. Un riordino della console non deve cambiare i dati esportati.

Esegui `python -m unittest discover -s tests -p test_preferences.py -v` e i casi browser `test_p0_portable`. In caso di modifica del formato verifica anche il ripristino di vecchie serate, la copia di sicurezza e l’esportazione successiva a una modifica del titolo.
