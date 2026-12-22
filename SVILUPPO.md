# Percorso di sviluppo

## Come lavorare

- `main` ospita la versione pubblica su GitHub Pages. Non è una destinazione della pipeline di sviluppo.
- Parti da `develop` aggiornato e apri un ramo `feature/nome` o `fix/nome`. Invia la pull request verso **develop**. Accompagna le modifiche al comportamento con una prova ripetibile e aggiorna le istruzioni.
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
| event-store.js | Archivio IndexedDB, versioni, gestione conflitti, serializzazione, migrazione iniziale |
| mixer.js | Livelli di uscita, riduzione automatica del sottofondo, microfono delle registrazioni e transizioni |
| regia.js e regia.css | Ricerca condivisa, tasti rapidi e disposizione della console |
| media-jobs.js | Calcoli ZIP e confronto riprese in Web Worker, con alternativa a blocchi |
| scripts/bench_regia.py | Prova ripetibile del pannello e dello ZIP con dati sintetici, descritta in [REGIA.md](REGIA.md) |
| recovery.js | Copie locali delle riprese in sospeso, confronto dei file e gestione degli errori di scrittura |
| serate.js e serate.css | Gestione delle serate e controlli operatore |
| app.js | Gioco, regia, webcam, proiezione e collegamento allo stato della serata |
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

Il modulo `live-guest.js` vive nella sessione della regia separata. `app.js` collega lo stato alle scene, alla musica, alla pianificazione delle riprese e al countdown. `live-guest.css` usa lo stesso ritaglio in anteprima e in sala. Il modulo non richiede migrazioni e non scrive nella serata. Il progetto mantiene il formato dei backup di Alpha 6.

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
