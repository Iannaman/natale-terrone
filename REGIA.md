# Regia e opzioni · verifica di usabilità e prestazioni

## Cosa rallentava l’operatore

Ho ripercorso i comandi nell’Alpha 4 e provato gli stessi compiti nell’Alpha 5 con Chromium. La verifica riguarda i percorsi e l’interfaccia. Per misurare la facilità d’uso di un organizzatore alla prima esperienza serve una prova con una persona esterna.

| Compito | Ostacolo nella 11.0 Alpha 4 | Percorso nella 11.0 Alpha 5 |
|---|---|---|
| Cambiare la durata prima della festa | Il comando degli intervalli in regia era disponibile solo a proiezione avviata. Le opzioni si spostavano fra Slideshow e Giostra. | Premi **/**, scrivi **durata video** e premi **Invio**. In alternativa usa le regolazioni rapide. |
| Trovare il microfono giusto | Ingresso, soglia dell’applausometro e sensibilità degli effetti sono controlli diversi in pannelli diversi. | Cerca **microfono** e scegli la funzione. Il risultato indica il pannello di destinazione. |
| Programmare lo sbusto | La scadenza unica appariva nel pannello della scena selezionata. | Usa **Countdown** da entrambi i pannelli. Se è disattivato, la ricerca porta all’interruttore. L’operatore decide quando abilitarlo. |
| Correggere il titolo | Il nome dell’evento e il logo hanno comandi distinti. | Cerca **nome** per rinominare oppure **logo** per cambiare grafica e font. |
| Cambiare la fluidità | Il limite FPS era sotto la prova periferiche. | Apri **Prestazioni** o usa **Profilo grafico** nella regia separata. |
| Sorvegliare il salvataggio | Occorreva controllare la cartella, lo stato della serata e l’album in punti diversi. | **Serata e salvataggi** mostra destinazione e stato locale. Le riprese in sospeso hanno un avviso dedicato. |
| Condurre da un secondo schermo | Alcune regolazioni richiedevano di chiudere la regia separata. | Le dieci regolazioni rapide agiscono sui controlli originali. I risultati che richiedono la finestra principale lo indicano. |

## Uso in sala

**Prima della festa** scegli la cartella, controlla il profilo grafico e prova webcam e microfono. La dicitura “Inattivo” descrive il flusso corrente. Non conferma che il dispositivo sia collegato. Verifica uno scatto e un filmato sul disco.

**Durante la proiezione** usa la finestra separata per mantenere gli automatismi attivi. Nella finestra principale la regia locale sospende le riprese automatiche. Il timer dello sbusto continua. La ricerca indica quando un comando richiede di tornare all’albero. Scrivere in un campo di testo non avvia le scorciatoie della scena.

**Dopo la festa** verifica le riprese segnalate e conserva separatamente il backup della serata e i file originali.

## Prestazioni osservate

Chromium 158 in ambiente di prova, finestra 1280 × 720, movimento ridotto, profilo isolato. Confronto tra la 11.0 Alpha 4 e la versione di lavoro della 11.0 Alpha 5 nella stessa sessione. Il campione contiene otto file sintetici da 8 MiB ciascuno, senza compressione. Ogni ZIP è stato riaperto e controllato con Python.

| Misura | Alpha 4 | Alpha 5 |
|---|---:|---:|
| Modifiche al DOM della console ferma in 3,5 s | 400 | 0 |
| Preparazione ZIP, tre tentativi in ms | 1.618 / 1.579 / 1.592 | 698 / 623 / 474 |
| Tempo mediano in ms | 1.592 | 623 |
| Intervallo massimo osservato fra due scatti di un timer da 10 ms | 245 ms | 37 ms |

Il timer approssima la reattività mentre si prepara lo ZIP. I tempi terminano alla richiesta di download ed escludono la scrittura finale del browser. Le 0 modifiche riguardano il pannello fermo. L’app continua a controllare lo stato. I risultati variano con PC, disco, antivirus e carico di lavoro.

Il calcolo dei controlli ZIP usa fino a quattro Web Worker, in base ai processori logici segnalati dal browser. I risultati mantengono l’ordine originale. Il confronto dei file grandi può essere eseguito in un worker. Se i worker non sono disponibili, gli stessi calcoli procedono a blocchi cedendo periodicamente il controllo all’interfaccia.

Giostra e sbusto misurano i fotogrammi disegnati e adattano la risoluzione dei soli effetti se la cadenza rimane bassa. La percentuale visualizzata è la scala lineare rispetto al limite del profilo. La qualità della registrazione è separata. Titolo e logo dei video vengono preparati una volta per registrazione. Il browser gestisce l’eventuale accelerazione grafica della composizione Canvas e della codifica video. Il test non misura l’utilizzo della GPU fisica.

## Come ripetere la verifica

Dopo la preparazione descritta in [SVILUPPO.md](SVILUPPO.md), esegui `python scripts/build.py` e `python scripts/bench_regia.py`. Per confrontare le due versioni usa lo stesso script su entrambe le distribuzioni. Le prove funzionali si eseguono con `python -m unittest discover -s tests -k test_director -v`.

Prima del rilascio stabile resta il collaudo di otto ore. Durante la prova sul PC della festa registra il profilo attivo, FPS, scala degli effetti, uso CPU e GPU dal sistema operativo, memoria e ritardi. Prova registrazione con logo, slideshow e finale sul proiettore esteso. Per la verifica con un organizzatore esterno chiedi di configurare orario, logo, durata video, cartella e soglia del microfono senza suggerire i menu. Annota dove si ferma, i ritorni al pannello precedente e l’eventuale avvio involontario di una scena.
