# AI_RULES.md

## Piano obbligatorio

Prima di scrivere codice indica obiettivo, file esatti, invarianti, rischi, test e criterio di arresto. Lavora entro il piano approvato. Concorda solo ampliamenti non già autorizzati.

## Vincoli e zone congelate

- Opera solo su `feature/regia-collaudo`. Controlla revisione e modifiche locali prima di procedere.
- Non modificare `develop`, `main`, `feature/regia-impostazioni` o Pages.
- [CURRENT_REFACTOR.md](CURRENT_REFACTOR.md) delimita il prossimo intervento proposto. Per ogni incarico congela tutti i file fuori dal piano, inclusi test, asset, launcher, build e workflow. In un intervento documentale limita il diff ai documenti previsti.
- Non modificare manualmente `dist/` o lo ZIP. Separa refactor, bugfix e cambiamenti funzionali.
- Nessuna riscrittura. Nuove dipendenze solo con motivazione, impatto sul kit e approvazione.
- Mantieni i moduli ES privati. Vietati nuovi servizi su `window`, cicli e avvio dei dispositivi all’importazione.
- Registra le risorse presso il proprietario. Dopo ogni attesa verifica che la sessione sia valida. Il rilascio deve essere ripetibile.
- Preserva formati, ID di scena, selettori condivisi e separazione tra regia e pubblico.

## Scelta delle verifiche

- Solo documentazione — verifica collegamenti, percorsi, comandi e riferimenti alla CI. Controlla `git diff --cached --check` e `git diff --cached --stat`. Il push attiva comunque la CI ordinaria.
- Codice — durante lo sviluppo esegui le prove interessate. Prima di chiudere verifica sintassi, build, regressione completa e kit, inclusa la CI [Linux e Windows](.github/workflows/develop.yml).
- Durata — aggiungi le prove pertinenti per modifiche a risorse, timer o prestazioni e quando richiesto. Distingui sempre simulazione e prova su hardware.

## Verifiche dalla radice

Python 3.12, Node.js 22 o successivo, ambiente Python dedicato. Per il ciclo JavaScript usa Bash e interrompi al primo errore.

**Lint e typecheck** — Il repository e la CI non configurano comandi dedicati. Registrali come non configurati. Non installare strumenti aggiuntivi automaticamente.

### Preparazione e controlli statici

    python -m pip install -r tests/requirements.txt
    python -m playwright install chromium
    for f in *.js; do node --check "$f" || exit 1; done
    python scripts/build.py --sala

`node --check` verifica la sintassi. La build controlla anche import, esportazioni, cicli, cataloghi e risorse. Nessuno dei due esegue un controllo statico dei tipi.

### Prove mirate

    python -m unittest discover -s tests -p test_runtime.py -v
    python -m unittest discover -s tests -p test_projection.py -v
    python -m unittest discover -s tests -p test_games.py -v
    python -m unittest discover -s tests -p test_browser.py -k test_p0_desk_ -v
    python -m unittest discover -s tests -p test_pubblico.py -k test_live_desk_resync_without_destroying_board -v

### Regressione e kit

    python -m unittest discover -s pilot -v
    python pilot/prova_browser.py
    python -m unittest discover -s tests -v
    python scripts/kit.py

Verifica CMD ed Edge nella CI Windows. Un risultato saltato richiede evidenza sulla piattaforma prevista.

### Durata

    node tests/draw_endurance.cjs
    node tests/session_endurance.cjs

Su push autorizzato al ramo di prova, `[durata]` nel messaggio del commit attiva [la prova lunga](.github/workflows/resistenza.yml). Omettilo per la sola documentazione. Per otto ore effettive sul portatile usa `NOTTE.cmd` dal kit.

## Regole anti-regressione

- Ogni bugfix richiede un test atomico minimo che fallisca prima della correzione e passi dopo.
- Vietato modificare asserzioni esistenti per far passare i test senza approvazione esplicita. Vietato mascherare errori con esclusioni, attese o ritentativi arbitrari.
- Se la caratterizzazione fallisce, documenta il comportamento e ferma il refactor interessato.
- Riporta commit, file, comandi, esiti, prove saltate e rischi residui. Distingui esecuzioni locali, CI e hardware reale.
