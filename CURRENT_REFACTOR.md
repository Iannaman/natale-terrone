# StageBrio · Stato del refactor

`feature/regia-collaudo` · [d56b2304](https://github.com/Iannaman/natale-terrone/commit/d56b23046b06d67e7109ddfc04a2a7f18330f17c) · 2 gennaio 2027

## Stato e priorità

- **Completato** — ciclo di vita della regia separata in [director-session.js](director-session.js) e [RSS per processo](https://github.com/Iannaman/natale-terrone/actions/runs/53286989314). I risultati precedenti sono nella [base verificata](https://github.com/Iannaman/natale-terrone/blob/5df483680449231b41294a25cc5a7d903738f7ef/CURRENT_REFACTOR.md).
- **Completato** — contatori aggregati della proiezione nella sola prova fissa a 30 fps. [Regressione](https://github.com/Iannaman/natale-terrone/actions/runs/53300239326) con 297 casi Linux e 2 CMD Windows. Sei nuovi test in [test_risorse.py](tests/test_risorse.py), incluso l’arrivo dei campioni nel browser. Rigenerati i quattro rapporti precedenti.
- **Corretto nel collaudo** — nella [prima esecuzione](https://github.com/Iannaman/natale-terrone/actions/runs/53299677550) la lettura sincrona da `expose_function` bloccava il campionamento. [renderer.py](collaudo/renderer.py) riceve ora un evento Chromium e seleziona cinque contatori numerici. Le misure interrotte sono escluse.
- **In corso** — P1. Individuato un aumento ripetibile dei nodi nel ciclo con ripresa. La causa della crescita RSS rimane aperta. Per gli altri interventi vedere [roadmap](ROADMAP.md).

## Misure ripetibili

[Durata 53300239333](https://github.com/Iannaman/natale-terrone/actions/runs/53300239333) · Quattro sessioni indipendenti di 30 minuti a 24, 30, 30 con configurazione fissa e 60 fps. Chromium 141.0.7390.37 headless, rendering software, periferiche simulate. 32 cicli, 32 video e 32 ospiti. Verificati conteggio e somma RSS in 3.593 campioni validi, 36.264 righe di dettaglio. Il [workflow](.github/workflows/resistenza.yml) conserva i tre CSV e `sessione.json` per 14 giorni.

1. Per il confronto usare la variante con effetto Luci e formato ospite `orb`. Tutti i 900 campioni di `scene.csv` hanno heap JS usato e allocato in byte, documenti, nodi e listener. Nessuna raccolta forzata della memoria.
2. Unire `processi.csv` e `risorse.csv` per timestamp esatto in fase serata. Sommare in byte prima di convertire in MiB. Associare ogni misura di scena al campione valido più vicino, scartando duplicati e transizioni. Scarto massimo inferiore a 1 s.
3. Escludere avvio, ciclo 1 e Giostra residua. Usare campioni 3–8 dello Slideshow pre-video, 3–10 di Live Guest e 6–25 della Giostra successiva, estremi inclusi. Calcolare la media per ciclo e sottrarre la media dei cicli 2–4 da quella dei cicli 6–8.

| Scena | Δ RSS totale MiB | Δ RSS renderer MiB | Δ JS usato MiB | Δ JS allocato MiB | Δ nodi | Δ documenti | Δ listener |
|---|---:|---:|---:|---:|---:|---:|---:|
| Slideshow | +139,53 | +133,26 | +0,12 | +0,14 | +639,94 | 0 | 0 |
| Live Guest | +68,65 | +61,36 | +0,03 | +0,09 | +557,29 | −0,04 | −0,96 |
| Giostra dopo ospite | +46,93 | +40,31 | +0,12 | +0,15 | +639,95 | 0 | 0 |

**Localizzazione** — Fra l’ultimo campione Slideshow e il primo Video compaiono 146–164 nodi in più nei cicli 2–8, prima della regia separata e dell’ospite. L’ultimo campione dello sbusto cresce di 160 nodi a ogni ciclo, da 7.520 a 8.640. Tutti i 42 campioni Slideshow selezionati hanno 6 documenti e 581 listener. In Giostra sono 7 e 881 nei 140 campioni.

**Limiti** — Fra i cicli 7 e 8 nello Slideshow i nodi aumentano di 160 e la RSS dei renderer scende di 0,34 MiB. Il legame causale non è dimostrato. I contatori Chromium possono includere altre pagine e nodi scollegati. La RSS somma anche pagine condivise. La precedente variante fissa senza questi contatori mostrava +70,31 MiB totali. Le due esecuzioni non isolano l’effetto della strumentazione.

**Effetti** — Mediane di 20, 30, 30 e 60 fps. Trattare il profilo 24 separatamente in [visual-engine.js](visual-engine.js) e verificare anche [draw-scenery.js](draw-scenery.js).

## Prossimo intervento unico

**Sforzo alto** — Isolare la ripresa nello Slideshow tramite due prove di collaudo a 30 fps con identico carico e durata, una con video e una senza. Tenere fuori da entrambe popup, Giostra e Live Guest.

- [ ] Separare la prova mirata dalla serata completa, mantenendo obbligatorie le riprese e le verifiche di salvataggio nella suite esistente.
- [ ] Confrontare prima e dopo ogni ciclo la quantità di nodi collegati alla pagina, il contatore Chromium, la memoria JS e la RSS. Registrare soltanto conteggi, senza contenuti, dump o raccolta forzata.
- [ ] Documentare se lo scarto di 160 nodi si ripete, con quali variazioni di RSS e con quali limiti. Verificare secondo [AI_RULES.md](AI_RULES.md). Tenere separata ogni correzione applicativa.
