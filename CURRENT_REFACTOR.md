# StageBrio · Stato del refactor

`feature/regia-collaudo` · Base applicativa [1e8f70a6](https://github.com/Iannaman/natale-terrone/commit/1e8f70a6809bf0124b32f583e5736f288fad2137) · 2 gennaio 2027

## Obiettivo e stato

Ridurre l’accoppiamento fra finestra separata, comandi e interfaccia mantenendo la proiezione continua. Vedi [P0 della roadmap](ROADMAP.md) e [confini](ARCHITECTURE_MAP.md).

- **Completato** — in [director-session.js](director-session.js) `prepareDirectorDocument` prepara il documento, `copyDirectorBoard` copia i controlli e `attachDirectorGuest` inizializza il pulsante e collega Live Guest alla copia.
- **In corso** — isolamento della regia separata. In `detach` restano l’apertura della finestra, i collegamenti, l’assegnazione a `guest`, l’apertura condizionale con `withGuest` e la chiusura della console locale.
- **Aggiunto** — in [tests/browser_director.py](tests/browser_director.py) il test `test_p0_desk_popup_blocked_then_retry` simula un primo tentativo bloccato. Legge subito il messaggio, ripristina `window.open` e verifica il secondo tentativo reale, il doppio `Alt+U`, la continuità dello Slideshow e il ritorno alla console locale. Codice applicativo invariato.

## Evidenze e limiti

- [Regressione Live Guest](https://github.com/Iannaman/natale-terrone/actions/runs/53221809580) · 285 test coperti, 283 su Linux e due CMD nativi su Windows. Superati i 42 test della regia. Prima del prossimo intervento verificare su Actions anche il commit che aggiunge la prova del popup bloccato.
- Il test simula il valore nullo restituito dal browser. La durata dell’avviso dipende dall’aggiornamento periodico di `[data-status]` e resta da valutare nell’uso reale.
- [Durata precedente](https://github.com/Iannaman/natale-terrone/actions/runs/53196477325) · 20 avvii e tre sessioni di 30 minuti con dispositivi simulati. Restano aperti volume reale, confronto della memoria a cicli equivalenti e otto ore sul portatile con `NOTTE.cmd`.

## Prossimo intervento unico

In `director-session.js` isolare in una funzione privata la richiesta di apertura della finestra separata e il messaggio di blocco. Restituire la finestra o un valore nullo. Lasciare in `detach` il ritorno anticipato prima di assegnare `remote` o creare `remoteScope`. Sforzo consigliato **medio** per il rischio di lasciare una sessione attiva dopo un blocco.

## Criteri di chiusura

- [ ] Preservare l’apertura sincrona nel gesto dell’operatore, i parametri del popup e la chiusura della sessione precedente.
- [ ] Verificare blocco e nuovo tentativo, riaperture, scorciatoie, Live Guest e accesso dal pulsante Telefono.
- [ ] Verificare build, regressione e kit secondo [AI_RULES.md](AI_RULES.md).
