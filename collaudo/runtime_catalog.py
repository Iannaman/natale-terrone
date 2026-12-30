"""Release allow-list. The build validates the ES graph of each page."""
ENTRY_POINTS = {'index.html': 'app', 'archivio.html': 'archive', 'sala.html': 'sala'}
MODULES = (
    'passage', 'regia', 'logo', 'live-guest',
    'serate', 'mixer', 'crowd-fx', 'festival',
    'projection-monitor', 'desk-control', 'audience', 'scene-catalog',
    'presentation', 'device-panel', 'plan-panel', 'round-panel',
    'borgo-desk', 'board-session', 'tournament-panel', 'show-desk',
    'projection-state', 'stage-tools', 'event-brand', 'backing-player', 'roster-editor',
    'session-resources', 'audio-input', 'hall-microphone', 'camera-cues',
    'projection-clock', 'projection-frame', 'projection-assets',
    'projection-controls', 'projection-automation',
    'draw-audio', 'draw-celebration', 'draw-effects', 'draw-layout',
    'draw-meter', 'draw-pointer', 'draw-reveal',
    'draw-scenery', 'karaoke', 'draw-scene', 'camera-session',
    'projection-session', 'director-settings', 'director-status', 'director-keys',
    'director-session', 'event-session', 'runtime-services', 'cam-scene',
    'applause-meter', 'capture-schedule', 'draw-report', 'projection-album',
    'remote-director', 'round-controller', 'scene-router', 'capture-engine',
    'show-reel', 'visual-engine', 'village-music', 'visual-effects',
    'stagebrio', 'theme-profiles', 'stage-themes', 'control-protocol',
    'participation', 'smorfia', 'borgo', 'arena',
    'game-rules', 'evolution', 'show-plan', 'event-store',
    'media-jobs', 'recovery', 'gingerbread', 'title',
    'av-session', 'movie-recorder', 'crowd-record', 'draw-session',
    'camera-games', 'event-preferences', 'recording-journal', 'capture-archive',
    'album-export', 'capture-panel',
)
ROOM_MODULES = ('sala-media',)
STYLES = ('themes', 'festival', 'frames', 'live-guest', 'style', 'serate', 'regia', 'logo')
ASSETS = (
    'assets/borgo.webp', 'assets/albero.png', 'assets/doppietta.mp3', 'assets/festa.mp3',
    'assets/personaggi.png', 'assets/ritornello.mp3', 'assets/scoiattolo.png',
    'assets/slitta.png', 'assets/titolo.png', 'assets/villaggio.png',
    'music/A NATALE CON IL MAIALE PUOI.mp3', 'music/ora-dello-sbusto.mp3',
)
FILES = ('index.html', 'archivio.html', 'app.js', 'archive.js',
         *(name+'.js' for name in MODULES), *(name+'.css' for name in STYLES), *ASSETS)
ROOM_FILES = ('sala.html','sala.js', *(name+'.js' for name in ROOM_MODULES))


def validate_order(page, scripts):
    expected = [ENTRY_POINTS[page]+'.js']
    if scripts != expected:
        raise ValueError(f'{page}: expected {expected}, found {scripts}')
