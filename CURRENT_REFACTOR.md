# StageBrio · Stato del refactor

`feature/regia-collaudo` · [815159ff](https://github.com/Iannaman/natale-terrone/commit/815159ff1dcb42737e2890fefa1fbf7b148b7799) · 2 gennaio 2027

## Stato e priorità

- **Completato** — isolamento del ciclo di vita della regia separata e disconnessione dei servizi in [director-session.js](director-session.js). [Regressione](https://github.com/Iannaman/natale-terrone/actions/runs/53275713646) e [durata](https://github.com/Iannaman/natale-terrone/actions/runs/53275713633) superate.
- **Completato** — confronto della memoria per scena sulla stessa build applicativa. [Regressione](https://github.com/Iannaman/natale-terrone/actions/runs/53280625812) superata con 288 test. Il [workflow di durata](.github/workflows/resistenza.yml) conserva per 14 giorni i due CSV e `sessione.json` per profilo.
- **In corso** — P0/P1, origine della crescita della memoria. Restano aperti separazione comandi/interfaccia, cadenza degli effetti e collaudo di otto ore sul portatile. Vedi [roadmap](ROADMAP.md).

## Misure ripetibili

[Prova 53280625808](https://github.com/Iannaman/natale-terrone/actions/runs/53280625808) · Una sessione da 30 minuti per profilo, otto cicli, Chromium 141.0.7390.37 headless, 800×513, rendering software, dispositivi simulati. 2.700 campioni di scena e 2.695 campioni RSS validi. I vecchi riepiloghi confrontavano avvio e Giostra finale, con carichi diversi.

Per ogni profilo associare `scene.csv` alla riga più vicina per `timestamp` di `risorse.csv` con fase `serata` e RSS disponibile. Entrambi usano l’orologio del sistema ogni due secondi circa. Escludere duplicati, transizioni, primo ciclo e Giostra residua. Scarto massimo osservato 1,002 s negli intervalli selezionati.

**Slideshow** — Nei blocchi di dieci campioni prima della ripresa usare la mediana dei campioni dal terzo all’ottavo inclusi. Dieci processi Chromium in tutti i 126 campioni dei cicli 2–8. RSS aggregata in MiB, arrotondata all’intero. La variazione confronta la mediana dei cicli 6–8 con quella dei cicli 2–4 usando i valori originali.

| Profilo | C2 | C3 | C4 | C5 | C6 | C7 | C8 | Variazione | C8 − C5 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 24 fps | 1714 | 1808 | 1828 | 1880 | 1891 | 1912 | 1880 | +83 | +0,2 |
| 30 fps | 1757 | 1899 | 1929 | 2003 | 2022 | 2033 | 2050 | +134 | +46,1 |
| 60 fps | 1796 | 1863 | 1912 | 1989 | 2000 | 2021 | 2021 | +157 | +31,8 |

Spostando la finestra di un campione in entrambi i versi, la variazione C8 − C5 a 30 fps resta fra +46,0 e +46,1 MiB. A 60 fps gli ultimi due cicli sono quasi uguali. Una sola esecuzione per profilo non basta a dimostrare stabilizzazione o perdita.

**Live Guest** — Nei 21 cicli analizzati, i processi scendono da 11 a 10. Tra i campioni 3–10 dell’ospite e 6–25 della Giostra successiva la riduzione mediana di RSS è 141, 133 e 139 MiB rispettivamente. Cambiano anche formato ospite ed effetti. Il totale dei processi misurato da [risorse.py](collaudo/risorse.py) non identifica chi trattiene memoria e può sommare pagine condivise.

**Effetti** — Pagina a 60 fps mediani in Giostra. Nel profilo 24, tutte le 507 letture disponibili riportano 20 fps al 100% di scala. Riprodotto con [visual-engine.js](visual-engine.js) e orologio simulato senza carico grafico. La soglia di 40,67 ms scarta due intervalli da 16,67 ms e accetta il terzo. Il tempo residuo si perde quando `last` viene impostato a `now`. A 120 Hz simulati si raggiungono 24 fps. Verificare anche [draw-scenery.js](draw-scenery.js) prima di intervenire sul ritmo.

## Prossimo intervento unico

Aggiungere al solo collaudo la scomposizione RSS per tipo di processo, iniziando dal profilo 30 fps. Sforzo consigliato **alto**. Il primo obiettivo è individuare quale componente cresce dopo l’avvio.

- [ ] Mantenere leggibili i rapporti precedenti e riconciliare i subtotali con il totale nello stesso campione. Evitare righe di comando, dati personali e percorsi nei risultati.
- [ ] Ripetere cicli omogenei con effetto e formato ospite fissi. Confrontare Slideshow e rientro dopo Live Guest, distinguendo processi persistenti e transitori.
- [ ] Separare le conclusioni sulla memoria da eventuali correzioni al ritmo degli effetti. Verificare secondo [AI_RULES.md](AI_RULES.md).
