# StageBrio · Stato del refactor

`feature/regia-collaudo` · Base verificata prima dell’estrazione [a3e1278e](https://github.com/Iannaman/natale-terrone/commit/a3e1278ea0f0ea20b7a6160be05cee3faeeead1c) · 2 gennaio 2027

## Obiettivo e stato

Ridurre l’accoppiamento fra finestra separata, comandi e interfaccia mantenendo la proiezione continua. Vedi [P0 della roadmap](ROADMAP.md) e [confini](ARCHITECTURE_MAP.md).

- **Completato** — in [director-session.js](director-session.js) `prepareDirectorDocument` prepara il documento, `copyDirectorBoard` copia i controlli e `attachDirectorGuest` inizializza il pulsante e collega Live Guest alla copia.
- **In corso** — isolamento della regia separata. In `detach` restano l’apertura della finestra, i collegamenti, l’assegnazione a `guest`, l’apertura condizionale con `withGuest` e la chiusura della console locale.
- **Da fare** — caratterizzare il recupero quando il browser blocca la finestra separata prima di intervenire sul ciclo di vita.

## Evidenze e limiti

- [Regressione della copia dei controlli](https://github.com/Iannaman/natale-terrone/actions/runs/53217875919) superata. [Regressione prima di isolare Live Guest](https://github.com/Iannaman/natale-terrone/actions/runs/53220037527) · 285 test coperti, 283 su Linux e due CMD nativi su Windows. Superati i 42 test `test_p0_desk_`. Controllare anche la CI della revisione che introduce `attachDirectorGuest` prima di proseguire.
- [Test della regia](tests/browser_director.py) · `test_p0_desk_guest_panel_only_opens_on_request` confronta separazione normale e apertura esplicita con ospite. Controlla stato del pulsante, visibilità del pannello, assenza di acquisizioni sulla pagina principale e continuità dello Slideshow. [Test dell’ospite](tests/browser_guest.py) · `test_guest_camera_and_director_close` verifica il rilascio della webcam simulata e il ritorno alla regia locale.
- Prima e dopo l’estrazione, simulati entrambi i percorsi verificando ordine, mixer e lettura delle sorgenti al momento dell’uso. Dopo l’estrazione superati sintassi, build con Sala, 52 test locali e generazione del kit.
- [Durata precedente](https://github.com/Iannaman/natale-terrone/actions/runs/53196477325) · 20 avvii e tre sessioni di 30 minuti con dispositivi simulati. Restano aperti volume reale, confronto della memoria a cicli equivalenti e otto ore sul portatile con `NOTTE.cmd`.

## Prossimo intervento unico

Aggiungere in `tests/browser_director.py` una prova di apertura bloccata e successivo tentativo riuscito durante lo Slideshow. Simulare una sola risposta nulla di `window.open` e ripristinare il comportamento reale. Sforzo consigliato **medio** per distinguere lo stato della console dal messaggio temporaneo.

## Rischi e criteri di chiusura

- [ ] Al primo tentativo la regia locale resta utilizzabile, senza classe `separateDirector` né interruzione della scena. Il monitor aggiorna `[data-status]` periodicamente, quindi evitare attese fisse.
- [ ] Al secondo tentativo si apre una sola finestra. Verificare scorciatoie e ritorno alla console locale alla chiusura.
- [ ] Lasciare invariato il codice applicativo. Verificare gruppo regia, regressione e kit secondo [AI_RULES.md](AI_RULES.md).
