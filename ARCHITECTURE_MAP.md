# ARCHITECTURE_MAP.md

StageBrio 11.8 Beta 1 · [Stato e revisione verificata](CURRENT_REFACTOR.md)

## Responsabilità

- `app.js` apre la serata e collega sorteggio, proiezione e regia.
- `director-session.js`, `regia.js`, `director-keys.js` gestiscono finestre, console e scorciatoie.
- `projection-session.js`, `scene-router.js` coordinano scene, conferme e automatismi.
- `draw-scene.js`, `draw-session.js`, `draw-reveal.js` gestiscono turno, conferma e rivelazione.
- `show-plan.js`, `show-desk.js`, `round-controller.js`, `board-session.js` governano scaletta e partite.
- `game-rules.js`, `arena.js`, `borgo.js`, `stage-themes.js` definiscono giochi, Tombola, Lupi e temi.
- `session-resources.js`, `av-session.js`, `camera-session.js`, `mixer.js` gestiscono risorse e dispositivi.
- `event-session.js`, `event-store.js`, `event-preferences.js`, `recovery.js` gestiscono persistenza e recupero.
- `collaudo/` contiene launcher, diagnostica e servizi separati per DJ e pubblico.
- `scripts/`, `tests/`, `pilot/` contengono build e kit, regressioni ed esperimenti isolati.

## Dipendenze ammesse

- Regia → `projection.desk`. Sorteggio → `projection.draw`. Salvataggio → `projection.events` e `director.events`.
- Proiezione e sorteggio → `operator()` → `director.projection`. Durante l’avvio la regia può essere assente.
- Il monitor legge `readStatus()` una volta per aggiornamento. Al telefono passano solo i campi previsti.

## Contratti e controlli

- Regia separata → in `director-session.js` verificare `detach`, `pagehide` ed `endDirector`. Dopo la riapertura provare scorciatoie, continuità della scena e stili senza rete.
- Moduli → verificare `collaudo/runtime_catalog.py`, import, esportazioni, cicli e kit.
- Scene → preservare `StageProtocol` v1 e il limite di 20 passi. Verificare PC, telefono e validazione Python.
- Transizioni → `locked` può essere vero con `busy` falso. Provare conferma, annullamento e ripresa.
- Sorteggio → `commitDraw` precede la rivelazione. Ogni ritentativo conserva vincitore e ordine.
- Dati → verificare IndexedDB `nt-serate-v11` e `nt-pending-captures`, backup `nt-backup-11.0` e preferenze `nt-serata-10.6`.
- `pagehide` / `pageshow` → distinguere cache e uscita definitiva. Preservare scadenze e salvataggi confermati.

## Debito noto

Regia e finestre restano accoppiate. I video completi occupano memoria fino al rilascio delle copie verificate. Live perde ruoli, voti e cartelle al riavvio del servizio. Vedi [priorità](ROADMAP.md) e [verifiche](AI_RULES.md).
