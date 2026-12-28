"""Arena. Tickets, assignments and per-seat results never enter the event backup."""
import secrets
from telecomando import require

RANDOM = secrets.SystemRandom()
PRIZES = ('Ambo', 'Terno', 'Quaterna', 'Cinquina', 'Tombola')


def team_of(seat):
    return (seat - 1) % 3


def tally(votes, team=team_of):
    """One response per team. A shared lead or an empty team abstains."""
    counts = [[0] * 3 for _ in range(3)]
    for seat, choice in votes.items():
        counts[team(seat)][choice] += 1
    return [row.index(max(row)) if row.count(max(row)) == 1 else None for row in counts]


def ticket():
    # Three rows of five. Every decade appears, in ascending order down its column.
    cols = list(range(9))
    RANDOM.shuffle(cols)
    card = [[0]*9 for _ in range(3)]
    for i, row in enumerate(card):
        fixed = cols[i*3:i*3+3]
        for c in fixed + RANDOM.sample([c for c in cols if c not in fixed], 2):
            row[c] = 1
    for c in range(9):
        rows = [r for r in card if r[c]]
        pool = range(max(1, c*10), 91 if c == 8 else c*10+10)
        for row, n in zip(rows, sorted(RANDOM.sample(pool, len(rows)))):
            row[c] = n
    return card


class Tombola:
    def __init__(self):
        self.key = None
        self.visible = False
        self.cards = {}
        self.drawn = []
        self.prizes = []

    def enroll(self, seat):
        if self.key and not self.drawn and seat not in self.cards:
            card = ticket()
            while card in self.cards.values():
                card = ticket()
            self.cards[seat] = card

    def sync(self, board, seats):
        if board is None:
            self.visible = False
            return
        require(isinstance(board, dict) and {'id','drawn'} <= set(board) <= {'id','drawn','smorfia','manual'})
        require(type(board.get('smorfia', False)) is bool)
        key, drawn = board['id'], board['drawn']
        require(isinstance(key, str) and len(key)==36 and key.isascii())
        require(isinstance(drawn, list) and len(drawn)<=90 and
                all(type(n) is int and 1<=n<=90 for n in drawn) and len(set(drawn))==len(drawn))
        manual = board.get('manual')
        if 'manual' in board:
            require(isinstance(manual, list) and len(manual)==len(PRIZES))
            for item, minimum in zip(manual, (2,3,4,5,15)):
                if item is not None:
                    require(isinstance(item,list) and len(item)==2 and type(item[0]) is int and
                            item[0] in drawn[minimum-1:] and isinstance(item[1],str) and
                            len(item[1])<=24 and item[1].isprintable())
        if self.key != key:
            self.__init__()
            self.key = key
            if not drawn:
                for s in seats:
                    if not s['blocked']:
                        self.enroll(s['seat'])
        require(drawn[:len(self.drawn)]==self.drawn)
        self.manual = manual
        self.smorfia = board.get('smorfia', False)
        self.visible = True
        # A missed refresh may deliver several draws. Award equal finishes together.
        for n in drawn[len(self.drawn):]:
            self.drawn.append(n)
            hits = set(self.drawn)
            index = len(self.prizes)
            if index == len(PRIZES):
                continue
            winners = []
            for seat, card in self.cards.items():
                lines = [sum(x in hits for x in row) for row in card]
                if (sum(lines)==15 if index==4 else max(lines)>=index+2):
                    winners.append(seat)
            if winners:
                self.prizes.append(dict(name=PRIZES[index], at=n, seats=winners))

    def status(self):
        if self.visible:
            return dict(id=self.key, count=len(self.cards), step=len(self.drawn), prizes=self.prizes.copy())

    def guest(self, seat):
        if self.visible:
            return dict(card=self.cards.get(seat), drawn=self.drawn.copy(), prizes=self.prizes.copy(),
                        **({'manual': self.manual} if self.manual else {}),
                        **({'smorfia': True} if self.smorfia else {}))


class Village:
    """The host owns the phase and roles. Only the authenticated seat may cast a vote."""
    def __init__(self):
        self.key = None
        self.visible = False

    def sync(self, data, seats):
        if data is None:
            self.visible = False
            return
        require(isinstance(data, dict) and set(data)-{'clues'} == {'id', 'step', 'players', 'phase', 'sealed'})
        key, step, phase = data['id'], data['step'], data['phase']
        require(isinstance(key, str) and len(key)==36 and key.isascii())
        require(type(step) is int and step>=0 and type(data['sealed']) is bool)
        require(phase in ('deal', 'night', 'talk', 'vote', 'end'))
        rows = data['players']
        require(isinstance(rows, list) and 5<=len(rows)<=20)
        members = {user['seat'] for user in seats}
        people = {}
        for row in rows:
            require(isinstance(row, list) and len(row)==3)
            seat, role, alive = row
            require(type(seat) is int and seat in members and seat not in people)
            require(role in ('wolf', 'local', 'guard', 'seer', 'medium', 'mayor') and type(alive) is bool)
            people[seat] = (role, alive)
        clues = {}
        require(isinstance(data.get('clues', []),list))
        for pair in data.get('clues', []):
            require(isinstance(pair,list) and len(pair)==2)
            who, text = pair
            require(type(who) is int and who in people and who not in clues and
                    people[who] in (('seer', True), ('medium', True)) and
                    isinstance(text,str) and text.isprintable() and len(text)<=96)
            clues[who] = text
        if key==self.key:
            require(step>=self.step)
            require({n: p[0] for n,p in people.items()}=={n: p[0] for n,p in self.people.items()})
            if step==self.step:
                require(people==self.people and phase==self.phase and (not self.sealed or data['sealed']))
        if key!=self.key or step!=self.step:
            self.votes = {}
        self.clues = clues
        self.key, self.step, self.phase = key, step, phase
        self.people, self.sealed, self.visible = people, data['sealed'], True

    def targets(self, seat):
        role, alive = self.people.get(seat, (None, False))
        if not alive or self.sealed:
            return []
        seats = [n for n,(_,active) in self.people.items() if active]
        if self.phase=='vote':
            return [n for n in seats if n!=seat]
        if self.phase=='night':
            if role=='seer':
                return [n for n in seats if n!=seat]
            if role=='wolf':
                return [n for n in seats if self.people[n][0]!='wolf']
            if role=='guard':
                return seats
        return []

    def cast(self, seat, data):
        require(set(data)=={'op','token','id','step','choice'} and type(data['step']) is int)
        if not self.visible or data['id']!=self.key or data['step']!=self.step or self.sealed:
            return 'closed'
        choice = data['choice']
        require(type(choice) is int and choice in self.targets(seat))
        if self.votes.setdefault(seat, choice)!=choice:
            return 'voted'

    def guest(self, seat):
        if self.visible:
            role, alive = self.people.get(seat, (None, False))
            return dict(id=self.key, step=self.step, phase=self.phase, role=role, alive=alive,
                        targets=self.targets(seat), voted=seat in self.votes,
                        **({'clue': self.clues[seat]} if seat in self.clues else {}))

    def status(self):
        if self.visible:
            return dict(id=self.key, step=self.step, count=len(self.votes), sealed=self.sealed,
                        votes=self.votes.copy() if self.sealed else None)
