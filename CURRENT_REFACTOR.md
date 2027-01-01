# StageBrio · Stato del refactor

`feature/regia-collaudo` · Base verificata prima dell’estrazione [f17c4752](https://github.com/Iannaman/natale-terrone/commit/f17c4752557f4499e7e748aa7e56f3b05275c41f) · 2 gennaio 2027

## Obiettivo e stato

Ridurre l’accoppiamento fra finestra separata, comandi e interfaccia mantenendo la proiezione continua. Vedi [P0 della roadmap](ROADMAP.md) e [confini](ARCHITECTURE_MAP.md).

- **Completato** — in [director-session.js](director-session.js) `prepareDirectorDocument` prepara lingua, titolo e stili. `copyDirectorBoard(doc,board)` importa la console, la inserisce nella finestra, esclude i comandi locali e aggiorna istruzioni e stato. Restituisce la copia prima di `wireDesk`.
- **In corso** — isolamento della regia separata. Apertura, ciclo di vita, collegamenti e attivazione dell’ospite restano in `detach`.
- **Da fare** — isolare il collegamento di Live Guest alla console separata.

## Evidenze e limiti

- [Regressione della preparazione del documento](https://github.com/Iannaman/natale-terrone/actions/runs/53212519323) superata. [Regressione prima di estrarre la copia](https://github.com/Iannaman/natale-terrone/actions/runs/53215795402) · 284 test coperti, 282 su Linux e due CMD nativi su Windows. Superati i 41 test `test_p0_desk_`. Controllare anche la CI della revisione che introduce `copyDirectorBoard` prima di proseguire.
- [Test della regia](tests/browser_director.py) · `test_p0_desk_detached_keeps_local_controls_in_original` verifica sulla copia l’assenza di `[data-act=pop]` e `[data-local]`, le istruzioni e lo stato vuoto. Controlla che i comandi originali restino nella console durante la separazione e dopo la riapertura locale. Restano coperte impostazioni, scorciatoie e gestione dei fogli di stile inaccessibili.
- Dopo l’estrazione, otto confronti locali simulati prima di `wireDesk` hanno confermato lo stesso ordine delle operazioni. Superati sintassi, build con Sala, 52 test locali e generazione del kit.
- [Durata precedente](https://github.com/Iannaman/natale-terrone/actions/runs/53196477325) · 20 avvii e tre sessioni di 30 minuti con dispositivi simulati. Restano aperti volume reale, confronto della memoria a cicli equivalenti e otto ore sul portatile con `NOTTE.cmd`.

## Prossimo intervento unico

In `director-session.js` estrarre in una funzione privata di `createDirector` solo la preparazione di `[data-guest-open]` e la chiamata a `LiveGuest.attach`. Lasciare in `detach` l’assegnazione a `guest`, la successiva apertura condizionale con `withGuest` e la chiusura della console locale. Sforzo consigliato **medio** per il rischio di aprire l’anteprima nel momento sbagliato.

## Rischi e criteri di chiusura

- [ ] Verificare prima e dopo l’apertura normale e quella con ospite. Preservare l’ordine dei collegamenti e la lettura delle sorgenti audio e video al momento dell’uso.
- [ ] Nessuna nuova acquisizione all’apertura normale. In chiusura la traccia della webcam termina e la proiezione continua. Verificare `test_guest_camera_and_director_close` in [tests/browser_guest.py](tests/browser_guest.py) e le prove di riapertura della regia.
- [ ] Conservare `remoteScope`, `endDirector`, scorciatoie e configurazione del mixer. Verificare build, regressione e kit secondo [AI_RULES.md](AI_RULES.md).
