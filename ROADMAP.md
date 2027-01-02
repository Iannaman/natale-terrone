# StageBrio · Roadmap

Ordine di lavoro per il ramo di prova. Il dettaglio del prossimo intervento è in [CURRENT_REFACTOR.md](CURRENT_REFACTOR.md). Nessuna fase autorizza la pubblicazione su altri rami o su Pages.

## P0 · Rendere sicure le modifiche alla regia

- [x] Separare le sessioni di proiezione e sorteggio e introdurre la gestione comune delle risorse.
- [x] Coprire la riapertura ripetuta della regia durante lo Slideshow.
- [x] Versionare le tre guide operative, le istruzioni agli agenti e questa roadmap.
- [x] Isolare apertura e avviso di blocco, preparazione del documento, copia dei controlli e collegamento di Live Guest.
- [ ] Completare la gestione del ciclo di vita della finestra in `director-session.js`, poi separare i comandi dall’interfaccia.
- [ ] Definire una misura ripetibile della memoria a parità di scena e dispositivi. Valutare lint e controllo dei tipi incrementali con costi e impatto sul kit.

**Uscita** — Confini e dipendenze documentati, continuità di scena e comandi coperta da test, regressioni superate e misure iniziali confrontabili.

## P1 · Affidabilità per una serata intera

- Confrontare memoria e fluidità a 24, 30 e 60 fps. Provare rilascio delle copie video verificate, disconnessione del telefono e ripristino di webcam e microfono.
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
