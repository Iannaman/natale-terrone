# StageBrio · 11.8-beta.1

Il ramo di collaudo è `feature/regia-collaudo`. Il precedente ramo `feature/regia-impostazioni` attiva la pubblicazione su GitHub Pages. Prima di aggiornare, esporta il backup da **Serate** e conserva a parte le riprese.

Il backup usa un elenco esplicito di impostazioni della serata. I campi temporanei della regia e gli identificativi della webcam e del microfono restano fuori dal file. Dopo l’importazione controlla gli ingressi sul PC che userai in sala.

## Avvio della regia modulare

Nel kit estratto usa `STAGEBRIO.cmd` e un browser Chrome o Edge aggiornato. Il server locale fornisce i moduli della regia anche senza Internet. Aprire direttamente `index.html` dal disco può impedire il caricamento dei moduli. Per lo sviluppo consulta la [guida ai moduli](SVILUPPO.md#aggiungere-un-modulo).

Regia, Archivio e Sala usano moduli separati. Mantieni insieme i file dello stesso kit. Se un modulo di salvataggio non è disponibile dopo due tentativi, StageBrio interrompe l’apertura della serata prima di modificarla. Verifica di avere estratto lo ZIP completo e ricarica. In Sala puoi ancora controllare microfono e webcam senza scrivere file.

## Recuperare un video interrotto

Dopo un arresto imprevisto, riapri la stessa serata sullo stesso PC con lo stesso profilo del browser. In **Regia → Album della serata → Video interrotti** trovi gli eventuali frammenti. Scaricali, prova ad aprirli e verifica l’audio. Puoi usare **Rimuovi solo i frammenti** per liberare lo spazio senza toccare le riprese complete.

Il registratore chiede al browser un blocco di dati circa ogni secondo. Serve spazio locale e un browser con Web Locks. Un video incompleto può risultare illeggibile. La chiusura prima del primo blocco può lasciare l’album vuoto. Demo e collaudo SALA non usano il recupero progressivo. Con **Annulla** la regia scarta i frammenti della ripresa in corso.

I frammenti entrano nello ZIP dell’album con il prefisso `StageBrio-Parziale-`. Restano esclusi dal backup JSON, dalla verifica automatica su disco, dall’Instant Replay e dal montaggio finale. Mantieni il prefisso se li sposti nella cartella della serata.

## Prova del ramo giochi

In **Scene → Scegli giochi** oppure **Impostazioni → Scaletta e giochi** scegli i giochi della serata. Avanti salta i passaggi disattivati senza rimuoverli. La stessa scelta vale sul telecomando. Cambia scena o termina il turno per sbloccare un gioco in uso.

Dalla regia separata scegli **Scene → Metti in onda**. Il pannello del gioco si apre sotto **In onda**. Nei giochi a tempo usa il pulsante evidenziato per avviare il turno. Per tornare ai comandi usa **Comandi · nome del gioco** in alto oppure seleziona di nuovo la scena attiva e premi **Apri comandi del gioco**.

Se da Slideshow chiedi di passare a Giostra con la regia separata, il timer della scaletta si ferma mentre decidi. **Annulla** riprende il conto dal tempo rimasto. Durante un quiz usa **Fuori onda · Esc** per sospendere il turno e **Riprendi turno** per continuare con le risposte già registrate.

Se usi **Alt+B** durante gli effetti del sorteggio prima della scelta del nome, la regia annulla il lancio. Premi di nuovo **Alt+B** e riprova. Se il nome è già stato estratto, resta assegnato.

**Tombola** parte in modalità semplice. Seleziona **Smorfia napoletana** nelle impostazioni o durante la partita. La sala, il narratore e le cartelle Live mostrano numero, figura e nome. Il cambio non azzera cartelle, numeri o premi. Le 90 tavole usano associazioni popolari, con interpretazioni simboliche per alcune voci. Riferimenti per i nomi tradizionali [Lotto Italia](https://www.lotto-italia.it/lotto/smorfia) e [Giocomio](https://www.giocomio.it/lotto_it/smorfia_napoletana.php).

Con le cartelle di carta usa **Premi manuali**. Scrivi, se vuoi, il nome da mostrare al pubblico. Seleziona Ambo, Terno, Quaterna, Cinquina o Tombola dopo almeno 2, 3, 4, 5 o 15 numeri. Il premio riporta l’ultimo estratto e resta nella serata. Premi di nuovo e conferma per annullarlo. La tombola ferma le estrazioni. I premi digitali sono conteggiati separatamente. Se perdi la stanza, scegli se proseguire solo su carta o distribuire nuove cartelle.

**Lupi del Borgo** è una variante originale di deduzione sociale per 5–20 giocatori più un narratore. Separa la regia, manda la scena in onda e scegli come giocare.

- Imposta **Numero giocatori**, inserisci i nomi e premi **Salva giocatori**. Anche l’avvio salva la configurazione. Il proiettore mostra i posti. L’elenco resta nella serata e nel suo backup. Il modello riutilizzabile e la duplicazione della serata lo escludono.
- Puoi sostituire fino a tre paesani. Il **Veggente** scopre se un altro giocatore è un lupo. Il **Medium** apprende il ruolo del giocatore escluso dal consiglio. Il voto del **Sindaco** vale doppio. Gli indizi compaiono solo in **Solo narratore** e sul telefono del destinatario.
- **Musica delle fasi** alterna cinque motivi locali fra distribuzione, notte, discussione, consiglio e finale. Puoi disattivarla anche in partita o regolare il canale Musica nel mixer.
- Senza telefoni, numera i posti. Apri **Solo narratore** sul PC privato e comunica i ruoli individualmente. Raccogli le scelte in regia.
- Con i telefoni degli invitati, usa la stanza **Pubblico** di **LIVE.cmd**. Fai entrare tutti prima di distribuire i ruoli. Controlla i numeri indicati in regia. Giocano i primi posti online fino al numero scelto, in ordine crescente. Ogni telefono può scoprire il proprio ruolo. Gli ingressi tardivi assistono. Il telefono del DJ può richiamare la scena. La conduzione resta sul PC.
- Ogni notte i lupi indicano una vittima. Il custode protegge un posto, anche il proprio. Dopo la discussione il consiglio vota un altro giocatore. Vince la scelta con più voti. In caso di parità o di protezione nessuno esce. Il borgo vince eliminando i lupi, i lupi vincono raggiungendo almeno la parità. Si distribuiscono un custode, un lupo ogni quattro giocatori e i restanti paesani.
- I ruoli e i voti rimangono in memoria e non entrano nei backup. Evita di ricaricare la pagina principale. In caso di perdita della stanza puoi continuare senza telefoni e raccogliere nuovamente le scelte del turno. Dopo un riavvio, **Riprendi da appunti del narratore** permette di reinserire fase, turno, posti, ruoli e giocatori in gara. Occorrono appunti privati. Si riparte senza telefoni, indizi o voti precedenti.

Il telefono del conduttore mostra il comando di avvio del gioco selezionato quando è disponibile. I modelli di serata che richiedono un tema o un gioco assente nel kit rimangono salvati e tornano disponibili con una versione compatibile.

Per la manutenzione consulta la [verifica tecnica](DEBITO-TECNICO.md) e la [guida per aggiungere giochi e temi](SVILUPPO.md#estendere-giochi-e-temi).

## Prova di usabilità della regia

**Novità del kit Windows** · [Avvia e ferma il telefono dalla regia](#regia-e-telefono) con HTTPS oppure, su rete privata fidata, HTTP senza certificati.

Premi **R → Impostazioni** nella vista Semplificata o Avanzata. **Torna alla regia** riporta alla posizione precedente. La stessa finestra ricorda l’ultima categoria. La ricerca con **/** indica anche dove trovare la voce e quando è disponibile.

| Categoria | Cosa puoi preparare |
| --- | --- |
| Foto e video | Kiss Cam, video casuali, sfide, intervalli, preavvisi e messaggi |
| Slideshow e Giostra | Foto da mostrare, scorrimento, cornici, visualizzatore e meme |
| Audio e dispositivi | Volume, mixer, microfono, webcam e prestazioni |
| Titolo e grafica | Nome, logo, stile e posizione del titolo |
| Scaletta e giochi | Scene, passaggi, squadre, tornei e accesso dal telefono |
| Sorteggio | Presenze, regole, effetti e applausometro |
| Countdown e finale | Orario, annuncio, musica e luci |
| Serata e file | Destinazione delle riprese, album e backup |

Per impostare una foto automatica ogni tre minuti, vai in **Foto e video → Foto e Kiss Cam** e scegli **Ogni 3 min**. L’intervallo si può preparare con la casella deselezionata. Spuntala solo quando vuoi attivare gli scatti automatici in Slideshow o Giostra.

La regia separata conserva i comandi operativi e segnala le opzioni che richiedono la finestra principale. Durante una proiezione continua a usare il portatile con schermo esteso. Il telefono del conduttore ha cinque collegamenti rapidi. **Audio** porta ai controlli del volume. Le impostazioni della webcam restano sul PC.

## 11.8 Beta 1 · Arena Evolution

Avvia **LIVE.cmd**, premi **R → Separa regia** e usa **Scaletta e giochi**. In **Personalizza squadre** assegna nome, colore e simbolo ai tre gruppi. Le posizioni mantengono i punti anche dopo un cambio di nome. In **Pubblico → Assegna i posti alle squadre** puoi sostituire la rotazione automatica con una scelta per posto, valida nella stanza attuale. Durante un turno la composizione è bloccata.

- **Tornei**. Dai un nome al torneo e scegli almeno due discipline. Se vuoi, aggiungi alla scaletta un passo per gioco e la premiazione. Premi **Avvia torneo**. La sala continua a vedere la scena corrente. Dal prossimo turno contano tutti gli esiti confermati delle discipline scelte, anche fuori scaletta. **Chiudi torneo** fissa il risultato. Il podio generale continua a sommare i punti della serata.
- **Quiz lampo**. Prepara una domanda come nel Quiz. Nei 10 secondi disponibili il servizio accetta la prima risposta di ciascuna squadra. La prima risposta corretta in ordine di ricezione vale 2 punti. Le altre risposte corrette valgono 1. La latenza del Wi-Fi può incidere sull’ordine.
- **Indovina la canzone**. Inserisci tre titoli e scegli la soluzione. Usa la console DJ esterna oppure un file audio del PC. Premi **Conferma brano**, poi avvia il turno di 20 secondi. Il file locale parte dal primo secondo e rispetta il canale Musica. Il DJ aziona l’eventuale sorgente esterna. Stesse regole di maggioranza della Sfida. I file restano sul PC e vanno ricollegati a ogni riapertura.
- **Duello**. Sul PC scegli due squadre e descrivi la prova. Salva e avvia i 30 secondi. A tempo scaduto o dopo la chiusura anticipata scegli la squadra vincitrice dal PC o dal telefono del DJ. Un punto alla vincitrice, zero a entrambe in caso di parità. Premi **Mostra esito** per confermare.
- **Premiazione**. Mostra i vincitori della serata e il riepilogo dell’ultimo torneo, compresi i pari merito. Un torneo ancora aperto rimane in corso. Il voto e la tombola restano indipendenti dai punteggi.

Con **Mostra esito**, il Quiz lampo indica i punti appena guadagnati tra parentesi sul proiettore. Il telefono spiega il bonus velocità. Se il DJ sposta un posto dopo il risultato, l’invitato legge sia l’esito della squadra con cui ha giocato sia il gruppo del prossimo turno.

I nuovi giochi sono scene disponibili anche da scaletta e regia portatile. La preparazione dei contenuti, delle squadre e dei tornei resta sul PC. Il backup della serata conserva configurazione e risultati. I modelli riutilizzabili escludono nomi, assegnazioni, titoli dei brani e risultati.

## 11.7 Beta 1 · Accesso e rientro del pubblico

- Apri **LIVE.cmd** e usa **R → Separa regia → Pubblico → Apri stanza → Mostra invito in sala**. I telefoni devono raggiungere il PC sulla rete privata e riconoscere il certificato HTTPS. Il QR apre l’indirizzo. La pagina segnala se la stanza è aperta, in pausa, piena o chiusa ai nuovi ingressi. Inserisci il codice di sei cifre e premi **Partecipa**.
- Se il Wi-Fi cade, lascia aperta la scheda. Il telefono riprova e recupera dal server il turno, la risposta accettata, la squadra e la cartella aggiornata. **Riprova ora** anticipa il controllo. Nessun voto, applauso o brano viene reinviato automaticamente. Il tempo del turno continua a scorrere.
- Sul telefono personale puoi selezionare **Ricorda il posto** prima di entrare. Se chiudi la scheda, torna allo stesso indirizzo con lo stesso browser e profilo, inserisci di nuovo il codice pubblico e scegli **Riprendi il posto**. Funziona anche con gli ingressi chiusi o tutti i posti occupati. Se il QR è nascosto chiedi indirizzo e codice al conduttore. **Dimentica il posto su questo telefono** disattiva il rientro da una nuova scheda e mantiene attiva quella corrente.
- La regia indica quanti posti non si aggiornano da almeno 10 secondi. Una scheda in secondo piano può apparire assente. Se il collegamento tra regia e servizio locale si interrompe brevemente, la regia sospende le estrazioni e riprova. Lascia aperte le due finestre e la console. **Termina stanza**, la chiusura della regia, un riavvio del servizio o oltre 12 secondi senza aggiornamenti dal PC fanno scadere gli accessi, le cartelle e i premi. L’assenza del singolo telefono non chiude la stanza.
- Il recupero facoltativo usa un identificativo casuale nel browser per la sola stanza, valido al massimo otto ore. Il codice pubblico non viene memorizzato. La sessione resta nella scheda. Se il browser impedisce la memorizzazione, tieni aperta la scheda. Su un dispositivo condiviso lascia disattivata l’opzione e chiudi la scheda al termine.

## 11.6 Beta 1 · Arena

- Avvia **LIVE.cmd** e apri **R → Separa regia → Pubblico → Apri stanza**. Mostra l’invito prima dei giochi. Il posto di ciascun invitato determina la squadra a rotazione fra Verde, Blu e Arancio.
- Da **Scene** scegli **Sfida a squadre** o **Tombola**. Usa **Aggiungi in coda** per inserirle nella scaletta o **Metti in onda** per un cambio libero. La regia portatile può richiamare entrambe le scene, avviare le sfide ed estrarre i numeri.
- Per la sfida scegli una domanda del quiz e premi **Apri sfida**. Gli invitati hanno 20 secondi e una scelta definitiva. La risposta più votata in ciascuna squadra vale un punto se corretta. In caso di parità o assenza di voti la squadra si astiene. **Mostra esito** salva il turno e pubblica il risultato. **Podio** somma quiz, mimo e sfide. Il quiz classico e il voto mantengono le regole della 11.5.
- In Tombola attendi le cartelle, poi premi **Estrai numero**. I posti entrati prima del primo numero ricevono una cartella. I successivi sono spettatori. Ogni premio, dall’ambo alla tombola, va ai primi posti che lo raggiungono, compresi gli ex aequo. Le vincite sono indipendenti dal podio.
- Per una pausa passa a Slideshow e torna a Tombola nella stessa stanza. La serata conserva i numeri estratti. Le cartelle e i premi digitali restano solo in memoria fino alla chiusura della stanza. Se riapri dopo un’interruzione, prosegui su carta oppure scegli **Nuova partita** sul PC per distribuire nuove cartelle e azzerare il tabellone. Puoi usare il tabellone anche senza Live.
- Se la stanza termina prima del conteggio di una sfida, annulla quel turno dal PC e ripetilo con la nuova stanza. Per provare tutte le funzioni Live e Arena esegui la suite del pubblico indicata sotto.

## 11.5 Beta 1 · StageBrio Live

- Apri **LIVE.cmd**. Con Invio simuli gli invitati sullo stesso PC in finestre separate. Per telefoni reali scegli la rete privata della sala, indica il certificato PEM riconosciuto dai dispositivi e la chiave PEM tenuta fuori dal kit. Usa HTTPS sulla rete locale senza esporre le porte a Internet.
- In **R → Separa regia → Pubblico → Apri stanza** premi **Mostra invito in sala**. Su rete privata gli invitati inquadrano il QR e inseriscono le sei cifre. Il QR contiene solo l’indirizzo. La porta 8767 è per il pubblico. La regia del DJ conserva la porta 8768 e richiede otto cifre e approvazione dal PC. **TELEFONO.cmd** conserva la modalità solo DJ.
- Togli la spunta a **Ingressi aperti** per nascondere l’invito e bloccare i nuovi ingressi. Fino a 60 posti per stanza. Una scheda conserva il proprio posto alla ricarica. Usare più schede può occupare più posti. Non si verifica l’identità personale.
- Da **Scaletta e giochi** avvia Quiz o Voto. Il titolo lascia tempo per le istruzioni. Le opzioni arrivano quando apri il turno. La prima risposta per posto è definitiva. Il cambio alle foto sospende il turno. I conteggi per opzione arrivano solo con **Mostra esito**. I voti del pubblico rimangono separati dalle tre squadre. Il mimo resta riservato. Puoi personalizzare la domanda e le due opzioni dei voti successivi in Pubblico.
- Le reazioni sono aggregate in regia. Per proiettarle spunta **Mostra in Slideshow e Giostra**. Attiva a parte le **Richieste musicali**. Il testo arriva solo alla regia sul portatile. Mettere un brano in coda notifica il richiedente. Per riprodurlo usa la tua sorgente audio. Archivia libera il posto in coda. Blocca posto esclude quella sessione.
- **Buio** sospende le interazioni. **Termina stanza** o la chiusura della regia separata eliminano gli accessi, i voti individuali, le reazioni e le richieste dalla memoria del servizio. La cronologia ordinaria delle squadre conserva i turni confermati, compreso il testo dei sondaggi. Se la rete cade puoi proseguire con le squadre dal PC.

Il pilota storico resta indipendente. Per verificare Live dopo la build usa `python -m unittest discover -s tests -p test_pubblico.py -v`. Per acquisire le schermate dimostrative imposta `STAGEBRIO_LIVE_SHOTS=1` prima della prova. Gli indirizzi di esempio nelle schermate non vengono contattati. Il kit contiene la suite Live separata dalle 135 prove browser standard.

## 11.4 Beta 1 · Regia smartphone e anteprima remota

- Apri **R → Telefono** dal kit e associa il telefono del DJ nella regia separata. Il telefono dispone di accessi diretti a Monitor, Scene, Giochi, Riprese e Audio. In alto leggi la scena in onda, la prossima e il tempo del turno.
- In **Telefono → Condividi proiezione** sul PC scegli la **scheda StageBrio della sala**. Usa un browser che permetta di identificarla. La regia rifiuta il desktop, le finestre e le altre schede. L’anteprima è facoltativa e mostra anche le persone e le foto proiettate. Condividila solo con un operatore autorizzato.
- **Monitor** riceve immagini senza audio, 480 × 270, circa una o due al secondo. Ingrandisci, ruota il telefono o usa Nascondi per sospendere il trasferimento. Per terminare la condivisione usa **Interrompi anteprima** sul PC. Buio e interruzione della cattura richiedono una nuova condivisione. Revoca accesso termina anche i comandi.
- **Scene** prepara un cambio libero. **Scaletta** permette di scegliere un numero e confermarlo con In onda. La stella segnala i preferiti. Il punto di ripartenza di Avanti cambia solo con il passaggio numerato. Nomi privati e percorsi non entrano nella lista del telefono. Giostra, Sorteggio e Finale richiedono ancora il PC.
- Con **Passa a regia libera** sospendi la scaletta. Un turno aperto resta recuperabile con Riprendi turno. Il consenso sul PC per Foto, Video e Kiss Cam è separato dalla condivisione della proiezione.
- Per le immagini usa preferibilmente HTTPS sulla rete privata. Il servizio mantiene solo il fotogramma più recente in memoria e scarta le immagini scadute. Il monitor non registra file. In caso di ritardo segui le indicazioni testuali e verifica la sala prima del cambio.

Per ripetere la verifica con una vera scheda di esempio usa `python scripts/build.py --sala`, `python scripts/manuale.py` e, in una sessione grafica con Chromium installato da Playwright, `python scripts/manuale.py --monitor`. Su Linux senza schermo usa `xvfb-run -a`. Le immagini restano in `schermate`, fuori dal pacchetto.

## 11.3 Beta 1 · Conduzione e passaggi personalizzati

- In apertura il riquadro **StageBrio** offre Nuova serata, Riprendi serata, Prova dimostrativa e Verifica attrezzatura. Su uno schermo piccolo espandilo toccando il nome. Il tema storico e le scorciatoie precedenti rimangono disponibili.
- Nella regia separata la barra mostra **In onda** e **Prossima**. Foto, Video, Kiss Cam, Silenzio, Pausa auto e Buio rimangono a portata di mano. La pausa sospende le prossime attività, lasciando concludere quelle in corso. Buio può annullare una ripresa.
- Puoi usare **Passa a regia libera** anche con la scaletta nascosta. **Riprendi turno** conserva tempo e risposte. Apri **Avanzata** per i collegamenti alle sezioni e per modificare i passaggi.
- In **Scaletta e giochi → Modifica ordine e durate** scegli il numero e premi **Duplica** per inserire una copia subito dopo. Puoi usare un nome privato, selezionare un ingresso, un sottofondo e segnare il passaggio come preferito. In Slideshow e Giostra puoi anche cambiare cornice, visibilità del titolo e del logo in sala e scorrimento delle foto. Le riprese rimangono manuali in scaletta.
- Premi **Salva passaggio** e apri **Scene → Passaggi preferiti**. La scelta prepara solo l’anteprima. Conferma il numero per andare in onda. I cambi di stile valgono dal prossimo ingresso e lasciano intatte le impostazioni generali e quelle dei file registrati.
- I brani locali restano nella sessione sul PC. Dopo aver riaperto una serata, ricollega il file al passaggio, altrimenti quel sottofondo rimarrà silenzioso. Giostra, Sorteggio e Finale mantengono la loro gestione audio. I modelli riutilizzabili escludono nomi privati e brani locali.

## 11.2 Beta 1 · Scene, scaletta e giochi

- In **R → Scene** scegli la scheda da preparare. Con il desktop esteso usa **Separa regia** sul portatile prima di proiettare. Il pubblico continua a vedere la scena corrente finché premi **Metti in onda**. La miniatura è indicativa.
- **Aggiungi in coda** inserisce un passaggio senza cambiare la diretta. La scaletta accetta fino a venti passaggi e ammette ripetizioni. In **Scaletta e giochi** seleziona il numero, controlla **Anteprima** e premi **In onda · passo …** per proseguire da quella posizione. Una scena richiamata dal catalogo conserva il punto di partenza di **Avanti**.
- Nella vista avanzata modifica ordine, durata e domande. Zero secondi corrisponde al cambio manuale. Giostra, Sorteggio e Finale richiedono un passaggio manuale sul PC. Il sorteggio resta in attesa del comando del conduttore. Live Guest e Crowd Control portano ai rispettivi pannelli e richiedono un avvio esplicito.
- **Quiz, Voto e Mimo** hanno un titolo di attesa. Avvia il turno dal pannello dei giochi quando la sala è pronta. Per il quiz e il voto ci sono 20 secondi, per il mimo 30. Chiudi le risposte prima di mostrare l’esito. La parola del mimo rimane nella finestra separata.
- Sul telefono del DJ espandi **Scene · prepara un cambio**, scegli e conferma. Sono disponibili sette scene. Il PC conserva il controllo delle sorgenti e delle scene manuali. Durante un turno aperto usa la pausa foto oppure chiudi e rivela il risultato prima di cambiare gioco.
- Per riprodurre le schermate con dati dimostrativi usa Chromium con Playwright, poi esegui `python scripts/build.py --sala` e `python scripts/manuale.py`. I file PNG rimangono in `schermate`, fuori dalla distribuzione.

## Regia e telefono

1. Avvia il kit con **STAGEBRIO.cmd**. Premi **R → Telefono ↗** in Semplificata o Avanzata. Si apre la regia privata. Spostala sul portatile prima di mostrare i codici. Se è già aperta, usa **Telefono**. Puoi arrivarci anche da **Impostazioni → Scaletta e giochi → Collega telefono e anteprima**.
2. Scegli il collegamento. Sul Wi-Fi usa l’IPv4 del PC sulla rete del telefono. Se manca, seleziona **Inserisci IPv4**. Il servizio resta spento fino al tuo avvio.
3. Premi **Avvia e genera codice**. Il QR contiene solo l’indirizzo. Inquadralo o apri l’indirizzo sul telefono, inserisci le otto cifre entro due minuti e confronta le quattro cifre prima di confermare sul PC.
4. **Revoca accesso** scollega il telefono e lascia disponibile il servizio. **Ferma servizio** lo chiude e permette di cambiare collegamento senza riavviare StageBrio. La chiusura della regia privata termina anche il servizio avviato da qui.

| Collegamento | Quando usarlo |
|---|---|
| Wi-Fi privato · HTTPS | Predefinito. Il telefono deve riconoscere il certificato per l’IPv4 scelto. Colloca `cert.pem` e `key.pem` in `%USERPROFILE%\.stagebrio\certificati` sul PC. Proteggi la cartella. Per l’avvio dalla regia occorre una chiave leggibile senza richiesta di password. |
| Wi-Fi senza certificati · HTTP | Solo su hotspot personale o Wi-Fi privato fidato, separato dagli invitati. Seleziona esplicitamente la casella. Codici, comandi e immagini dell’anteprima viaggiano in chiaro e possono essere intercettati o alterati. Il PC resta in attesa di conferma. |
| Prova solo su questo PC | Apri l’indirizzo in una seconda finestra. Il servizio ascolta solo sul PC. |

Se il QR non si apre, verifica rete, indirizzo del portatile e isolamento dei dispositivi. La porta 8768 è riservata al telefono del conduttore. Non esporla su Internet. Il sito statico non avvia il servizio. Con **LIVE.cmd** e **TELEFONO.cmd** il pannello riconosce il servizio esistente. Per gli invitati resta separata la stanza HTTPS su **LIVE.cmd**.

- **Metti in pausa** sospende i prossimi automatismi e conserva gli intervalli. Le attività già iniziate continuano. Anche il DJ può chiedere la pausa dal telefono. Per interrompere la ripresa in corso usa i comandi sul PC.
- **Riattiva automatismi** sul PC riparte con intervalli interi dopo la pausa o l’uscita dalla scaletta. Controlla prima il riepilogo di Kiss Cam, video, sfide, Palco e Crowd. Puoi continuare a scattare manualmente in Slideshow e Giostra. **Disattiva tutto** cancella le selezioni automatiche.
- Le selezioni della webcam e la loro pausa seguono il salvataggio della serata. Palco e Crowd restano legati alla sessione della Giostra. Il passaggio al tabellone azzera il consenso per la ripresa della folla. Quando esci dalla Giostra vengono rimosse anche le relative code.

- **R → Semplificata** riduce i comandi alla conduzione. **Impostazioni** è sempre disponibile. **Avanzata** mostra anche mixer, contenuti, diagnostica e modifica della scaletta. Per tutte le opzioni usa la finestra principale prima di proiettare. La scelta resta nel browser.
- **Scatta foto · P** avvia il conto alla rovescia senza attività a tema. **C** resta Kiss Cam e **V** registra un video. In Slideshow e Giostra puoi usare la barra della regia. Dal quiz premi **Pausa e vai alle foto**, scatta e scegli **Riprendi turno**.
- **Nascondi scaletta** ripiega l’elenco. **Passa a regia libera** ferma i cambi e lascia in pausa gli automatismi configurati. In caso di conflitto con il finale controlla il countdown prima della diretta.
- **TELEFONO.cmd** avvia il kit con il telecomando facoltativo. Con Invio al posto dell’IP puoi provarlo nello stesso browser. Con questo avvio da riga di comando occorrono un IPv4 del PC e un certificato TLS valido per quell’indirizzo e riconosciuto dal telefono. Tieni la chiave privata fuori dalla distribuzione. Non esporre la porta 8768 su Internet.
- Usa il desktop esteso e tieni sul PC la finestra **Separa regia → Telefono**. Genera un codice, apri l’indirizzo sul telefono e inserisci le otto cifre entro due minuti. Conferma sul PC solo se le quattro cifre coincidono. Consenti le riprese separatamente dopo aver attivato la sessione webcam sul PC. Usa **Revoca accesso** per scollegare il telefono. Chiudendo la regia separata termina il collegamento.
- Dal telefono controlli Slideshow, foto successiva, avanzamento, quiz con risposte per le tre squadre, volume, silenzio, foto e video. Avvia Giostra e Finale sul portatile. Con Giostra attiva puoi cambiare effetto dal telefono.
- Il sito statico resta senza servizio LAN. Nel kit locale puoi avviarlo dalla regia. Il pilota per le squadre è indipendente. La configurazione è descritta anche in [LEGGIMI](collaudo/LEGGIMI.txt).

## 11.0 Beta 2 · Recupero

- Se un modulo di salvataggio non si carica, la regia riprova una sola volta prima di aprire l’evento. Se il problema persiste, verifica i file e ricarica. In SALA la prova di registrazione rimane disattivata finché il modulo non è disponibile.

- Se una seconda scheda ha modificato la serata, in **Serate → Apri copia di sicurezza** puoi riprendere le risposte locali senza sovrascrivere l’altra regia. In Arena chiudi la regia separata, torna alla schermata iniziale e apri Serate.
- Una scaletta illeggibile sospende i salvataggi. Scarica il backup originale e usa **Apri copia di sicurezza**. La copia mantiene tema, rubrica, indice delle riprese e sorteggio. In questo caso ripartono da zero scaletta, domande e punti. La cartella e le copie locali dei file restano sulla serata originale.
- **Libera file verificati** rilegge ogni file dalla cartella originale e confronta i byte. Le copie di file mancanti, diversi o non accessibili restano nell’album. Se il browser ha spazio, vengono salvate anche nel registro di recupero. Se leggi «Solo nella scheda», scarica il file prima di uscire.
- Il sito usa l’archivio del browser sul proprio indirizzo. L’avvio con il kit locale usa un archivio distinto. Per trasferire una serata importa il JSON, verifica la cartella delle riprese e ricontrolla i permessi.

## 11.0 Beta 1 · Stabilizzazione

- Apri **R → Diagnostica**. Controlla lo spazio stimato per il sito e il permesso di scrittura della cartella. La verifica si ripete ogni minuto e al ritorno sulla pagina. Se il browser segnala meno di 128 MiB disponibili e non hai scelto una cartella, le riprese automatiche della webcam restano in pausa. Libera spazio e premi **Ricontrolla spazio e permessi** oppure scegli una cartella. Verifica lo spazio del disco in Windows.
- **Alt+B** spegne anche gli ingressi attivati senza la sessione condivisa. Annulla la ripresa ancora in corso. Se il video è già terminato, attende i dati del registratore per salvarlo una sola volta.
- In **Arena**, i punti appaiono dopo la conferma del salvataggio. Se manca spazio, riprova **Mostra esito**. Se una seconda scheda ha modificato la serata, usa **Backup del turno** e ripristina il JSON come serata separata. Dopo una riapertura, usa **Riprendi tabellone** sul turno chiuso oppure **Riprendi turno** per quello in pausa.
- Il rapporto confronta i nomi delle prove con il piano effettivo. Il pilota per smartphone rimane escluso. Restano da effettuare le prove fisiche con SALA.cmd e la prova prolungata con NOTTE.cmd.

## Alpha 10 · Prima serata

1. Apri **Serate → Nuova serata**, scegli uno dei sei modelli, controlla il tema, inserisci nome e data. Natale Terrone mantiene le regole originali. Matrimonio, Serata DJ e Cena aziendale usano il tema neutro con scalette diverse.
2. In **R → Scaletta e giochi** modifica l’ordine e la durata in secondi. Zero lascia il cambio alla regia. Carica le foto della serata in Slideshow.
3. Premi **Separa regia e conduci** e tieni la regia sul portatile. Prova il quiz di cinque domande con tre squadre e cartelli A/B/C, il mimo o la scelta tra due attività. Raccogli le risposte dalla regia. Verifica il punteggio, salta una tappa e torna allo slideshow.
4. Salva un modello per riusare tema, impostazioni grafiche compatibili e scaletta su questo browser. I dati personali, i contenuti delle domande, le risposte e i punteggi restano nella serata di origine. Per conservare la partita usa il backup della serata.

### Prova separata di StageBrio Live

Nel repository, [pilot/LEGGIMI.txt](pilot/LEGGIMI.txt) spiega come simulare tre telefoni con **PILOTA.cmd**. Il pilota 02 aggiunge al sondaggio un quiz di cinque domande da 20 secondi, spareggio e podio. Il file JSON locale è facoltativo. La regia può passare ai cartelli per le risposte mancanti. La modalità per la rete privata richiede HTTPS. Il pilota rimane escluso dalla distribuzione e dal kit.

## Alpha 9.1 · Titoli e versione

Premi **R** per leggere la versione sotto **Regia**, anche nella finestra separata. Il numero compare anche in **Impostazioni**, nella scheda del browser e nella diagnostica JSON. Resta fuori dalla proiezione e dai file multimediali.

In **Titolo e logo**, gli stili per lettera appartengono al titolo. Ogni tema di testo conserva i propri caratteri e colori. Cambiando tema e tornando al precedente ritrovi le modifiche. **Biscotto natalizio** è una grafica fissa. **Ripristina stile** ripristina la selezione nel solo tema attivo. Il menu indica quando la selezione contiene caratteri diversi o usa uno stile del tema. Il timbro aggiuntivo ha un proprio stile. La foto mostrata subito dopo lo scatto contiene solo la grafica effettivamente salvata.

## Alpha 9 · Temi per serata

Apri **Serate → Nuova serata** e scegli un tema.

- **Festa neutra** è la scelta iniziale per i nuovi eventi. Estrai i presenti una volta sola e scarica l’ordine in PNG o TXT.
- **Compleanno** usa la stessa regola con grafica a candele, cornice Neon e annuncio «Arriva la torta!».
- **Natale Terrone** conserva la catena dei regali, l’albero, le musiche e lo sbusto. Resta la prima serata al primo avvio. I backup precedenti senza tema vengono aperti con queste regole.

Il tema accompagna la serata e le copie. Per cambiare tema crea una serata e importa l’elenco desiderato. Il nome è indipendente dal logo. Personalizza **Annuncio finale** da Slideshow o Giostra e prova il countdown. I testi di auguri si modificano nelle impostazioni.

Il telefono abbinato è riservato al conduttore. Per raccogliere le risposte degli invitati usa **LIVE.cmd** e il codice pubblico a sei cifre. Sul sito statico puoi condurre il Quiz con i capitani e assegnare i punti del Duello dal PC.

## Kit 11.8 Beta 1 · Regia e proiezione

- Premi **R** per aprire la regia. Scene, Videocamera e Automatismi sono raggruppati in alto. **S** apre Slideshow, **G** Giostra e **T** torna al sorteggio. **C**, **V** e **D** lanciano Kiss Cam, Video e Dance Cam. Con **Maiusc** gli stessi tasti attivano o disattivano rispettivamente Kiss Cam, video e sfide automatiche. **Alt + 0** ferma gli automatismi, inclusi Palco e Crowd. **?** mostra i tasti.
- In Giostra **Alt + 1–8** sceglie Star, Mani, Destra e sinistra, Night, Battimani, Ola, Freeze o Cuore. **Alt + K** sceglie a caso. La registrazione richiede la selezione esplicita di una modalità in Crowd Control.
- In **Palco PiP** apri una cartella dedicata e usa **Aggiungi cartella** per ampliarla. Ogni sottocartella forma una categoria. La prima categoria viene selezionata all’apertura. Il casuale usa tutti i risultati della categoria e della ricerca, anche oltre i 200 per pagina. Se cambi filtro, riattiva il casuale automatico quando sei pronto. Percorsi, file e ricerca rimangono nella scheda.
- Il formato dei meme si salva per serata. **Adatta** mostra tutto, **Riempi** copre la cornice mantenendo le proporzioni, **Originale 1:1** centra il contenuto senza ridimensionarlo. Gli ultimi due possono tagliare i bordi. La scelta vale anche per i video e lascia invariate le foto.
- Attiva la sessione prima dello spettacolo. Quando il browser segnala che un permesso già usato è tornato da autorizzare, la richiesta automatica si sospende. Riattiva gli ingressi da Regia. Il browser gestisce il consenso tra riavvii. Se la codifica JPEG non risponde per 5 secondi, l’app tenta la conversione dalla stessa immagine in memoria.

### Verifica sul portatile

Estrai il kit e apri **SALA.cmd** per la sola prova fisica. **COLLAUDO.cmd** esegue prima le verifiche simulate e le prove di carico.

- **Prova microfono e webcam** controlla il segnale degli ingressi predefiniti senza creare file.
- **Scegli cartella e registra la prova** verifica anche la scrittura in una cartella locale. Riprendi solo persone consenzienti. Parla per cinque secondi. StageBrio misura il microfono, scatta una foto e registra una clip senza audio con il passaggio da sfondo a centro. La prova rilegge i file, confronta i byte e controlla la decodifica prima di confermare gli esiti.
- I file StageBrio-Prova restano nella cartella scelta. Puoi eliminarli dopo la verifica. **Ferma** spegne gli ingressi. Se la scrittura era già iniziata controlla la cartella. Solo i risultati entrano nel TXT della sala.
- La pagina rilegge i permessi dopo il caricamento. Per verificare la persistenza dopo un vero riavvio del browser segui le indicazioni in pagina.

La sessione unica si può attivare anche prima di avviare Giostra o Slideshow. Il rifiuto della prova rapida sospende le richieste automatiche. Dopo uno scatto resta valida la cartella selezionata al momento della foto. In Crowd Control **Ferma e salva la clip** lascia proseguire il gioco e disattiva le riprese successive fino a una nuova scelta.

## Alpha 8.4 · Riprese, foto e giochi della folla

1. Apri **STAGEBRIO.cmd** dal kit. Usa lo stesso profilo del browser e l’indirizzo locale proposto.
2. In **Microfono e webcam** scegli gli ingressi. Premi **Attiva webcam e microfono per la serata** e concedi l’accesso. La sessione conserva le tracce attive in memoria e le riusa per le riprese, l’applausometro e la Giostra. Il pulsante di prova rapida invece spegne gli ingressi appena finito il controllo.
3. Premi **Cartella di salvataggio** e scegli una cartella della serata. Se la cartella già associata conserva i permessi di scrittura viene ricollegata all’apertura. Usa **Prova webcam → Salva scatto di prova**. Il pannello mostra la dimensione del JPEG e distingue la verifica su disco dalla copia in Album. Lo scatto di prova resta fuori dalla rotazione dello slideshow. Se manca la cartella o una scrittura fallisce, controlla Download e **R → Album della serata → Salva riprese in sospeso** nello stesso profilo e nella stessa serata.
4. Per il watermark apri **Titolo e logo**, scegli **Biscotto natalizio** e attiva **Titolo → Foto salvate**. Con Natale Terrone e anno 2026 viene usata la grafica originale in basso. Gli altri nomi mantengono il proprio testo. Il logo aggiuntivo ha regolazioni indipendenti.
5. In **Giostra → R → Crowd Control** scegli se registrare in background o mostrare anche la webcam al centro. Avvisa il pubblico. Quando appare **REC** è in corso una ripresa. Ogni gioco salva una clip dalla webcam, con il watermark video se abilitato. Puoi cambiare vista durante la ripresa. Disattiva la ripresa per chiudere la clip senza fermare il gioco, oppure premi Esc per chiudere entrambi. L’audio della Giostra è opzionale. Le scelte di registrazione si azzerano uscendo dalla Giostra.
6. Gli otto giochi hanno effetti distinti. Se è impostata la riduzione del movimento, gli sfondi restano statici. Le indicazioni ritmiche rimangono attive.

Puoi spegnere la sessione dalla regia. Anche Buio, la scheda nascosta, la chiusura della pagina e il cambio degli ingressi la terminano. La sessione non salva autorizzazioni e non riapre la webcam all’avvio. La condivisione di una finestra di Live Guest richiede sempre una scelta separata.

## Alpha 8.3 · Palco PiP e Crowd Control

Premi **R** e apri le schede della regia locale o separata. Puoi preparare le selezioni prima dell’ingresso in Giostra. I comandi vanno in onda solo nella Giostra.

- **Palco PiP → Cartella meme**. Scegli una cartella dedicata, separata da foto e riprese. Controlla la categoria prima della proiezione. Sono ammessi JPG, PNG, GIF animate, WebP, AVIF e video MP4, M4V, WebM e MOV secondo i codec del browser. Puoi anche scegliere singoli file. Per mantenere la selezione usa Aggiungi cartella.
- **Proietta selezione** mostra il file scelto nella cornice della Giostra. Se era nascosta ricompare solo per la durata del contenuto. **Alt + J** pesca subito un file casuale. Il video termina alla fine del file o alla durata massima. Per ascoltarlo abilita Audio video e regola Replay nel mixer. Un file illeggibile viene escluso dal casuale fino a una nuova selezione o una riproduzione riuscita.
- **Crowd Control** mostra le indicazioni a tutto schermo. Premi il nome del gioco o **Alt + K** per estrarre uno dei giochi spuntati. Star Mode invita ad alzare le torce, Night Mode a spegnerle. Gli altri giochi sono Mani in alto, Destra e sinistra, Battimani, Ola, Freeze e Cuore. I telefoni restano sotto il controllo degli invitati.
- Imposta **60–200 BPM** o premi ripetutamente **Batti il tempo**. Destra e sinistra cambia direzione ogni due battiti. L’indicatore a quattro tempi segue il valore impostato anche senza microfono.
- Attiva **Casuale automatico** separatamente nelle due schede. Scegli durata e pausa per ciascuna. Chiudi la regia locale per lasciare la proiezione libera, oppure usa la finestra separata. Se due attività sono pronte, parte prima quella in attesa da più tempo. Le scelte casuali evitano la ripetizione immediata quando ci sono alternative.
- **Esc** interrompe il contenuto o il gioco corrente. Un nuovo comando manuale sostituisce quello precedente. Le riprese e Live Guest hanno la precedenza. **Ferma automatismi** disattiva le rotazioni. Uscendo dalla Giostra, oscurando con **Alt + B** o nascondendo la scheda si disattivano entrambi gli automatismi del Palco e del pubblico.

La serata conserva durate, pause, BPM e scelta dei giochi. La cartella è una selezione locale temporanea. Al riavvio ricollegala e riattiva le opzioni audio e casuali desiderate. I file e i loro nomi restano fuori da album, esportazioni e backup di StageBrio. Prima della serata prova i video sul portatile e controlla che i testi siano leggibili dal fondo della sala.

## Alpha 8.2 · Cornici per Slideshow e Giostra

Apri **R → Foto, cornice e titolo**. Seleziona la scena prima della proiezione o cambia cornice sulla scena attiva con un clic. Le miniature sono disponibili anche nella regia separata. Il menu **Stile cornice** è presente nelle opzioni di ciascuna scena. La scelta riattiva la cornice e si salva per serata.

- **Cinema** per filmati e foto di gruppo in 16:9, **Neon** per serate DJ.
- **Istantanea** quadrata per feste, **Arco dorato** in 4:5 per cerimonie.
- **Verticale** in 9:16 per ritratti, **Minimal** in 4:3 per eventi aziendali.
- **Ampolla** resta la scelta iniziale e conserva il villaggio originale.

Usa **+ / −** per le dimensioni. Disattiva Cornice per la foto a schermo intero nello Slideshow o per il solo visualizzatore in Giostra. Il titolo resta indipendente. Live Guest conserva il formato scelto nella sua anteprima privata. Le cornici modificano la proiezione, senza essere impresse nei file acquisiti.

## Alpha 8 · Mixer e regia

Premi **R → Mixer audio** per regolare musica, effetti, replay, ospite e microfono delle registrazioni. Puoi cambiare brano con una dissolvenza fino a 5 secondi. Il volume ospite controlla solo l’audio acquisito dalla scheda. Il microfono dei video resta separato dalle casse.

In **Scene** scegli la scena e l’ingresso con taglio, dissolvenza o tendina. La miniatura è indicativa. Per Live Guest verifica la sorgente e il consenso nella regia separata prima di andare in onda.

- **Alt + U** silenzia le uscite di StageBrio. Ripeti per ripristinarle.
- **Alt + B** oscura la proiezione, silenzia StageBrio e scollega l’ospite. Ripeti per ripristinare la scena. L’ospite resta scollegato.
- I comandi agiscono nella finestra attiva di StageBrio. Una chiamata esterna o una ripresa già iniziata può continuare.

## Kit di collaudo

**Alpha 8.1 — avvio da sorgenti e kit.** Puoi scaricare il ramo develop con Code → Download ZIP, estrarre l'intero archivio e aprire `collaudo/COLLAUDO.cmd`. La distribuzione viene generata automaticamente; sul portatile serve Python 3.10–3.13 (consigliato 3.12), non Node.js né Git. In alternativa scarica l'artefatto `StageBrio-11.6-Beta1-Collaudo` da GitHub Actions, estrai lo ZIP interno, quindi avvia `COLLAUDO.cmd` nella radice del kit. Per generarlo come sviluppatore: `python scripts/kit.py` (richiede Node.js).

Prima di eseguire le prove puoi aprire `DIAGNOSTICA.cmd`: verifica struttura, build, integrità e disponibilità del browser senza installare pacchetti pip o aprire il browser. Consulta `Avvio.log` nella stessa directory. I codici di uscita sono 0 (preparazione OK), 2 (file/build), 3 (Python), 4 (dipendenze), 5 (prova/server). Su OneDrive seleziona **Conserva sempre su questo dispositivo** e attendi la sincronizzazione; ove necessario copia tutto in una cartella locale corta. I risultati restano accanto al launcher, in `Risultati`. Non inserire risorse personali nella distribuzione generata dai sorgenti; usa il selettore foto. Se RAPIDO riesce, si apre la prova guidata nello stesso sito locale di StageBrio. `SALA.cmd` avvia soltanto la seconda fase a server spento. La pagina di prova è inclusa solo nel kit.

Il rapporto associa i test ai 33 codici della checklist. 16 verifiche riguardano il software, 14 richiedono anche l'ambiente reale e 3 sono osservazioni umane. Le 12 prove di OSPITE sono incluse nelle 80 di RAPIDO, che comprendono anche otto verifiche del mixer e della regia. I test sintetici usano un profilo isolato e non certificano la finestra WhatsApp, l'acustica o i permessi del profilo abituale.

In sala autorizza gli ingressi predefiniti e parla per 5 secondi. Nessuna registrazione. Dopo la ricarica automatica chiudi il browser, riapri http://127.0.0.1:8110/sala.html nello stesso profilo e conferma il riavvio per rileggere i permessi. Completa i sette controlli con una chiamata di prova, le casse e il proiettore e scarica il TXT separato. Gli esiti restano nel browser fino alla cancellazione. Per proteggere la privacy interrompi la sorgente prima di chiudere WhatsApp.

## Alpha 7.1 · Regia e proiezione

- Premi **R → Foto e titolo**. Scegli la cartella o le singole foto della sessione. Puoi anche cercare “sorgente foto”. Slideshow e Giostra condividono l’album e ricordano separatamente visibilità dell’ampolla, titolo e posizione. Durante la proiezione modifichi la scena attiva. In Slideshow senza ampolla le foto sono rettangolari a tutto schermo.
- Il tema del titolo vale per la serata. **Personalizzato** ripristina gli stili dei singoli segmenti. Sono disponibili anche Biscotto, Ghiaccio, Oro da gala, Neon rosa e Tramonto.
- Il puntatore resta visibile. La spunta indica la scena attiva, il punto rosso una ripresa o diretta. I comandi rossi interrompono o azzerano. I comandi grigi sono indisponibili.
- Per un controllo breve apri **Microfono e webcam → Prova rapida dei permessi**. La prova rapida libera subito le tracce. Per ricordare la scelta, se disponibile, consenti l’accesso per il sito in un profilo normale, usando sempre lo stesso indirizzo locale. La condivisione richiede una nuova selezione per ogni collegamento.
- **Live Guest → Finestra separata · WhatsApp** suggerisce al browser di mostrare le finestre. Se la finestra staccata non compare o è nera, riaggancia la chiamata nella scheda. Scegli **Scheda o finestra**, poi **Isola video** e trascina sull’anteprima privata per escludere le chat. Se il contenuto cambia, il ritaglio resta fisso. Scollega con **Alt + X** prima di chiudere la chiamata.

## Alpha 7 · Live Guest

Live Guest permette di proiettare una scheda, una finestra o una webcam, anche virtuale, durante Slideshow e Giostra. Puoi mostrare una chiamata già aperta in WhatsApp Web o Desktop oppure una diretta che riesci a vedere su Instagram.com. Chiamata, accesso e microfono restano nell’app di origine. StageBrio non richiede credenziali social. Una finestra protetta potrebbe apparire nera. Per la prima prova usa Chrome o Edge aggiornato su PC, con due schermi **estesi**.

**Prima della diretta** verifica cosa vede il pubblico. La regia è una finestra separata, non può riconoscere fisicamente il proiettore. Se duplichi il monitor, il pubblico può vedere la regia. Tieni il selettore del browser e la finestra della chiamata sul portatile. Usa un profilo dedicato, disattiva le notifiche e ottieni il consenso dell’ospite. Usa soltanto contenuti che puoi proiettare.

1. Nel kit Windows estrai tutto e apri `STAGEBRIO.cmd`. Se usi la distribuzione web segui [le istruzioni per la copia locale](#provare-il-pacchetto-sul-pc). Con lo stesso browser e indirizzo puoi ritrovare serate già salvate. Prima delle prove esporta un backup.
2. Avvia Slideshow o Giostra. Con **R → Separa regia** porta la regia sul portatile e la scena sul secondo display. Apri **Live Guest** nella regia separata. In alternativa usa **Alt + L** nella finestra principale e seleziona **Apri regia con Live Guest**. Consenti il popup per questo sito se necessario.
3. Per WhatsApp o Instagram usa **Scheda o finestra → Seleziona sorgente** e scegli nel browser solo la chiamata o la diretta. Usa una finestra dedicata senza altre schede. Evita la proiezione e la regia. Per una webcam scegli prima l’ingresso in **Webcam e microfono**, poi usa **Webcam / OBS virtuale**. Il profilo iniziale richiede 720p a 30 fps. Il browser e il dispositivo determinano il risultato effettivo.
4. Regola il formato, lo zoom, la posizione e i quattro bordi nell’anteprima. Consigliamo l’ampolla per una persona, il 16:9 per un gruppo, il 9:16 per una diretta verticale. Per mantenere lo slideshow a vista scegli **Piccolo in basso**. Il formato **Schermo intero** occupa l’area della scena. Puoi aggiungere un nome temporaneo. **Immagine intera** mantiene il rettangolo ritagliato al 100% di zoom. La maschera circolare taglia sempre gli angoli.
5. Verifica anteprima e consenso, spunta la conferma e premi **Vai in onda**. Per cambiare l’inquadratura torna prima fuori onda e verifica di nuovo l’anteprima. La regia non registra il flusso ospite e non lo inserisce nell’album o nei backup.
6. **Prima di chiudere una chiamata o di cambiare il contenuto della scheda, disconnetti l’ospite**. Una chat, una schermata di fine chiamata o un commento possono prendere il posto del video senza interrompere la condivisione. Non è possibile riconoscere sempre questo passaggio. Il ritaglio da solo non tutela la riservatezza.

### Comandi Live Guest

| Tasto | Effetto |
| --- | --- |
| Alt + L | Apre il percorso Live Guest o torna al pannello della regia separata |
| Alt + Invio | Manda in onda dalla regia dopo la conferma |
| Esc | Toglie il video dalla sala e mantiene la sorgente in anteprima |
| Alt + X | Scollega la sorgente, libera le tracce e riattiva le riprese programmate |
| Alt + O | Cambia formato in anteprima |
| Alt + M | Commuta l’audio acquisito della scheda durante la diretta |

I comandi richiedono il focus su StageBrio. Il pulsante rosso **Stop** resta nella barra della regia mentre la sorgente è collegata. **Esc** e **Alt + X** non interrompono la chiamata esterna o l’audio riprodotto dall’app di origine.

**Audio.** Per impostazione iniziale la voce passa dalla chiamata. Se la scheda supporta l’audio condiviso, puoi richiederlo prima della selezione, autorizzarlo nel browser e abilitare **Riproduci audio in sala**. Evita di sommare le uscite. Prova prima il ritorno audio perché il browser può mantenere o sospendere la riproduzione locale. StageBrio scarta l’audio di finestre e webcam. L’opzione di sottofondo riduce la musica di StageBrio al 18% del volume impostato durante la diretta. La Giostra usa il suo ingresso microfonico per gli effetti.

**Interruzioni.** Riprese e cambio scena dalla regia sono sospesi dalla selezione fino alla disconnessione. Il countdown continua e lo sbusto ha la precedenza. Se la sorgente viene persa, ridimensionata o smette di produrre fotogrammi, il collegamento può interrompersi. Vale anche per una sorgente totalmente statica. Mantieni entrambe le finestre di StageBrio visibili. Dopo un'interruzione verifica la sorgente, selezionala di nuovo e ripeti il controllo privato.

**Collaudo.** Nel kit, `OSPITE.cmd` esegue dodici controlli con sorgenti simulate. `RAPIDO.cmd` include tutti e 135 i test, tre esportazioni ZIP e una serata breve. `NOTTE.cmd` esegue il percorso di otto ore. Prima della festa ripeti anche una chiamata e una diretta di prova con i dispositivi della sala.

## Alpha 6

StageBrio identifica il programma nella scheda, nella regia e nell’archivio. Il titolo proiettato, il logo e i nomi dei file continuano a dipendere dalla serata. Le chiavi di salvataggio rimangono invariate.

Apri **Regia → Diagnostica** per vedere il tempo di avvio, le dimensioni della pagina, la risoluzione della webcam durante la ripresa, i ritardi del timer e gli errori JavaScript. **Scarica diagnostica JSON** esporta misure e stati tecnici senza nomi, percorsi o immagini. Il numero di processori logici indica la capacità dichiarata dal browser. Il kit Windows misura il carico durante il collaudo.

Le 17 regolazioni rapide includono intervallo e scorrimento delle foto, inquadratura senza ritaglio, anteprima dello scatto, aggiunta all’album, scenografie webcam e schermo attivo. Sono disponibili anche nella finestra separata.

## Regia e ricerca delle opzioni

Premi **R** per aprire la regia e **/** per cercare un controllo. La ricerca è disponibile anche in **Impostazioni**. Digita ad esempio “durata video”, “soglia” o “prestazioni”. Scegli un risultato con il mouse o le frecce e premi Invio. Esc chiude prima i risultati. La ricerca non altera le impostazioni.

La regia mostra scena, anteprima, presenti, microfono, webcam, timer, prestazioni degli effetti e salvataggi. **Separa regia** mantiene i comandi sul portatile. Nelle **Regolazioni rapide** puoi modificare durata, profilo, qualità webcam, intervalli, audio nei video, specchio, suono countdown e lampo. Per le opzioni complete torna alla regia principale.

Leggi [lo studio su regia e prestazioni](REGIA.md) per i percorsi, le misure e i limiti delle prove.

## Provare il pacchetto sul PC

1. Apri [Actions](https://github.com/Iannaman/natale-terrone/actions), scegli l’ultima esecuzione riuscita di **Verifica e consegna sviluppo** su `develop` e scarica l’artefatto `natale-terrone-dev-…`. Estrai lo ZIP in una cartella dedicata.
2. Con Python 3 installato, apri un terminale nella cartella estratta che contiene `index.html`. In Windows esegui `py -m http.server 8110 --bind 127.0.0.1`. Su macOS o Linux usa `python3 -m http.server 8110 --bind 127.0.0.1`.
3. Apri [la copia locale](http://127.0.0.1:8110/) in Chrome o Edge. Tieni il terminale aperto. Per fermare il server premi Ctrl+C. La pagina e le risorse del pacchetto funzionano localmente. Tieni le riprese in una cartella esterna al sito.
4. Per ritrovare le serate usa lo stesso indirizzo, porta e profilo browser. Il sito su GitHub e la copia locale hanno archivi separati. Per trasferire una configurazione 10.10 usa **Impostazioni → Esporta serata** sul vecchio sito, poi **Impostazioni → Importa serata** nella copia locale. Nessuna autorizzazione alla webcam viene trasferita.

## Se il salvataggio si interrompe

**Sorteggio.** Prima di mostrare un nome, la regia salva il turno nel browser. Se compare **Estrazione in pausa**, libera spazio e premi **Riprova il salvataggio**. La scelta resta la stessa. Se la serata è stata modificata in un’altra scheda, scarica il backup del turno, verifica il JSON nei Download e riaprilo con **Serate → Ripristina backup** come evento separato. Non sovrascrivere l’altra sessione. In caso di chiusura durante l’animazione, riapri la stessa serata per vedere il risultato già registrato.

**Riprese.** Per le foto e i video completati fuori dalla demo, il programma prova a conservare una copia locale in attesa di conferma. Con una cartella selezionata confronta il contenuto del file scritto con la ripresa, poi aggiorna l’indice e rimuove la copia temporanea. Se la cartella non è accessibile o il disco è pieno, richiede un download e sospende le riprese automatiche. Puoi controllare l’avviso anche nella regia separata.

1. Riapri la stessa serata sullo stesso browser, profilo, indirizzo e porta. In **R → Album della serata** controlla le riprese in sospeso. Le copie recuperate dal browser restano fuori dalla proiezione automatica e dall’Instant Replay.
2. In Chrome o Edge, ricollega la cartella oppure usa **Cambia cartella** e premi **Salva riprese in sospeso**. Un file identico viene confermato senza riscriverlo. Se trovi un file diverso o incompleto con lo stesso nome, scegli una cartella vuota. Conserva entrambe le cartelle.
3. In alternativa scarica il singolo file o lo ZIP. I download richiedono un controllo manuale. **Libera file verificati** mantiene le riprese in sospeso. **Svuota album** elimina anche le copie di recupero della serata presenti nell’album, dopo conferma. I file già esportati restano sul disco.

**Limiti.** I dati locali possono occupare spazio e restare sul computer condiviso. Dopo la verifica rimuovili dall’album. Se lo spazio nel browser è esaurito, il download e la scheda aperta possono essere le sole copie. Il recupero dei video in corso riguarda solo i frammenti già scritti. La cancellazione dei dati del sito o la perdita del dispositivo può rendere il recupero impossibile. Per trasferire una serata conserva sia il backup JSON sia i file multimediali.

## Nome e logo dell’evento

Il nome scelto in **Serate** è il titolo dell’evento e determina il nome dei nuovi file. Puoi cambiarlo da **Serate → Modifica** oppure da **Impostazioni → Nome dell’evento**. Per le vecchie serate con due nomi diversi viene usato quello in Serate. Prima di aprirle nella nuova versione conserva un backup.

Apri **Titolo e logo** da Impostazioni, Slideshow, Giostra o Foto e video.

1. Seleziona una parola o alcune lettere nel campo sotto l’anteprima. Scegli carattere e colore e ripeti sulle altre parti. Con **Tutto** o senza selezione modifichi l’intero titolo. **Ripristina stile** agisce sulla selezione. I caratteri dipendono dai font disponibili sul computer di regia.
2. In **Logo aggiuntivo** puoi caricare un PNG trasparente (massimo 2 MB e 4096 × 4096 pixel), usare un testo libero o un timbro con nome e anno. Il logo ha impostazioni proprie. Per cancellare il file scegli **Immagine PNG → Rimuovi PNG** e premi **Applica**. Per nasconderlo basta togliere la spunta.
3. Ogni riga ha due caselle indipendenti, **Titolo** e **Logo**. Slideshow e Giostra regolano le rispettive proiezioni tra le riprese. Kiss Cam e Altre attività regolano la proiezione durante le riprese. Foto salvate e Video salvati agiscono sui nuovi file. Il titolo appare alla base dell’ampolla o in basso. Per le serate natalizie senza scelta esplicita di tema o stili rimane la grafica a biscotto nella foto di gruppo e sulle foto salvate.
4. Seleziona la destinazione, spunta **Logo**, poi trascinalo nell’anteprima o usa le frecce. Puoi regolare posizione, dimensione e opacità per ogni destinazione. Premi **Applica** per confermare oppure **Annulla** per scartare le modifiche.
5. Le impostazioni e i backup includono stili e PNG. Lo slideshow usa una copia in memoria senza marchio dei nuovi scatti della sessione. I file già salvati mantengono le scritte impresse. Prima di un evento prova la registrazione con logo sul computer di regia.

## Serate e recupero

Apri **Serate** sulla home o **R → Gestisci serate** nella regia principale dopo essere tornato all’albero. Attendi che siano terminate animazioni e riprese.

- **Nuova serata** crea una sessione indipendente con nome e data iniziale. La data guida l’anno grafico. La serata resta attiva fino a quando ne apri un’altra, anche dopo mezzanotte.
- **Duplica** copia partecipanti e impostazioni. Azzera turni e riprese, disattiva gli automatismi della webcam e il conto alla rovescia. Scegli una nuova cartella per ogni serata.
- **Archivia** nasconde una serata inattiva. Per renderla nuovamente disponibile seleziona **Archiviate → Ripristina**.
- **Scarica backup** conserva rubrica, ritratti, preferenze, ordine estratto, turno e indice dei file. **Ripristina backup** crea un nuovo evento. Il file JSON contiene informazioni personali. Copia a parte le cartelle live e slideshow, le musiche e le immagini degli ospiti aggiuntivi.
- **Recupera da live** apre l’Archivio. Seleziona `live` o la cartella che la contiene, verifica la data e scegli **Crea serata da questo album**. Il limite iniziale delle 12:00 assegna le ore del mattino alla sera prima. I file privi di orario leggibile restano separati. Le riprese da sole non permettono di risalire al sorteggio.
- **Album** cerca le riprese note attraverso il nome e la dimensione. Usa **Leggi cartella collegata** quando disponibile oppure seleziona manualmente la cartella. Per eventi con un indice già registrato, apri **Archivio libero** per esaminare anche eventuali file aggiuntivi.
- **Ricollega cartella** chiede nuovamente accesso alla cartella di salvataggio, quando il browser ne ha conservato il riferimento. Dopo il trasferimento su un altro computer scegli di nuovo **R → Cartella della serata**. Se una scrittura su disco fallisce controlla anche i Download.

Le modifiche sono salvate in IndexedDB. I turni vengono registrati durante il gioco. Un conflitto fra due schede blocca la sovrascrittura e mostra un avviso. In quel caso scarica un backup dalla scheda con le modifiche, scegli quale copia mantenere e riparti da una sola finestra principale. Usa **Separa regia** per il secondo schermo. La pulizia dei dati del browser può cancellare le serate.

Consulta [il piano di sviluppo e le prove](SVILUPPO.md) prima di intervenire sul codice.

## Archivio delle serate

Apri [Archivio](archivio.html) dalla pagina iniziale oppure da Regia → Serata e salvataggi → Archivio. Il lettore si apre in una scheda separata. Usalo alla fine della proiezione, perché se la scheda della festa passa in secondo piano le riprese si interrompono.

- Seleziona la cartella **live** o quella che la contiene. Le foto dei partecipanti e dello slideshow restano separate. Le riprese rimangono sul computer.
- Il lettore usa gli orari locali nei nomi delle riprese. La giornata cambia alle 12:00 per impostazione iniziale. Puoi regolare il limite. I file senza data riconosciuta hanno una voce dedicata.
- **Verifica lettura** controlla le foto e il primo fotogramma dei video. **Salva indice** esporta nomi, orari e preferiti in JSON. Conserva anche gli originali. Per ritrovarli riapri la stessa cartella e scegli **Apri indice**. L’indice è indipendente dalle impostazioni esportate dalla festa.
- In Slideshow e Giostra, **Effetti grafici delle attività sul proiettore** attiva le animazioni dedicate alle sette attività. In Freeze Dance la sfera si ferma al segnale IMMOBILI. La grafica resta sullo schermo e non viene impressa sui file. Con movimento ridotto i decori sono statici.

## Gran finale

1. Prima della festa premi **R → Cartella della serata** in Chrome o Edge sul PC. Scegli una cartella dedicata. È la stessa cartella di salvataggio di Giostra e Slideshow. Dopo un aggiornamento della pagina usa **Serate → Ricollega cartella** o selezionala di nuovo. La Regia mostra il nome della cartella attiva.
2. In **Impostazioni → Auguri finali** puoi cambiare il messaggio. Premi **R → Gran finale** per partire. La pagina rilegge foto e video locali della cartella, compresi Kiss Cam, scatti automatici e video già liberati dalla memoria. Sono escluse le sottocartelle e le immagini del solo slideshow. I file restano sul PC.
3. Il montaggio dura **45 secondi** dalla prima immagine, con stacchi netti, foto da circa 1,2 secondi e spezzoni muti da un punto casuale dei video, fino a 1,8 secondi. La base musicale resta continua se il suono è attivo. Con molti file entra una selezione casuale, con pochi il giro si ripete. Seguono **3 minuti di auguri**. **Esc** interrompe in qualsiasi momento.
4. Senza cartella vengono usate solo le riprese in memoria di questa scheda. Se il browser permette solo la selezione dei file, riseleziona la cartella subito prima del finale. I file non leggibili vengono saltati.

## Prova e ripresa del sorteggio

- Dalla schermata iniziale o da **Regia → Modalità demo**, scegli **Giro rapido · 3 amici** oppure **Prova con 20 amici**. La prova rapida parte con Scossa e arriva fino all’ultimo scambio. Puoi cambiare modalità nel menu. In demo lo storico si scarica solo su richiesta.
- Per uscire scegli **Regia → Esci dalla demo** o usa il pulsante nel riepilogo. La rubrica della festa resta intatta. Le impostazioni generali e le riprese della serata sono condivise, quindi disattiva le riprese automatiche se vuoi evitare scatti di prova.
- Per fare una pausa tra le estrazioni, premi **G** o scegli **Giostra**. Attendi che la pallina finisca di muoversi, conferma e avvia la scena. Con la Regia separata basta confermare sul portatile. Con **S** puoi passare allo Slideshow.
- Per tornare allo stesso turno premi **Torna all’albero**, **Esc** o **Riprendi sorteggio** in Regia e conferma. Se stavi usando l’applausometro, riattiva il microfono per riprendere la misurazione.
- Per ricominciare da zero torna all’albero e scegli **R → Azzera sorteggio → Continua → Azzera sorteggio**. Puoi annullare in entrambi i passaggi. Se vuoi conservare lo storico, scaricalo dal riepilogo prima di azzerare.

## Prima di proiettare

1. Avvia il pacchetto locale come indicato sopra e verifica di essere nella serata corretta.
2. In **Impostazioni** importa la serata o, se vieni dalla 10.5, vai in **Partecipanti → Importa elenco** per il vecchio JSON. Controlla presenze e omonimi. Se vuoi partire dalla regia, salva e chiudi l’elenco.
3. Premi **R → Webcam e microfono**. Concedi i permessi, prova il video e poi il microfono. Se il browser mostra solo il dispositivo predefinito, ripeti la selezione dopo aver concesso l’accesso. L’anteprima a specchio lascia i file nel verso originale. La sensibilità modifica gli effetti della Giostra. L’applausometro ha una soglia separata.
4. Parti dal profilo Bilanciato. I limiti dei visualizzatori sono 24, 30 o 60 fps. Il risultato dipende dal PC. Verifica nel pannello se il blocco della sospensione è attivo. Con alimentazione a batteria o scheda nascosta il sistema può rilasciarlo.
5. Avvisa gli ospiti, verifica chi desidera partecipare e scegli un’inquadratura adatta. Seleziona la cartella di salvataggio, quando disponibile. Prova uno scatto e un video breve. Apri i file sul PC per controllare immagine e audio. Se la webcam è bloccata dal browser, usa la versione HTTPS.
6. In Windows scegli **Win + P → Estendi**. Porta la finestra principale sul proiettore. Premi **R → Separa regia** e sposta la finestra più piccola sul portatile. Premi **F** nella finestra principale. Con uno schermo solo, R apre il pannello sopra la scena e sospende le riprese automatiche finché rimane aperto. Chiudi la regia separata per riattivare il pannello locale.

## Conto alla rovescia per lo sbusto

In **Slideshow** o **Giostra** attiva **Conto alla rovescia per lo sbusto**, scegli data e ora locali del PC e avvia. Puoi cambiare orario, brano ed effetto da **Altri comandi → Opzioni**. Usa **Prova sbusto tra 5 secondi** prima della serata e poi torna all’albero. La prova conserva l’orario impostato.

Il timer è unico. Passa con **S** o **G** e conferma la nuova scena. Anche se lasci il menu aperto, la proiezione precedente continua a controllare la scadenza. La regia mostra il tempo residuo. In Giostra il timer è visibile anche senza ampolla. Durante le riprese lascia spazio alle scritte della webcam ma continua a scorrere.

Allo zero si chiudono la scena e le eventuali riprese in corso, parte lo spettacolo dello sbusto e, con audio attivo, l’annuncio si ripete fino a **Torna all’albero**. Evita di avviare un video manuale a ridosso dello zero. La pagina non controlla il mixer esterno del DJ. Il sorteggio resta manuale e il timer non interviene mentre sei all’albero.

## Comandi

| Tasto | Azione |
| --- | --- |
| / | Cerca opzioni in Regia o Impostazioni |
| ? | Mostra o nasconde la guida ai comandi in regia |
| R | Apre o chiude la regia locale, oppure porta in primo piano la regia separata |
| F / H | Schermo intero / nascondi o mostra i comandi |
| G / S | Giostra / Slideshow. Durante il sorteggio conferma il cambio. Con regia separata la conferma apre la scena già configurata |
| C / D / V | Kiss Cam / Dance Cam / registrazione video durante Giostra o Slideshow |
| M | Pausa o ripresa del sottofondo. Nella Giostra il sottofondo è già sospeso |
| + / − | Dimensione dell’ampolla |
| Esc | Annulla la ripresa, chiude il replay o il pannello attivo. Dalla scena torna all’albero |
| Spazio | Azione del sorteggio. Per la neve tieni premuto, poi rilascia |

## Riprese e spettacolo

In **Giostra → Cam e sfide** scegli i giochi e modifica le frasi. Nello Slideshow apri prima **Scorrimento foto, Kiss Cam e video**. Durante la proiezione trovi **Intervalli e countdown** in Regia o in Altri comandi. Gli automatismi sono spenti all’inizio e condividono una pausa minima di 60 secondi configurabile. Le azioni manuali ignorano la pausa. Un errore di acquisizione rinvia il prossimo tentativo automatico di almeno un minuto. Premi **Ferma automatismi** per disattivarli.

- **Dance Cam** sceglie una sfida e registra per 10, 15, 20 o 30 secondi. Il video normale usa la stessa durata. In Giostra il microfono serve anche per gli effetti. Se manca, seleziona **Video senza audio**.
- **Kiss Cam**, **Bacio sotto il vischio**, **Brindisi Cam** e **Faccia da terrone** mostrano un invito e scattano una foto. **Freeze Dance** aggiunge il comando «IMMOBILI!» prima dello scatto. La cornice, gli avvisi e il timer sono in proiezione. Il logo su foto e filmati segue le due opzioni di salvataggio.
- **Instant Replay** riproduce l’ultimo video ancora nell’album.

## Salva prima di chiudere

- **Regia → Album della serata** mostra foto, video, dimensioni e stato. Se il browser ha richiesto un download, controlla il file sul disco. Quando si usa una cartella selezionata, il programma confronta il file dopo la scrittura, blocco per blocco. **Libera file verificati** rimuove dalla memoria solo le copie confermate su disco. Gli scatti rimossi escono dallo slideshow. Restano disponibili per il finale se presenti nella cartella selezionata.
- **Scarica tutto** crea uno ZIP delle riprese ancora in memoria, entro 4 GB. Salva periodicamente e controlla i download. Le riprese prive di copia locale o su disco si perdono alla chiusura o all’aggiornamento della pagina.
- **Impostazioni → Esporta serata** genera il JSON con nomi, foto dei partecipanti, presenze, messaggi, intervalli, grafica, effetti e preferenze. Non contiene il turno corrente, i file esterni, le riprese, i permessi o le periferiche specifiche del PC. Dopo l’importazione ricontrolla la data del timer. Mantieni privati JSON e riprese.
- Gli audio personali della cartella music sono facoltativi. I nomi sono in music/README.txt. Senza quei file funzionano il ritornello, la fanfara e la base dello sbusto inclusi.

## Sorteggio



Gioco per il sorteggio dei regali da 2 a 24 partecipanti. HTML, CSS e JavaScript senza dipendenze esterne. Il primo sorteggio decide chi comincia. A ogni turno chi riceve diventa il prossimo donatore. L’ultimo regala al primo.


## Controlli del gioco


- **Presenze**. Premi + dopo aver inserito i nomi e togli la spunta a chi manca. Sono necessari almeno due presenti. Gli assenti compaiono solo nella foto di gruppo, nelle palline al seguito della slitta.
- **Applausometro**. Apri le impostazioni e premi Prova microfono. Consenti l’accesso. Osserva il livello con la sala in silenzio e poi durante gli applausi. Imposta una soglia intermedia. Il valore iniziale è 65 su 100, su scala relativa. La prova non avvia il sorteggio. In partita scegli Applausometro e premi Attiva microfono. Un rumore abbastanza forte per circa 250 ms avvia una singola estrazione. Anche cori o urla contano. Il gioco silenzia il proprio sottofondo durante la misura, elabora il volume in locale e non registra. Sotto il neon alternato FATE RUMORE! e FATE BORDELLO! puoi sempre premere Estrai comunque, anche senza avviare il microfono. Per la sala è preferibile aprire il sito HTTPS con il microfono abilitato.
- **Neve**. Tieni premuto il pulsante o Spazio e rilascia per lanciare la palla. La carica modifica la traiettoria.
- **Show**. Il sottofondo passa al 18% del volume scelto per l’esibizione.
- **Doppietta**. Trovi le battute in Impostazioni → Battute dello scoiattolo. Inserisci una riga per frase e usa {nome} per nominare il giocatore. Prova il nuovo effetto sintetico con eco o carica una registrazione personale.
- **Karaoke**. In Impostazioni → Karaoke tra i regali attiva il pulsante. Premi Prova karaoke per ascoltare il ritornello incluso. Per un brano personale seleziona la base e un file LRC oppure incolla il testo. Un esempio di riga sincronizzata è `[00:12.50]La mia frase`. Per testi semplici lascia i secondi a zero e usa le frecce, oppure scegli un intervallo fisso. Durante la partita puoi scegliere Karaoke o proseguire normalmente. Spazio mette in pausa, Esc torna al regalo. Il karaoke non richiede microfono. Se ricarichi la pagina reinserisci i file personali e il testo del karaoke.

## Uso in sala

- Prova con 20 amici e attiva lo schermo intero. Il pulsante con i cursori apre le impostazioni.
- Inserisci i nomi separati da virgole o a capo. Usa + per confermare i nomi e la fotocamera per aggiungere le foto facoltative. Distingui gli omonimi con un’iniziale.
- Per la foto prima del sorteggio premi **Foto di gruppo** nel modulo. Durante la partita usa il cartello o la fotocamera. Aspetta circa due secondi senza muovere il mouse. Comandi e puntatore scompaiono. Scatta con il telefono o la fotocamera. Premi Esc o muovi il mouse e scegli **Torna al gioco**.
- Il puntatore può essere peperoncino, cannolo, pizza o standard. I dispositivi solo touch non mostrano un cursore.
- Scegli la musica di sottofondo e separatamente l’audio del regalo. Puoi importare più immagini degli ospiti. Le battute dello scoiattolo sono indipendenti dai commenti al regalo.
- Scossa, Doppietta, Spumante, Palla di neve, Show e Applausometro cambiano l’animazione. Il sorteggio resta casuale. Nella modalità Spumante trascina la bottiglia oppure premi Spazio più volte. In Show conferma dopo la prova.
- Per sincronizzare gli effetti con l’apertura del pacco disattiva l’avvio automatico e premi **Regalo aperto!** al momento giusto.
- Quando apri il riepilogo di una partita reale il gioco scarica un file PNG con il nome e l’anno della festa. Se il browser blocca il download, premi **Scarica PNG**. Usa **Elenco TXT** per la versione testuale. La freccia va da chi dona a chi riceve.

## Dati e file personali

I file personali vengono elaborati nel browser. Evita di aggiungerli al repository. Dopo il riavvio controlla cartella delle riprese, musica, webcam, microfono, slideshow e ospiti personalizzati. Prima di ogni aggiornamento salva il backup JSON e verifica i file su disco.
