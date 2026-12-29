"""Static release catalogue shared by the web build and the Windows kit.

Keys are the allow-list, not a discovery glob. The value is a tuple of direct
dependencies. A page may load a subset, but only after its dependencies.
"""

SCRIPTS = {
    'stagebrio': (),
    'stage-themes': (),
    'control-protocol': (),
    'participation': (),
    'smorfia': (),
    'borgo': (),
    'borgo-desk': ('borgo',),
    'village-music': (),
    'arena': ('smorfia',),
    'evolution': ('control-protocol',),
    'show-plan': ('arena', 'evolution', 'borgo', 'stage-themes', 'control-protocol'),
    'event-store': ('show-plan', 'stage-themes'),
    'media-jobs': (),
    'recovery': ('media-jobs',),
    'regia': ('stagebrio', 'stage-themes'),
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
    'remote-director': ('control-protocol', 'show-plan', 'evolution'),
    'desk-control': ('show-plan', 'projection-monitor', 'regia', 'stagebrio'),
    'audience': ('evolution',),
    'passage': ('show-plan',),
    'round-controller': ('show-plan', 'evolution'),
    'draw-session': (),
    'event-preferences': ('draw-session', 'stage-themes'),
    'draw-report': (),
    'projection-album': (),
    'scene-router': (),
    'tournament-panel': ('show-plan', 'evolution'),
    'show-desk': ('show-plan', 'round-controller', 'scene-router', 'passage', 'arena',
                  'smorfia', 'borgo', 'borgo-desk', 'village-music', 'tournament-panel', 'evolution'),
    'scene-catalog': ('show-plan', 'passage', 'control-protocol'),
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
