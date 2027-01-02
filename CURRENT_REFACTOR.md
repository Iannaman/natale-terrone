# StageBrio · Stato del refactor

`feature/regia-collaudo` · Base verificata [03c801b4](https://github.com/Iannaman/natale-terrone/commit/03c801b47affe49a6f21b301b98582a29db4e8c5) · 2 gennaio 2027

## Obiettivo e stato

Isolare la gestione della finestra separata mantenendo continua la proiezione. Vedi [P0](ROADMAP.md) e [confini](ARCHITECTURE_MAP.md).

- **Completato** — [director-session.js](director-session.js) separa apertura, documento, copia dei controlli, collegamento di Live Guest, risorse e disconnessione dei servizi.
- **Chiusura** — `endDirector` ignora le vecchie finestre e rilascia le risorse. `disconnectDirectorServices` richiede in ordine chiusura del pubblico, arresto del telefono e scollegamento della scaletta. Le risposte di rete restano asincrone. Seguono cancellazione della scena pendente, distruzione dell’ospite e ritorno ai comandi locali.
- **Da fare** — misurare la memoria a parità di scena prima di intervenire sulle prestazioni. La separazione dei comandi dall’interfaccia resta in P0.

## Evidenze e limiti

- [Regressione prima dell’estrazione](https://github.com/Iannaman/natale-terrone/actions/runs/53273873856) · 288 test coperti, 286 su Linux e due CMD nativi su Windows. Verificare su Actions regressione e durata anche per il commit che introduce `disconnectDirectorServices`.
- [Test Live](tests/test_pubblico.py) · `test_live_desk_close_releases_services_and_allows_reopen` verifica risposte di arresto, revoca del posto, uscita dalla scena e riapertura con telefono da autorizzare. [Test della regia](tests/browser_director.py) · `test_p0_desk_late_pagehide_keeps_new_window_active` protegge la nuova finestra da chiusure tardive.
- 10.000 cicli simulati prima e dopo con lo stesso ordine di rilascio. Dopo l’estrazione superati 52 test locali, 1.104 sorteggi, 1.440 cicli multimediali in otto ore virtuali, build con Sala e kit.
- [Durata della revisione precedente](https://github.com/Iannaman/natale-terrone/actions/runs/53231190853) · crescita della memoria aggregata di Chromium tra primo e ultimo minuto. Una perdita resta da dimostrare. Mancano otto ore effettive sul portatile con `NOTTE.cmd`, prova del volume e leggibilità degli avvisi.

## Prossimo intervento unico

Verificare se i campioni di `risorse.csv` e `scene.csv` prodotti da [avvia.py](collaudo/avvia.py) e [serata.py](collaudo/serata.py) consentono di confrontare la memoria RSS di Chromium in ripetizioni equivalenti della stessa scena. Sforzo consigliato **alto** per separare variazioni di carico e crescita persistente.

## Criteri di chiusura

- [ ] Verificare sincronizzazione temporale, scena, profilo, dispositivi e campioni disponibili.
- [ ] Confrontare intervalli omogenei separando l’avvio. Se i dati non bastano, documentare cosa manca.
- [ ] Conservare i dati grezzi e distinguere misure, ipotesi e limiti. Nessuna modifica applicativa in questa fase di analisi.
