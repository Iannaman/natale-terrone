# StageBrio · Stato del refactor

`feature/regia-collaudo` · Base verificata prima dell’estrazione [178b65ed](https://github.com/Iannaman/natale-terrone/commit/178b65ed510e4bfb6817dba0de2d8b2e3f34c497) · 1 gennaio 2027

## Obiettivo e stato

Ridurre l’accoppiamento fra finestra separata, comandi e interfaccia mantenendo la proiezione continua. Vedi [P0 della roadmap](ROADMAP.md) e [confini](ARCHITECTURE_MAP.md).

- **Completato** — sessioni di proiezione e sorteggio separate, gestione comune delle risorse e prove di riapertura e stili. In [director-session.js](director-session.js) la funzione privata `prepareDirectorDocument(doc,eventName)` prepara lingua, titolo e stili.
- **In corso** — isolamento progressivo della regia separata. Apertura, ciclo di vita, copia dei controlli e collegamenti restano in `detach`.
- **Da fare** — separare la preparazione della copia dei controlli dai collegamenti alla sessione.

## Evidenze e limiti

- [Regressione prima dell’estrazione](https://github.com/Iannaman/natale-terrone/actions/runs/53210596662) · 283 test coperti, 281 su Linux e due CMD nativi su Windows. Superati i 40 test `test_p0_desk_`. Verificare su Actions anche il commit che contiene l’estrazione prima di proseguire.
- [Prove della regia](tests/browser_director.py) · `test_p0_desk_detached_unreadable_stylesheet` simula un errore di accesso a `regiaCSS`. Controlla lingua, titolo, ordine, collegamento al foglio originale e copia di `guestCSS`. `test_p0_desk_reopen_detached_slideshow_quiet_shortcut` verifica tre riaperture, continuità dello Slideshow e doppio `Alt+U`. Il volume reale resta da provare.
- Dopo l’estrazione, confronto locale con la base su 16 combinazioni di fogli simulati leggibili, mancanti, vuoti o bloccati. Stesso risultato in tutti i casi. Superati sintassi, build con Sala, 52 test locali e generazione del kit.
- [Durata precedente](https://github.com/Iannaman/natale-terrone/actions/runs/53196477325) · 20 avvii e tre sessioni di 30 minuti con dispositivi simulati, profili 24/30/60 fps. Restano aperti il confronto della memoria a cicli equivalenti e le otto ore sul portatile con `NOTTE.cmd`.

## Prossimo intervento unico

In `director-session.js` isolare in una funzione privata la copia dei controlli di `detach`, da `doc.importNode(board,true)` fino all’azzeramento di `[data-status]`. Fermarsi prima di `wireDesk`. Sforzo consigliato **medio** per il rischio di esporre comandi locali nella finestra separata.

## Rischi e criteri di chiusura

Prima di estrarre verificare che la copia escluda `[data-act=pop]` e `[data-local]`, che istruzioni e stato siano corretti e che la console originale resti intatta. Se manca copertura diretta, caratterizzare prima il comportamento.

- [ ] Preservati ordine di inserimento, riferimenti alla console, `remoteScope`, `endDirector`, scorciatoie e gestione dell’ospite.
- [ ] Superati `test_p0_desk_settings_detached_private`, prove di riapertura e stili e `test_live_desk_resync_without_destroying_board` in [tests/test_pubblico.py](tests/test_pubblico.py).
- [ ] Build, regressione e kit superati secondo [AI_RULES.md](AI_RULES.md). Registrati revisione, risultati e limiti residui.
