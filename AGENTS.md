# StageBrio · Istruzioni per gli agenti

Lavora solo su `feature/regia-collaudo`. Lascia invariati `develop`, `main`, `feature/regia-impostazioni` e GitHub Pages.

## Ripresa rapida

1. Controlla `git status -sb` e `git log -3 --oneline`. Verifica anche la testa remota prima di pubblicare. Conserva le modifiche locali altrui.
2. Leggi una volta [AI_RULES.md](AI_RULES.md) per i vincoli e [CURRENT_REFACTOR.md](CURRENT_REFACTOR.md) per il punto di ripresa. La richiesta corrente dell’utente ha precedenza.
3. Consulta le sole sezioni pertinenti di [ARCHITECTURE_MAP.md](ARCHITECTURE_MAP.md). Apri [ROADMAP.md](ROADMAP.md) per scegliere o rivedere le priorità.
4. Confronta la base indicata con le modifiche successive. Cerca simboli, chiamanti e test coinvolti. Se i documenti sono superati, verifica codice, cronologia e CI prima di procedere.

Le guide versionate qui sostituiscono le copie esterne. Per approfondire usa [DEBITO-TECNICO.md](DEBITO-TECNICO.md) per i limiti, [SVILUPPO.md](SVILUPPO.md) per l’ambiente e [REGIA.md](REGIA.md) per i flussi operatore.

## Un intervento alla volta

- All’inizio di ogni compito consiglia un livello di sforzo e motivalo in una frase. Se proponi un passo successivo, indica anche lo sforzo consigliato per quel passo.
- Prima del codice presenta il piano previsto da [AI_RULES.md](AI_RULES.md). Parti dal test più piccolo che osserva il comportamento interessato.
- Durante le iterazioni esegui le prove mirate. In caso di errore leggi prima la singola traccia e il diff pertinente. Estendi l’analisi solo se serve.
- Prima di consolidare esegui le verifiche richieste dal tipo di modifica. Controlla il diff completo dei file interessati e pubblica solo quanto autorizzato.
- Alla chiusura riporta revisione, esito, verifiche mancanti e un solo passo successivo. Verifica la CI sullo stesso commit. Evita di riportare log integrali.

## Manutenzione delle guide

In ogni resoconto finale di StageBrio illustra le priorità P0–P4 di [ROADMAP.md](ROADMAP.md), indicando la fase attiva e il prossimo intervento.

Aggiorna lo stato operativo quando cambia il punto di ripresa. Aggiorna la mappa se cambiano confini o contratti, le regole se cambiano vincoli o verifiche, la roadmap se cambiano priorità o traguardi.

Usa Git per la cronologia. Cita l’ultima base verificata e collega le esecuzioni concluse. Riporta l’esito del nuovo push nel resoconto e recepiscilo al successivo aggiornamento utile, senza generare un commit per ogni esecuzione.
