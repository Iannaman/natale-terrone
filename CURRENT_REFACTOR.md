# StageBrio · Stato del refactor

`feature/regia-collaudo` · [ddc9a994](https://github.com/Iannaman/natale-terrone/commit/ddc9a99420f58f8f63cf947e26cf3e0686e845cc) · 2 gennaio 2027

## Stato e priorità

- **Completato** — [confronto della composizione video](tests/slideshow_probe.py), con tre nuovi [test mirati](tests/test_slideshow_probe.py). [Regressione](https://github.com/Iannaman/natale-terrone/actions/runs/53315974672) con 304 casi Linux e 2 CMD Windows, più controlli Chromium ed Edge. Nessuna modifica applicativa.
- **Completato** — [durata 53315974664](https://github.com/Iannaman/natale-terrone/actions/runs/53315974664). Quattro serate da 30 minuti con 32 cicli, 32 video e 32 ospiti. Otto Slideshow da 15 minuti, di cui quattro per ripetere il [controllo precedente](https://github.com/Iannaman/natale-terrone/blob/ded819661a80bd7cba379fec9c956f572ff95557/CURRENT_REFACTOR.md) e quattro per isolare il percorso video. Totale di 90 registrazioni nei soli Slideshow.
- **In corso** — P1. La memoria dei renderer cresce di più nella parte finale delle registrazioni con logo. Resta da capire quali risorse rimangano allocate e per quanto tempo. Vedi [roadmap](ROADMAP.md).

## Come ripetere il confronto

Il [workflow di durata](.github/workflows/resistenza.yml) inverte l’ordine tra due coppie. Stesso runner per le varianti di ogni coppia, nuovo Chromium 141.0.7390.37 headless per ogni sessione, webcam e microfono simulati. I CSV sono disponibili per 14 giorni. Dalla radice, con la preparazione in [AI_RULES.md](AI_RULES.md) e la build `--sala`, usare cartelle distinte:

    python tests/slideshow_probe.py logo /tmp/stagebrio-prima-logo
    python tests/slideshow_probe.py diretto /tmp/stagebrio-prima-diretto

- Tre immagini, cambio ogni 3 s, profilo 30 fps. Quindici cicli da 60 s per sessione, ripresa da 10 s con audio. Stesso PNG caricato, titolo disabilitato sui video. Cambia solo l’abilitazione del logo sul video salvato.
- Verificati 30 avvii di MediaRecorder con la traccia della webcam e 30 con la traccia di Canvas, sempre con una traccia audio attiva. Controllati download, copia in album e rimozione a ogni ciclo. Verificata la presenza o assenza del logo decodificando l’ultimo video delle quattro sessioni dopo le misure.
- 540 campioni nella nuova prova. Mediane ai secondi 4/6/8 prima della ripresa, 30/32/34 dopo il salvataggio e 50/52/54 dopo la pulizia. La tabella usa la mediana delle misure di fine ciclo per i tre gruppi definiti prima della prova.

## Memoria residente dei renderer in MiB

| Ordine | Traccia | Cicli 1–3 | Cicli 7–9 | Cicli 13–15 | Δ ultimi due gruppi |
|---|---|---:|---:|---:|---:|
| Logo prima | Canvas con logo | 975,8 | 1.153,4 | 1.205,3 | +51,9 |
| Logo prima | Diretta | 630,9 | 913,4 | 918,6 | +5,2 |
| Diretta prima | Diretta | 638,8 | 941,1 | 942,2 | +1,1 |
| Diretta prima | Canvas con logo | 967,7 | 1.142,8 | 1.194,0 | +51,2 |

**Lettura** — Le differenze finali tra varianti sono 286,7 e 251,8 MiB. Il divario è già visibile all’avvio. Limitando il confronto ai gruppi 7–9 e 13–15 la crescita aggiuntiva con logo è 46,7 e 50,1 MiB. Nello stesso intervallo l’heap JS usato varia di 0,04–0,06 MiB in entrambe le configurazioni. Le mediane finali restano a 4.158 nodi collegati, 6 documenti, 580 listener e 2 elementi video. Il contatore interno dei nodi aumenta di 6 con logo e di 0–1 senza.

**Limiti** — La RSS include pagine condivise. Il confronto cambia l’intero percorso di composizione, incluso il flusso Canvas. Non distingue disegno, codifica e cache né dimostra una perdita permanente. La serata completa a 30 fps fissi riproduce ancora +160 nodi a ogni sbusto. Il profilo 24 raggiunge 20 fps mediani. Restano da verificare otto ore reali sul portatile.

## Prossimo intervento unico

**Sforzo alto** — Caratterizzare il rilascio del Canvas di uscita in [capture-engine.js](capture-engine.js). `stopComposition` annulla la callback, ferma le tracce video e riduce la superficie del logo. La superficie video di uscita mantiene le dimensioni originali. Verificare l’effetto prima di cambiare l’applicazione.

- [ ] In collaudo confrontare la composizione attuale con una variante che riduce la superficie di uscita soltanto a ripresa conclusa. Mantenere identici logo, audio, durata, pulizia, ordine incrociato e finestre di misura.
- [ ] Verificare fine naturale e annullamento, rilascio ripetibile, tracce, leggibilità del file e fotogrammi finali. Evitare riferimenti persistenti alle superfici e raccolta forzata della memoria.
- [ ] Decidere sul codice applicativo soltanto con evidenza ripetibile, secondo [AI_RULES.md](AI_RULES.md). Tenere separata l’indagine sui 160 nodi.
