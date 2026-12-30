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
    'village-music': (),
    'arena': ('smorfia',),
    'game-rules': ('control-protocol',),
    'evolution': ('game-rules',),
    'show-plan': ('game-rules', 'arena', 'evolution', 'borgo', 'stage-themes', 'control-protocol'),
    'event-store': ('show-plan', 'stage-themes'),
    'media-jobs': (),
    'recovery': ('media-jobs',),
    'cam-scene': (),
    'gingerbread': (),
    'title': ('gingerbread',),
    'av-session': (),
    'movie-recorder': (),
    'crowd-record': ('movie-recorder',),
    'capture-engine': (),
    'remote-director': ('game-rules', 'control-protocol', 'show-plan'),
    'round-controller': ('game-rules', 'show-plan', 'evolution'),
    'draw-session': (),
    'camera-games': (),
    'event-preferences': ('draw-session', 'stage-themes', 'camera-games'),
    'draw-report': (),
    'projection-album': (),
    'scene-router': (),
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

# Private ES modules use explicit relative imports. Only app.js is an HTML entry.
MODULES = (
    'passage', 'regia', 'logo', 'live-guest',
    'serate', 'mixer', 'crowd-fx', 'festival',
    'projection-monitor', 'desk-control', 'audience', 'scene-catalog',
    'presentation', 'device-panel', 'plan-panel', 'round-panel',
    'borgo-desk', 'board-session', 'tournament-panel', 'show-desk',
    'stage-tools', 'event-brand', 'backing-player', 'roster-editor',
    'draw-scenery', 'karaoke', 'draw-scene', 'camera-session',
    'projection-session', 'director-settings', 'director-status', 'director-keys',
    'director-session', 'event-session', 'runtime-services',
)

SALA = {'sala-media': ('av-session', 'crowd-record', 'gingerbread', 'media-jobs', 'recovery')}
STYLES = ('themes', 'festival', 'frames', 'live-guest', 'style', 'serate', 'regia', 'logo')
ASSETS = (
    'assets/borgo.webp', 'assets/albero.png', 'assets/doppietta.mp3', 'assets/festa.mp3',
    'assets/personaggi.png', 'assets/ritornello.mp3', 'assets/scoiattolo.png',
    'assets/slitta.png', 'assets/titolo.png', 'assets/villaggio.png',
    'music/A NATALE CON IL MAIALE PUOI.mp3', 'music/ora-dello-sbusto.mp3',
)
FILES = ('index.html', 'archivio.html', *(name+'.js' for name in (*SCRIPTS, *MODULES)),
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
