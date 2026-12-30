"""Static release catalogue shared by the web build and the Windows kit.

Keys are the allow-list, not a discovery glob. The value is a tuple of direct
dependencies. A page may load a subset, but only after its dependencies.
"""

SCRIPTS = {
    'stagebrio': (),
    'theme-profiles': (),
    'stage-themes': ('theme-profiles',),
    'control-protocol': (),
    'participation': (),
    'smorfia': (),
    'borgo': (),
    'borgo-desk': ('borgo',),
    'village-music': (),
    'arena': ('smorfia',),
    'game-rules': ('control-protocol',),
    'evolution': ('game-rules',),
    'show-plan': ('game-rules', 'arena', 'evolution', 'borgo', 'stage-themes', 'control-protocol'),
    'event-store': ('show-plan', 'stage-themes'),
    'media-jobs': (),
    'recovery': ('media-jobs',),
    'regia': ('stagebrio', 'stage-themes', 'game-rules'),
    'serate': ('show-plan', 'event-store', 'title', 'stage-themes'),
    'cam-scene': (),
    'gingerbread': (),
    'title': ('gingerbread',),
    'logo': ('gingerbread', 'title'),
    'live-guest': ('stagebrio',),
    'presentation': ('title',),
    'mixer': (),
    'av-session': (),
    'movie-recorder': (),
    'crowd-record': ('movie-recorder',),
    'crowd-fx': (),
    'festival': ('crowd-fx',),
    'projection-monitor': ('stagebrio',),
    'capture-engine': (),
    'remote-director': ('game-rules', 'control-protocol', 'show-plan'),
    'desk-control': ('show-plan', 'projection-monitor', 'regia', 'stagebrio'),
    'audience': ('game-rules', 'evolution',),
    'passage': ('show-plan',),
    'round-controller': ('game-rules', 'show-plan', 'evolution'),
    'draw-session': (),
    'camera-games': (),
    'event-preferences': ('draw-session', 'stage-themes', 'camera-games'),
    'draw-report': (),
    'projection-album': (),
    'scene-router': (),
    'tournament-panel': ('show-plan', 'evolution'),
    'board-session': ('game-rules', 'arena', 'smorfia', 'borgo', 'borgo-desk', 'village-music'),
    'round-panel': ('game-rules', 'evolution'),
    'plan-panel': ('show-plan', 'passage'),
    'show-desk': ('plan-panel', 'round-panel', 'show-plan', 'round-controller', 'scene-router', 'passage', 'game-rules',
                  'board-session', 'tournament-panel', 'evolution'),
    'scene-catalog': ('game-rules', 'show-plan', 'passage', 'control-protocol'),
    'device-panel': ('av-session', 'presentation'),
    'capture-schedule': (),
    'applause-meter': (),
    'show-reel': (),
    'visual-effects': (),
    'visual-engine': ('visual-effects',),
    'recording-journal': (),
    'capture-archive': (),
    'album-export': ('media-jobs',),
    'capture-panel': ('recording-journal', 'capture-archive', 'album-export', 'event-store', 'recovery'),
    'app': (),  # Composition root. All the above must be loaded first.
}

SALA = {'sala-media': ('av-session', 'crowd-record', 'gingerbread', 'media-jobs', 'recovery')}
STYLES = ('themes', 'festival', 'frames', 'live-guest', 'style', 'serate', 'regia', 'logo')
ASSETS = (
    'assets/borgo.webp', 'assets/albero.png', 'assets/doppietta.mp3', 'assets/festa.mp3',
    'assets/personaggi.png', 'assets/ritornello.mp3', 'assets/scoiattolo.png',
    'assets/slitta.png', 'assets/titolo.png', 'assets/villaggio.png',
    'music/A NATALE CON IL MAIALE PUOI.mp3', 'music/ora-dello-sbusto.mp3',
)
FILES = ('index.html', 'archivio.html', *(name+'.js' for name in SCRIPTS),
         *(name+'.css' for name in STYLES), *ASSETS)
ROOM_FILES = ('sala.html', *(name+'.js' for name in SALA))


def validate_order(page, scripts):
    """Validate actual execution order, including offline entry points."""
    allowed = SCRIPTS | SALA if page == 'sala.html' else SCRIPTS
    seen = set()
    for path in scripts:
        name = path.removesuffix('.js')
        if not path.endswith('.js') or name not in allowed:
            raise ValueError(f'{page}: unknown script {path}')
        if name in seen:
            raise ValueError(f'{page}: duplicate script {path}')
        for dependency in allowed[name]:
            if dependency not in seen:
                raise ValueError(f'{page}: {path} requires {dependency}.js first')
        seen.add(name)
    if page == 'index.html':
        missing = SCRIPTS.keys() - seen
        if missing:
            raise ValueError(f'{page}: missing modules {sorted(missing)}')
        if scripts[-1] != 'app.js':
            raise ValueError(f'{page}: app.js must load last')
    if page == 'sala.html' and not SALA.keys() <= seen:
        raise ValueError(f'{page}: incomplete device diagnostics')
