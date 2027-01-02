# StageBrio · Stato del refactor

`feature/regia-collaudo` · Base verificata [dd323de8](https://github.com/Iannaman/natale-terrone/commit/dd323de80a601837ca19f3f981f3b98eae75a5d3) · 2 gennaio 2027

## Obiettivo e stato

Isolare la gestione della finestra separata mantenendo continua la proiezione. Vedi [P0](ROADMAP.md) e [confini](ARCHITECTURE_MAP.md).

- **Completato** — in [director-session.js](director-session.js) sono isolate apertura e blocco, preparazione del documento, copia dei controlli, collegamento di Live Guest e creazione delle risorse della finestra.
- **In corso** — `createDirectorScope(win)` registra una sola volta `pagehide` sulla finestra specifica. La scorciatoia resta nello stesso ambito dopo `wireDesk`. `endDirector` ignora le vecchie finestre prima di liberare le risorse.
- **Da fare** — separare la disconnessione dei servizi della console dal ripristino della regia locale.

## Evidenze e limiti

- [Regressione prima dell’estrazione](https://github.com/Iannaman/natale-terrone/actions/runs/53229275695) · 287 test coperti, 285 su Linux e due CMD nativi su Windows. Superati i 44 test della regia. Verificare su Actions regressione e durata anche per il commit che introduce `createDirectorScope`.
- [Test della regia](tests/browser_director.py) · `test_p0_desk_late_pagehide_keeps_new_window_active` richiama il gestore della vecchia finestra dopo la riapertura. Controlla modalità separata, doppio Alt+U, continuità dello Slideshow e ritorno alla console locale.
- Dopo l’estrazione, 10.000 cicli locali simulati senza gestori residui. In otto ore virtuali, 1.440 cicli e 2.160 flussi rilasciati su 2.160. Superati 1.104 sorteggi simulati, 52 test locali, build con Sala e kit.
- Restano da verificare otto ore effettive sul portatile con `NOTTE.cmd`, memoria a cicli equivalenti, volume reale e leggibilità dell’avviso di popup bloccato.

## Prossimo intervento unico

In `director-session.js` isolare in una funzione privata di `createDirector` solo la chiusura del pubblico, l’arresto del telefono e lo scollegamento della scaletta da `remoteBoard`. Conservare l’ordine attuale in `endDirector`. Sforzo consigliato **medio** per il rischio di scollegare i servizi della finestra successiva.

## Criteri di chiusura

- [ ] Verificare prima e dopo chiusura con servizi attivi, riapertura e arrivo tardivo di `pagehide`. Caratterizzare prima eventuali casi scoperti.
- [ ] Preservare controllo di identità, rilascio risorse, cancellazione della scena pendente, distruzione dell’ospite e ritorno ai comandi locali.
- [ ] Verificare regressione, kit e durata secondo [AI_RULES.md](AI_RULES.md).
