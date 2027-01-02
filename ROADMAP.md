# StageBrio · Roadmap

Ordine di lavoro per il ramo di prova. Il dettaglio del prossimo intervento è in [CURRENT_REFACTOR.md](CURRENT_REFACTOR.md). Nessuna fase autorizza la pubblicazione su altri rami o su Pages.

## P0 · Rendere sicure le modifiche alla regia

- [x] Separare le sessioni di proiezione e sorteggio e introdurre la gestione comune delle risorse.
- [x] Coprire la riapertura ripetuta della regia durante lo Slideshow.
- [x] Versionare le tre guide operative, le istruzioni agli agenti e questa roadmap.
- [x] Isolare apertura e avviso di blocco, preparazione del documento, copia dei controlli e collegamento di Live Guest.
- [x] Isolare il ciclo di vita della finestra in `director-session.js`.
- [x] Misurare la memoria per scena e tipo di processo a 24, 30 e 60 fps, con una variante a effetto e formato fissi.
- [ ] Separare i comandi dalla presentazione della regia, un gruppo alla volta.
- [ ] Valutare lint e controllo dei tipi incrementali con costi e impatto sul kit.

**Uscita** — Confini e dipendenze documentati, continuità di scena e comandi coperta da test, regressioni superate e misure iniziali confrontabili.

## P1 · Affidabilità per una serata intera

- [x] Confrontare la crescita del renderer con heap JavaScript, documenti, nodi e listener a 30 fps con configurazione fissa.
- [x] Confrontare lo Slideshow con e senza riprese in ordine inverso. La sola ripresa non riproduce i 160 nodi per ciclo della serata completa.
- [x] Confrontare il flusso diretto con la composizione su Canvas in entrambi gli ordini. Confermata maggiore crescita della memoria dei renderer con logo nella parte finale della prova.
- **In corso** — Verificare in collaudo il rilascio del Canvas di uscita dopo la registrazione. Trattare separatamente i 160 nodi osservati nella serata completa e il metodo di rilevazione.
- Caratterizzare e correggere separatamente i 20 fps osservati sul profilo 24.
- Provare rilascio delle copie video verificate, disconnessione del telefono e ripristino di webcam e microfono.
- Definire con l’operatore come riprendere le partite Live dopo la perdita della stanza. Stabilire prima quali dati privati conservare, chi li legge e quando cancellarli.

**Uscita** — Otto ore effettive sul portatile di riferimento, rapporto di durata e recuperi ripetibili senza perdita dei salvataggi confermati o esposizione dei dati privati.

## P2 · Regia utilizzabile durante lo spettacolo

- Raggruppare le impostazioni per attività. Rendere immediati avvio, comandi del gioco attivo, uscita e ritorno alla scaletta.
- Verificare regia locale, separata e telefono sui rispettivi comandi. Provare premi della Tombola, gestione dei giocatori, ruoli e musica dei Lupi, anche al primo utilizzo.

**Uscita** — Un operatore completa i percorsi previsti senza assistenza, con i controlli disponibili e la proiezione continua.

## P3 · Requisiti prima della vendita

- Provare installazione, aggiornamento e ritorno alla versione precedente. Documentare compatibilità, diagnostica e assistenza.
- Verificare diritti su immagini, musica e marchi. Sottoporre rete e trattamento dei dati a revisione indipendente.

**Uscita** — Distribuzione e recupero collaudati, verifiche sui diritti e sulla protezione dei dati documentate. Questi requisiti bloccano la vendita.

## P4 · Espansione del prodotto

Estendere catalogo di giochi, temi e modelli di serata. Ampliare Arena Live, personalizzazione e controllo mobile per casi d’uso verificati.

**Uscita per ogni estensione** — Regole isolate, compatibilità con eventi esistenti, test dedicati e regressioni superate secondo [AI_RULES.md](AI_RULES.md).

## Quando riprendere le funzionalità e integrare

- **Ora** — Pianificare le funzionalità e sperimentare estensioni isolate su una base verificata. Tenere separati i cambiamenti che influenzano il carico della prova in corso.
- **Verso `develop`** — Proporre la revisione della base verificata prima di accumulare altre funzionalità. Riesaminare differenze e automazioni di pubblicazione, provare una serata preesistente con backup e ripristino, confermare i rischi accettati e la CI sul risultato di integrazione. Richiedere autorizzazione prima di integrare.
- **Verso `main`** — Dopo la validazione su `develop`, completare P1 e i percorsi essenziali P2 sul kit candidato. Verificare il ritorno alla versione precedente e concordare separatamente il rilascio. La vendita richiede anche P3.
