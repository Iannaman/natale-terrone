# StageBrio · Stato del refactor

`feature/regia-collaudo` · Base funzionale verificata [29202b96](https://github.com/Iannaman/natale-terrone/commit/29202b968301abdcec5668a5829507cd5d2677c9) · 1 gennaio 2027

## Obiettivo e stato

Ridurre l’accoppiamento fra finestra separata, comandi e interfaccia mantenendo la proiezione continua. Vedi [P0 della roadmap](ROADMAP.md) e [confini](ARCHITECTURE_MAP.md).

- **Completato** — sessioni di proiezione e sorteggio separate, gestione comune delle risorse e test di riapertura della regia. Le guide operative sono nel repository.
- **In corso** — fase di isolamento della regia separata. Nessuna modifica applicativa in questo aggiornamento.
- **Da fare** — separare la preparazione del documento dal resto di `detach`.

## Evidenze sulla base funzionale

- [Test di riapertura](tests/browser_director.py) · `test_p0_desk_reopen_detached_slideshow_quiet_shortcut`. Tre chiusure e riaperture, nodo `#slidesView` originale visibile e nessuna mutazione di `hidden`. A ogni ciclo due `Alt+U` riportano `[data-quiet]` da `aria-pressed=false` a `true` e poi a `false`. Nessun errore JavaScript rilevato nelle finestre. Il volume reale resta da provare.
- [Regressione](https://github.com/Iannaman/natale-terrone/actions/runs/53196477351) · 282 test coperti, 280 su Linux e i due CMD nativi su Windows. Superati i 39 test `test_p0_desk_`. Le ripetizioni su Chromium ed Edge non si sommano al totale.
- [Durata](https://github.com/Iannaman/natale-terrone/actions/runs/53196477325) · 20 avvii e tre sessioni di 30 minuti con dispositivi simulati, profili 24/30/60 fps. Restano aperti il confronto della memoria a cicli equivalenti e le otto ore sul portatile con `NOTTE.cmd`.

## Prossimo intervento unico

In [director-session.js](director-session.js) estrarre in una funzione privata solo la preparazione di `win.document` dentro `detach`, da lingua e titolo fino alla copia degli stili. Fermarsi prima di `doc.importNode`.

Preservare `deskStyle`, l’ordine `regiaCSS` e `guestCSS` e il ricorso a `link` se le regole non sono leggibili. Lasciare intatti apertura, gestione del popup bloccato, `remoteScope`, collegamenti ai comandi, `endDirector`, esportazioni e catalogo.

## Rischi e criteri di chiusura

Il test `test_live_desk_resync_without_destroying_board` in [tests/test_pubblico.py](tests/test_pubblico.py) blocca un secondo download dei CSS. Manca una prova mirata del percorso con `cssRules` inaccessibili. Verificare quel caso prima e dopo l’estrazione. Se il comportamento iniziale è incerto, fermarsi e caratterizzarlo separatamente.

- [ ] Diff applicativo limitato alla funzione privata e alla sua chiamata. Stessi titolo, lingua, ordine e origine degli stili.
- [ ] Riapertura, scorciatoie e regia Live senza secondo download verificate prima e dopo.
- [ ] Build, regressione e kit superati secondo [AI_RULES.md](AI_RULES.md). Registrati revisione, risultati e limiti residui.
