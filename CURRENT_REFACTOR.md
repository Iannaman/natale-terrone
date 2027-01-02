# StageBrio · Stato del refactor

`feature/regia-collaudo` · [c8c2c5fa](https://github.com/Iannaman/natale-terrone/commit/c8c2c5fadfc884b12f54ad4fb32403867f280761) · 2 gennaio 2027

## Stato e priorità

- **Completato** — ciclo di vita della regia separata in [director-session.js](director-session.js). [Regressione](https://github.com/Iannaman/natale-terrone/actions/runs/53275713646) e [durata](https://github.com/Iannaman/natale-terrone/actions/runs/53275713633).
- **Completato** — diagnostica RSS per tipo di processo nel solo kit. [Regressione](https://github.com/Iannaman/natale-terrone/actions/runs/53286989393) con 291 test Linux e 2 CMD Windows, più verifiche browser Windows ed Edge. Cinque nuovi test in [test_risorse.py](tests/test_risorse.py). Rigenerati anche i tre rapporti della [prova precedente](https://github.com/Iannaman/natale-terrone/actions/runs/53280625808).
- **In corso** — P0/P1. Identificato il processo che cresce. Restano aperti la causa, la separazione fra comandi e interfaccia, il ritmo degli effetti e la prova sul portatile. Vedi [roadmap](ROADMAP.md).

## Misure da ripetere

[Durata 53286989314](https://github.com/Iannaman/natale-terrone/actions/runs/53286989314) · Chromium 141.0.7390.37 headless, rendering software, periferiche simulate. Quattro sessioni indipendenti di 30 minuti, ognuna con otto cicli, otto riprese e otto ospiti. Nella variante controllata a 30 fps si bloccano effetto Luci e formato ospite `orb`. Le altre ruotano le configurazioni. Il [workflow](.github/workflows/resistenza.yml) conserva i tre CSV e `sessione.json` per 14 giorni.

1. Unire per timestamp esatto `processi.csv` e `risorse.csv` nella fase serata. Verificati conteggio e somma in byte prima dell’arrotondamento per tutti i 3.595 campioni validi, 36.277 righe di dettaglio. L’indice segue il processo solo per osservazioni consecutive. Le pagine condivise possono essere contate più volte.
2. Associare ogni riga di `scene.csv` alla misura valida più vicina, scartando duplicati e transizioni. Scarto massimo osservato 1 s. Escludere avvio, ciclo 1 e Giostra residua. Usare campioni 3–8 dello Slideshow prima del video, 3–10 di Live Guest e 6–25 della Giostra successiva, estremi inclusi.
3. Per ogni tipo sommare gli RSS nello stesso campione, zero se assente. Confrontare la media dei cicli 6–8 con quella dei cicli 2–4 dando pari peso alle medie dei singoli cicli. La media consente di sommare i contributi. Riportare anche la differenza delle mediane di ciclo come nella prova precedente.

| Profilo | Δ Slideshow medio MiB | di cui renderer | browser | GPU | Δ Slideshow mediano MiB | Δ medio Giostra dopo ospite fra cicli | FPS effetti mediani |
|---|---:|---:|---:|---:|---:|---:|---:|
| 24 | +174,8 | +162,7 | +6,6 | +2,1 | +183,0 | +148,5 | 20 |
| 30 | +122,6 | +115,3 | +6,1 | +1,0 | +109,2 | +81,2 | 30 |
| 30 fisso | +70,3 | +60,8 | +6,7 | +1,8 | +72,0 | +45,4 | 30 |
| 60 | +79,3 | +71,4 | +6,3 | +1,5 | −40,5 | +70,1 | 60 |

Le colonne per tipo mostrano i tre contributi principali. A 30 fps con configurazione fissa, uno dei due renderer persistenti spiega 60,4 MiB. Fra ciclo 5 e 8 il totale medio cresce ancora di 34,8 MiB. A 60 fps il segno cambia usando la mediana. Un solo avvio per variante e la RSS da sola non permettono di diagnosticare una perdita o attribuire il divario a un effetto.

**Rientro da Live Guest** — Nei 28 cicli confrontati si passa da 11 a 10 processi. Il servizio di cattura video appare durante l’ospite ed è assente al rientro. A 30 fps con configurazione fissa il calo medio nello stesso ciclo è 138,3 MiB, di cui 102,6 della cattura, 20,7 dei renderer e 14,8 del processo GPU.

**Effetti** — A 24 fps le 505 letture indicano 20 fps. Con callback a 60 Hz la soglia in [visual-engine.js](visual-engine.js) scarta due intervalli e perde il residuo impostando `last` a `now`. Trattare la correzione separatamente e verificare anche [draw-scenery.js](draw-scenery.js).

## Prossimo intervento unico

**Sforzo alto** — Nella sola prova a 30 fps con effetto e formato fissi, affiancare alla RSS i contatori aggregati del browser per heap JavaScript, documenti, nodi DOM e listener della proiezione. Ripetere i confronti nelle stesse finestre.

- [ ] Prima verificare con test mirati contatori assenti, campioni incompleti e compatibilità dei rapporti. Escludere contenuti, indirizzi, identificativi reali e dump della memoria.
- [ ] Nessuna raccolta forzata della memoria o modifica del comportamento della regia. Distinguere il perimetro della pagina da quello del processo, che può ospitare più pagine.
- [ ] Chiudere con risultati confrontabili, limiti espliciti e verifiche secondo [AI_RULES.md](AI_RULES.md). Un’eventuale correzione richiede un caso riproducibile separato.
