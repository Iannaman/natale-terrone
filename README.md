# Natale Terrone 2026 · Torroni Fuori Sede

Gioco per il sorteggio dei regali da 2 a 24 partecipanti. HTML, CSS e JavaScript senza dipendenze esterne. Il primo sorteggio decide chi comincia. A ogni turno chi riceve diventa il prossimo donatore. L’ultimo regala al primo.

## Versione 10.2 · Comandi per la sala

- Regola **Ampolla foto** nello Slideshow e **Ampolla video** nella Giostra dal 45% al 100% dello spazio disponibile. I valori iniziali sono 90% e 65%. Le due misure si salvano separatamente nel browser. Il timer lascia spazio al titolo e al conto alla rovescia.
- Nella Giostra seleziona **Ampolla al centro** per tenerla visibile anche tra i video. Muovi il mouse per mostrare i pulsanti **−** e **+**. Durante la registrazione puoi ancora usare i tasti **−** e **+**. La scritta **LIVE RECORDING** appare solo sul proiettore nei 15 secondi della ripresa.
- La **nota musicale** accanto all’altoparlante mette in pausa o riprende solo il sottofondo. Nello Slideshow usa **Pausa musica**. La scheda ricorda la scelta anche dopo un aggiornamento. Effetti, annunci e audio dei regali restano disponibili. L’altoparlante controlla l’audio generale.
- Il sorteggio segnala i nomi vuoti o duplicati e dopo un aggiornamento nella stessa scheda riprende dal turno memorizzato. Esporta la lista in JSON prima di spostarti su un altro indirizzo, dispositivo o file HTML. Le riprese vanno salvate a parte prima di ricaricare.

## Versione 10 · Giostra musicale e Kiss Cam

Apri **Impostazioni → Nome dell’evento** e scrivi la parte che segue «Natale», fino a 24 caratteri. Il browser ricorda la scelta sul dispositivo. **Ripristina** rimette «Natale Terrone». Il nome cambia anche sull’ampolla, nello sbusto, nella foto di gruppo, sulla Kiss Cam e nei nomi dei file. L’anno resta 2026. La versione predefinita usa il logo di dolci originale. Per un altro nome viene disegnata una scritta a righe con i biscotti ai lati.

### Musica e visualizzatori

- Per la musica del DJ, apri **Giostra** dalla pagina iniziale, scegli lo stile e premi **Attiva microfono e avvia**. Il gioco sospende il proprio sottofondo e analizza la musica della sala senza rimandarla alle casse. Scegli **Ampolla** se vuoi il villaggio al centro. Con l’ampolla disattivata rimangono solo gli effetti. Muovi il puntatore per far riapparire i comandi.
- Per l’annuncio dei regali apri **Slideshow → Effetto dello sbusto** e usa **Prova sbusto tra 5 secondi**. Gli effetti seguono il brano dell’annuncio. Per sincronizzare un MP3 personale aprendo l’HTML dal disco, selezionalo con **Conto alla rovescia → Audio dello sbusto**. I brani letti direttamente dalla cartella locale possono essere riprodotti senza che il browser ne consenta l’analisi.
- Scegli fra **Luci di Natale**, **Corona di ghiaccio**, **Aurora boreale**, **Fiocco di neve** e **Tunnel stellare**. La rotazione automatica cambia effetto ogni 16 secondi. Puoi cambiare stile dal menu durante la proiezione o con la freccia destra quando il menu è chiuso. Lo strobo dello sbusto è facoltativo e parte disattivato.

### Foto e video sul portatile

1. Prima della festa apri il sito HTTPS in una scheda dedicata. Se la pagina incorporata non permette di usare i dispositivi, aprila direttamente nel browser. Avvisa gli ospiti prima delle riprese. Scegli **Cartella di salvataggio** se compare, altrimenti il gioco chiederà al browser di scaricare ogni file. Consenti i download multipli se richiesto. Verifica lo spazio libero e fai una prova manuale di entrambi i tipi sul portatile.
2. In **Giostra**, premi **Registra 15 s** o il tasto **C**. Il riquadro rotondo mostra l’anteprima. Il file conserva l’inquadratura completa della webcam per 15 secondi, senza cornice, in WebM o MP4 secondo il browser. L’audio della sala è incluso salvo disattivazione prima dell’avvio. Il microfono serve comunque ai visualizzatori.
3. Durante la proiezione delle foto premi **Kiss Cam** o **C**. La foto viene salvata in JPEG con il logo di dolci in basso. Per gli scatti casuali apri **Slideshow → Kiss Cam e salvataggio**. Per i video casuali usa la spunta nella **Giostra**.
4. Le riprese casuali sono disattivate in partenza. Puoi scegliere 1–2, 3–6 o 6–12 minuti. Ogni volta il gioco sorteggia una nuova attesa. La webcam si attiva per l’anteprima e la ripresa. Dopo il permesso parte un conto alla rovescia di 5 secondi. **Annulla** o **Esc** scarta la ripresa in corso. Il pulsante **Ferma** nella barra sospende le riprese casuali. Uscendo dalla modalità occorre abilitarle di nuovo.
5. Con **Torna all’albero** la proiezione termina e i dispositivi vengono rilasciati. Lo sbusto ha la precedenza sugli scatti. Passare a un’altra scheda annulla la ripresa in corso. Tornando alla Giostra il microfono riprende a seguire la musica.
6. Se un download è bloccato, apri **Riprese** nella barra o in **Impostazioni** e fai clic sul nome del file. I collegamenti durano fino alla chiusura o al ricaricamento della scheda. Controlla i file salvati prima di chiudere. Il gioco non invia le riprese a un server né le aggiunge all’album dello slideshow.

## Versione 9 · Elenco dei partecipanti

Apri **Inserisci partecipanti**. Dopo il primo salvataggio il pulsante diventa **Gestisci partecipanti** e indica quanti nomi sono memorizzati.

- Per partire dalle immagini, seleziona **Foto in blocco** e scegli insieme i file delle persone. Per esempio, `Danilo.jpg` e `Laura.png` creano due partecipanti. Se il nome esiste già, la foto viene associata a quella persona, rispettando la sua presenza. Gli spazi si possono scrivere con la barra bassa. Per gli omonimi usa anche l’iniziale del cognome.
- Per partire dai nomi, incollali separati da virgole o a capo e premi **+**. Fai clic sulla fotocamera o sul ritratto per caricare o sostituire la foto. Usa la piccola × sulla foto per toglierla. La × a destra elimina la persona, previa conferma.
- Correggi i nomi direttamente nelle righe, spunta le presenze o scegli **Tutti presenti**. Sono ammessi fino a 24 nominativi e servono almeno due presenti per iniziare. Per preparare la festa in anticipo scegli **Salva e chiudi**.
- A partita iniziata, prima della prossima estrazione, scegli l’icona delle due persone in alto e premi **Applica modifiche** oppure **Annulla**. Puoi aggiungere un ritardatario o escludere chi deve ancora uscire. Per i nomi già estratti si possono correggere nome e foto, mantenendo la persona nella catena. La modalità di prova con 20 amici non modifica l’elenco.
- I dati rimangono nel browser sullo stesso dispositivo e sito. Non vengono sincronizzati tra PC. La navigazione privata, la cancellazione dei dati o un cambio di indirizzo o percorso del file locale possono impedirne il recupero. Su un computer condiviso usa **Svuota** dopo aver terminato la partita ed esportato una copia.
- Per il PC della sala, premi **Esporta elenco** e conserva `Natale-Terrone-partecipanti.json`. Apri il gioco sull’altro PC e scegli **Importa elenco**. Il file contiene nomi, foto profilo ridimensionate e presenze, senza storico dei regali, slideshow o musica. Trattalo come un file privato. Se il browser segnala spazio insufficiente, esporta prima di uscire.

## Prima di iniziare

Il gioco parte in modalità **A sorpresa** salvo una scelta già salvata nella scheda. I presenti partecipano al sorteggio e compaiono sull’albero nella foto. Gli assenti compaiono sulla slitta con le stesse foto e gli stessi nomi inseriti nel modulo.

Metti i brani in `music/A NATALE CON IL MAIALE PUOI.mp3` e `music/e-bellissimo.mp3`. I due brani non sono inclusi. Il primo parte automaticamente o al primo clic e si ripete. Il secondo accompagna la festa del regalo. In assenza dei file il gioco continua con il ritornello incluso e una fanfara. Puoi scegliere i brani anche nelle impostazioni. Pubblica solo audio per cui hai i diritti.

## Proiezione e slideshow

1. Apri **Inserisci partecipanti** e aggiungi nomi, foto e presenze. Puoi aprire **Slideshow** direttamente da questo modulo, dalla pagina iniziale o prima di un’estrazione. Resta nella stessa scheda senza ricaricarla.
2. Premi **Scegli cartella** e seleziona la cartella locale `immagini`. Puoi anche scegliere singole foto. La selezione locale sostituisce le eventuali immagini online. Per le foto di gruppo orizzontali spunta **Mostra foto intere senza ritagli**. Ogni giro mescola le foto senza ripeterle fino a esaurimento.
3. Per il timer facoltativo imposta data e ora locali. Se lo sbusto è dopo mezzanotte scegli il giorno successivo. Metti `ora-dello-sbusto.mp3` nella cartella `music` oppure selezionalo nel pannello del timer. Anche questo MP3 va fornito a parte. Alla scadenza il sottofondo si ferma e l’annuncio si ripete con audio attivo. Se il brano manca, parte la base EDM inclusa.
4. Avvia la proiezione e scegli **Schermo intero**. Muovi il mouse per rivedere i comandi. Freccia destra cambia foto. **Torna all’albero** o Esc interrompe la proiezione e l’annuncio, senza avviare il sorteggio. Per ritrovare la lista iniziale riapri **Inserisci partecipanti**. Un turno già avviato resta in attesa.
5. Per la sala verifica prima l’audio e disattiva la sospensione automatica del computer.

### Caricamento automatico delle immagini online

Puoi inserire foto pubblicabili nella cartella `immagini` e scrivere in `immagini/index.json` un elenco come `["gruppo.jpg","festa 2025.png"]`. Usa i nomi esatti senza percorso. Su github.io, con elenco vuoto, il gioco prova anche a leggere i nomi dalla cartella del repository pubblico tramite GitHub. Se l’API non risponde usa il file JSON o **Scegli cartella**. Per l’HTML aperto con doppio clic usa **Scegli cartella**. Evita di pubblicare le foto private.

## Pubblicazione su GitHub Pages

1. Accedi a [GitHub](https://github.com/new) e crea un repository chiamato `natale-terrone`. Con GitHub Free scegli **Public**. La pagina e il codice saranno pubblici. Lascia vuote le opzioni di inizializzazione se usi Git.
2. Estrai lo ZIP sul computer. Nella pagina del repository vuoto seleziona **uploading an existing file**, oppure **Add file → Upload files** se il repository contiene già file.
3. Trascina il contenuto della cartella estratta. Nella radice del repository devono esserci `index.html`, `app.js`, `style.css`, `README.md` e le cartelle `music`, `immagini` e `assets` con i sei PNG e i tre MP3. Se il caricamento web ignora il file nascosto `.nojekyll`, puoi ometterlo per questo progetto. Non caricare lo ZIP come singolo file.
4. Conferma con **Commit changes** sul ramo `main`.
5. Apri **Settings → Pages → Build and deployment**. In **Source** scegli **Deploy from a branch**, poi **main**, **/(root)** e **Save**.
6. Controlla la scheda **Actions** e, a pubblicazione completata, apri **Settings → Pages → Visit site**. La pubblicazione può richiedere fino a dieci minuti.
7. Se l’account è Iannaman e il repository è natale-terrone, l’indirizzo previsto è [https://iannaman.github.io/natale-terrone/](https://iannaman.github.io/natale-terrone/). Per un altro account o repository cambia i due nomi.

### Alternativa con Git

Esegui questi comandi dalla cartella estratta, con il repository remoto vuoto già creato. Sostituisci Iannaman se usi un altro account. Dopo il push segui i punti 5 e 6.

```bash
git init -b main
git add index.html app.js style.css assets music immagini README.md .nojekyll
git commit -m "Natale Terrone 2026"
git remote add origin https://github.com/Iannaman/natale-terrone.git
git push -u origin main
```

Per aggiornare il sito, modifica i file sul ramo pubblicato e conferma un nuovo commit. Mantieni i riferimenti relativi alla cartella assets e rispetta maiuscole e minuscole. Se vedi una vecchia versione, verifica che il deploy sia terminato e aggiorna con Ctrl+F5 prima della festa.

## Impostazioni di gioco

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
- Quando apri il riepilogo finale il gioco scarica **Natale-Terrone-2026-regali.png**. Se il browser blocca il download, premi **Scarica PNG**. Usa **Elenco TXT** per la versione testuale. La freccia va da chi dona a chi riceve.

## Dati e file personali

Foto, nomi, musica e ospiti scelti nell’interfaccia sono elaborati nel browser. Non aggiungerli al repository pubblico. Ogni scheda gestisce la propria partita. Il gioco tenta di recuperare il turno tramite sessionStorage. Se ricarichi la pagina devi riselezionare i brani e gli ospiti personalizzati. Per la sala tieni anche il file HTML autonomo sul computer.

## Riferimenti

- [Creazione di un sito GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)
- [Configurazione della sorgente di pubblicazione](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)


## Versione 8

Per provare la scena EDM usa Slideshow → Prova sbusto tra 5 secondi. Il pulsante Torna all’albero interrompe la musica dello sbusto. Muovi il mouse per mostrare i comandi. Lo strobo è facoltativo e inizialmente disattivato. La base di riserva inclusa è assets/festa.mp3. Per il visualizzatore sincronizzato usa il sito oppure seleziona l’audio dal pannello del timer. Con l’HTML aperto da disco e un brano letto direttamente dalla cartella music, il browser può impedire l’analisi del brano. Per la sincronizzazione scegli il file dal pannello del timer.

In Impostazioni → Foto di gruppo · slitta e palline trovi due cursori separati. La dimensione effettiva si adatta allo spazio disponibile. La pagina precarica immagini e suoni. Il browser gestisce la conferma di aggiornamento dopo la prima interazione. Conserva una copia dei file locali.
