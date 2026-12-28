# StageBrio · Verifica tecnica del ramo giochi

28 dicembre 2026 · Base 11.8 beta 1 · Ramo `feature/regia-impostazioni`

## Interventi eseguiti

- Il catalogo della regia e la visibilità per serata dipendono da `StagePlan`. La scelta del prossimo passaggio è comune ad avanzamento manuale, automatico e indicazioni della regia. I vecchi eventi mantengono tutti i giochi e la Tombola semplice.
- Il test di coerenza in `tests/test_games.py` confronta le scene del PC, il menu del telefono e i comandi riconosciuti dal servizio Python. Prima il test del catalogo controllava soltanto la quantità delle tessere.
- Una singola raccolta locale di 90 disegni alimenta proiettore, regia e cartella. Il servizio pubblico riusa lo stesso file integrandolo nella pagina. Il cambio di modalità non crea una partita nuova.
- Le regole di Lupi del Borgo e i disegni sono in moduli indipendenti. Il server valida posto, fase e destinatario della scelta. Il conteggio viene chiuso prima di risolvere la fase. Ruoli e voti restano fuori da evento, modello e backup.
- Nessuna nuova libreria da installare. La distribuzione esplicita e il kit includono i moduli e lo sfondo. Il ramo non aggiorna Pages.

## Debito residuo e priorità

| Priorità | Evidenza e rischio | Intervento consigliato e criterio di verifica |
| --- | --- | --- |
| Alta | `app.js` supera le 4.000 righe. Riunisce comandi, acquisizione, audio, regia e collegamenti. Modifiche locali possono influire su altre scene. | Estrarre per primo il ciclo di vita della regia portatile, conservando i test su consenso, interruzione e riconnessione. Poi separare acquisizione e riproduzione, un modulo alla volta. |
| Alta | Il protocollo del telefono ha ancora definizioni in JavaScript, Python e HTML. La parità dei nomi è ora verificata, le transizioni dipendono ancora da entrambi i lati. | Introdurre uno schema versionato e generare le liste dei comandi ammessi. Conservare test con un client precedente e con comandi scaduti. |
| Media | I browser test sono in gran parte in un file di oltre 4.000 righe e il numero delle prove è ripetuto in vari file del kit. | Dividere la suite per funzione, mantenere la scoperta dei test e ricavare il conteggio automaticamente anche nella guida e nei menu. |
| Media | Il kit richiede un elenco esplicito degli asset e la versione compare negli URL di più pagine. | Generare i riferimenti in build mantenendo la lista dei file autorizzati. Provare una risorsa CSS mancante, il caricamento da cache e l’aggiornamento dalla versione precedente. |
| Media | La stanza Live e le partite con ruoli segreti dipendono dalla memoria della sessione. Un riavvio del PC interrompe la partita. | Conservare la regola di riservatezza. Prima di introdurre un recupero persistente definire durata, accesso e cancellazione dei ruoli. Collaudare prima la perdita di rete con telefoni fisici. |

## Come ripetere i controlli

Eseguire dalla radice con Node e l’ambiente Python del collaudo, incluso Chromium per le prove browser.

```sh
python scripts/build.py --sala
python -m unittest discover -s tests -p test_games.py -v
python -m unittest discover -s tests -p test_pubblico.py -v
python -m unittest discover -s tests -p test_browser.py -k test_p0_desk_ -v
python -m unittest discover -s tests
python scripts/kit.py
```

La pipeline di GitHub Actions aggiunge i controlli Windows, Edge, la prova monitor, le esportazioni ZIP e una simulazione breve. Per accettare una versione da sala restano necessari un vero secondo schermo, una rete Wi-Fi con più dispositivi e una prova prolungata. Questa verifica riguarda la manutenibilità e la regressione funzionale. Non certifica l’assenza di difetti o vulnerabilità.
