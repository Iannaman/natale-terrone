# StageBrio · Stato del refactor

`feature/regia-collaudo` · [386223e6](https://github.com/Iannaman/natale-terrone/commit/386223e61f62c2812c3e933f55521035e900cabd) · 2 gennaio 2027

## Stato e priorità

- **Completato** — [confronto isolato dello Slideshow](tests/slideshow_probe.py), con quattro [test mirati](tests/test_slideshow_probe.py). [Regressione](https://github.com/Iannaman/natale-terrone/actions/runs/53309044259) con 301 casi Linux e 2 CMD Windows, più verifiche Chromium ed Edge. Nessuna modifica applicativa.
- **Completato** — [durata 53309044267](https://github.com/Iannaman/natale-terrone/actions/runs/53309044267). Quattro serate da 30 minuti con 32 cicli, 32 video e 32 ospiti. In aggiunta quattro Slideshow da 15 minuti con 30 video e 30 cicli di controllo. La [diagnostica precedente](https://github.com/Iannaman/natale-terrone/blob/2ac040e558554c7d2ed8927c7cf215c6eaed4ae7/CURRENT_REFACTOR.md) resta consultabile.
- **In corso** — P1. I 160 nodi aggiuntivi della serata completa non si riproducono con la sola ripresa in Slideshow. La crescita della memoria dei renderer dopo l’avvio richiede un confronto mirato. Vedi [roadmap](ROADMAP.md).

## Come ripetere il confronto

Il [workflow di durata](.github/workflows/resistenza.yml) esegue due coppie, invertendo l’ordine. Ogni coppia usa lo stesso runner, ogni sessione un nuovo Chromium 141.0.7390.37 headless con dispositivi simulati. I CSV restano disponibili per 14 giorni. Dalla radice, dopo la preparazione in [AI_RULES.md](AI_RULES.md) e la build con `--sala`, eseguire in cartelle di output distinte:

    python tests/slideshow_probe.py video /tmp/stagebrio-prima-video
    python tests/slideshow_probe.py controllo /tmp/stagebrio-prima-controllo

- Tre immagini, cambio ogni 3 s, profilo 30 fps. Nessuna Giostra, regia separata o Live Guest. Quindici cicli da 60 s per sessione. Nella variante video si avvia la ripresa al secondo 12 con preavviso di 1 s e durata di 10 s. Si verificano registrazione, download di almeno 1.000 byte e copia in album. In entrambe le varianti si apre l’album al secondo 37 e si chiude al 42. Si elimina solo la copia generata nella sessione di prova.
- Per ciascuna finestra prendere la mediana dei campioni ai secondi 4/6/8, 30/32/34 e 50/52/54. Verificati 540 campioni, scarto massimo osservato 5 ms rispetto al tempo previsto per l’avvio della lettura. Il contatore Chromium include anche nodi esterni all’albero della pagina. Il conteggio diretto include documento e testi, esclude lo shadow DOM.
- La variazione dei nodi è la mediana delle 15 differenze fine − prima. Per la RSS dei renderer in MiB si confrontano le mediane di fine ciclo nei gruppi indicati. La finestra 7–9 è stata scelta dopo aver osservato l’assestamento dei controlli. Riportare anche l’avvio.

| Ordine | Slideshow | Δ nodi Chromium/ciclo | Δ collegati/ciclo | RSS 1–3 | RSS 7–9 | RSS 13–15 | Δ ultimi due gruppi |
|---|---|---:|---:|---:|---:|---:|---:|
| Video prima | Con riprese | +1 | 0 | 976,3 | 1.152,4 | 1.209,1 | +56,7 |
| Video prima | Controllo | 0 | 0 | 673,3 | 1.023,9 | 1.025,2 | +1,3 |
| Controllo prima | Controllo | 0 | 0 | 699,4 | 1.061,0 | 1.066,3 | +5,3 |
| Controllo prima | Con riprese | +1 | 0 | 962,8 | 1.145,4 | 1.193,4 | +48,0 |

**Osservazioni** — Dal ciclo 2 al 15, a fine ciclo, le mediane dei nodi collegati restano a 4.158 con video e 4.153 senza. Sempre 6 documenti, 580 listener e 2 elementi video nelle mediane finali. La crescita dell’heap JS usato tra i gruppi 7–9 e 13–15 è 0,04–0,05 MiB con video e circa 0,01 senza. Nella serata completa a 30 fps fissi il contatore Chromium alla fine dello sbusto passa ancora da 7.520 a 8.640, +160 per ciclo.

**Limiti** — La RSS può contare pagine condivise più volte. La serata completa cambia anche scene e metodo di campionamento. Il confronto isola il percorso di ripresa con logo, salvataggio e pulizia. Due coppie non dimostrano una perdita né identificano la causa dei 160 nodi. Il profilo 24 continua a produrre 20 fps mediani. Restano da verificare otto ore reali sul portatile.

## Prossimo intervento unico

**Sforzo alto** — Confrontare riprese identiche con e senza sovrapposizione del logo. In [capture-engine.js](capture-engine.js) la funzione `movieSource` usa il flusso diretto in assenza del disegno e lo ricompone su canvas quando è attivo.

- [ ] Verificare che entrambe le varianti registrino lo stesso numero di video e percorrano effettivamente i due rami. Mantenere invariati audio, durata, immagini, pulizia e finestre di misura.
- [ ] Invertire l’ordine e confrontare RSS e contatori con gli stessi gruppi 1–3, 7–9 e 13–15. Nessuna raccolta forzata, modifica applicativa o esclusione di test esistenti.
- [ ] Documentare esito e limiti secondo [AI_RULES.md](AI_RULES.md). Tenere separata l’indagine sui 160 nodi nella serata completa.
