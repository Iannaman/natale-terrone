"""Quiz di sala. Stato solo in memoria, aggiornato sotto il lock della stanza."""
import json
import math
import time
from pathlib import Path

TEAMS = ('Verde', 'Blu', 'Arancio')
POLL = ('Quale sfida facciamo?', ('Ola', 'Mani in alto'), None)
DEFAULT = (
    ('Quanti minuti ci sono in un giorno?', ('720', '1.440', '2.400'), 'B'),
    ('Quale strumento ha di solito 88 tasti?', ('Pianoforte', 'Chitarra', 'Violino'), 'A'),
    ('Quale mare bagna la costa orientale della Calabria?', ('Tirreno', 'Adriatico', 'Ionio'), 'C'),
    ('Quale pianeta è famoso per i suoi anelli?', ('Mercurio', 'Saturno', 'Marte'), 'B'),
    ('Quanti lati ha un esagono?', ('Sei', 'Sette', 'Otto'), 'A'),
    ('Quanti secondi ci sono in un quarto d’ora?', ('600', '750', '900'), 'C'),
)


def read_questions(path):
    if Path(path).stat().st_size > 32768:
        raise ValueError('File troppo grande.')
    data = json.loads(Path(path).read_text(encoding='utf-8-sig'))
    if not isinstance(data, list) or len(data) != 6:
        raise ValueError('Servono cinque domande e uno spareggio.')
    result = []
    for i, row in enumerate(data, 1):
        if not (isinstance(row, list) and len(row) == 3 and
                isinstance(row[0], str) and 0 < len(row[0].strip()) <= 120 and
                isinstance(row[1], list) and len(row[1]) == 3 and
                all(isinstance(t, str) and 0 < len(t.strip()) <= 42 for t in row[1]) and
                len({t.strip().casefold() for t in row[1]}) == 3 and row[2] in ('A','B','C')):
            raise ValueError(f'Controlla la domanda {i}.')
        result.append((row[0].strip(), tuple(t.strip() for t in row[1]), row[2]))
    return tuple(result)


class Game:
    def __init__(self, questions=DEFAULT, clock=time.monotonic):
        self.questions = questions
        self.clock = clock
        self.turn = 0
        self.phase = 'attesa'
        self.kind = 'poll'
        self.question = POLL
        self.number = 0
        self.votes = {}
        self.scores = dict.fromkeys(TEAMS, 0)
        self.eligible = TEAMS
        self.digital = self.manual = 0
        self.deadline = None
        self.left = None

    @property
    def leaders(self):
        return [team for team in TEAMS if self.scores[team] == max(self.scores.values())]

    def expire(self):
        if self.phase == 'aperto' and self.deadline is not None:
            self.left = max(0, self.deadline - self.clock())
            if not self.left:
                self.phase = 'chiuso'
                self.deadline = None

    def start(self, action):
        if self.phase not in ('attesa', 'esito'):
            return
        if action == 'open' and not self.number:
            self.kind, self.question = 'poll', POLL
            self.left = None
        elif action == 'quiz' and self.number < 5:
            self.kind, self.question = 'quiz', self.questions[self.number]
            self.number += 1
            self.left = 20
        elif action == 'tie' and self.number == 5 and self.kind == 'quiz':
            self.kind, self.question = 'tie', self.questions[5]
            self.left = 20
            if len(self.leaders) > 1:
                self.eligible = tuple(self.leaders)
            else:
                self.kind = 'practice'
        else:
            return
        self.turn += 1
        self.votes.clear()
        self.phase = 'aperto'
        self.deadline = self.clock()+self.left if self.left else None

    def control(self, action):
        self.expire()
        if action in ('open', 'quiz', 'tie'):
            self.start(action)
        elif action == 'pause' and self.phase == 'aperto':
            self.deadline = None
            self.phase = 'pausa'
        elif action == 'resume' and self.phase == 'pausa':
            self.deadline = self.clock()+self.left if self.left else None
            self.phase = 'aperto'
        elif action == 'manual' and self.phase in ('aperto','pausa','chiuso'):
            self.phase = 'cartelli'
            self.deadline = None
        elif action == 'close' and self.phase in ('aperto','pausa','cartelli'):
            self.phase = 'chiuso'
            self.deadline = None
        elif action == 'reveal' and self.phase == 'chiuso':
            self.phase = 'esito'
            if self.kind in ('quiz', 'tie'):
                for team, answer in self.votes.items():
                    if answer == self.question[2]:
                        self.scores[team] += 1
        elif action == 'podium' and self.number == 5 and self.phase == 'esito':
            self.phase = 'podio'
        elif action == 'end':
            self.phase = 'fine'
            self.votes.clear()
            self.scores.clear()
            self.digital = self.manual = 0

    def vote(self, team, choice, manual):
        self.expire()
        if team not in self.eligible or choice not in tuple('ABC'[:len(self.question[1])]):
            return {'error':'Voto non autorizzato.'}
        if team not in self.votes:
            if self.phase != ('cartelli' if manual else 'aperto'):
                return {'error':'Canale di voto chiuso.'}
            self.votes[team] = choice
            if self.kind == 'quiz':
                if manual:
                    self.manual += 1
                else:
                    self.digital += 1
        return {'ack':self.votes[team], 'turn':self.turn}

    def public(self):
        self.expire()
        result = dict(phase=self.phase, turn=self.turn, count=len(self.votes), kind=self.kind,
                      number=self.number, eligible=self.eligible)
        if self.phase == 'podio':
            result.update(scores=self.scores.copy(), winners=self.leaders)
            return result
        result.update(prompt=self.question[0], choices=self.question[1])
        if self.phase in ('aperto','pausa') and self.left is not None:
            result['remaining'] = math.ceil(self.left)
        if self.phase == 'esito':
            if self.kind == 'poll':
                result['totals'] = [list(self.votes.values()).count(c) for c in 'AB']
            else:
                result.update(correct=self.question[2], scores=self.scores.copy())
        return result
