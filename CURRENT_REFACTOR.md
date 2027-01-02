# StageBrio · Stato del refactor

`feature/regia-collaudo` · Base applicativa [561d129e](https://github.com/Iannaman/natale-terrone/commit/561d129ea5f8f6338100604030b13e9fe0ba863a) · 2 gennaio 2027

## Obiettivo e stato

Ridurre l’accoppiamento fra finestra separata, comandi e interfaccia mantenendo la proiezione continua. Vedi [P0 della roadmap](ROADMAP.md) e [confini](ARCHITECTURE_MAP.md).

- **Completato** — in [director-session.js](director-session.js) `prepareDirectorDocument` prepara il documento, `copyDirectorBoard` copia i controlli e `attachDirectorGuest` inizializza il pulsante e collega Live Guest alla copia.
- **Completato** — `openDirectorWindow(board)` apre la finestra in modo sincrono e segnala il blocco. Se il browser restituisce `null`, `detach` termina prima di assegnare `remote` e creare `remoteScope`.
- **In corso** — isolamento del ciclo di vita della finestra. La chiusura della sessione precedente resta prima della richiesta di apertura.
- **Aggiunto** — in [tests/browser_director.py](tests/browser_director.py) il test `test_p0_desk_popup_blocked_then_retry` simula un primo tentativo bloccato. Legge subito il messaggio, ripristina `window.open` e verifica il secondo tentativo reale, il doppio `Alt+U`, la continuità dello Slideshow e il ritorno alla console locale.

## Evidenze e limiti

- [Regressione prima dell’estrazione](https://github.com/Iannaman/natale-terrone/actions/runs/53224314936) · 286 test coperti, 284 su Linux e due CMD nativi su Windows. Superati i 43 test della regia. Prima del prossimo intervento verificare su Actions anche il commit che introduce `openDirectorWindow`.
- Il test simula il valore nullo restituito dal browser. La durata dell’avviso dipende dall’aggiornamento periodico di `[data-status]` e resta da valutare nell’uso reale.
- [Durata precedente](https://github.com/Iannaman/natale-terrone/actions/runs/53196477325) · 20 avvii e tre sessioni di 30 minuti con dispositivi simulati. Restano aperti volume reale, confronto della memoria a cicli equivalenti e otto ore sul portatile con `NOTTE.cmd`.

## Prossimo intervento unico

In `director-session.js` isolare la registrazione di `pagehide` e la creazione dell’ambito delle risorse della finestra. Conservare il riferimento alla finestra specifica nel gestore. Sforzo consigliato **medio** per il rischio di chiudere una sessione appena riaperta.

## Criteri di chiusura

- [ ] Verificare che un evento tardivo della vecchia finestra non chiuda quella attiva. Se manca copertura diretta, caratterizzare prima il comportamento.
- [ ] Preservare il controllo di identità in `endDirector`, la registrazione una sola volta e il rilascio delle scorciatoie con lo stesso ambito.
- [ ] Verificare blocco e nuovo tentativo, riaperture, Live Guest e Telefono. Eseguire build, regressione e kit secondo [AI_RULES.md](AI_RULES.md).
