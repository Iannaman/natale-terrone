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
        require(isinstance(board, dict) and set(board) == {'id', 'drawn'})
        key, drawn = board['id'], board['drawn']
        require(isinstance(key, str) and len(key)==36 and key.isascii())
        require(isinstance(drawn, list) and len(drawn)<=90 and
                all(type(n) is int and 1<=n<=90 for n in drawn) and len(set(drawn))==len(drawn))
        if self.key != key:
            self.__init__()
            self.key = key
            if not drawn:
                for s in seats:
                    if not s['blocked']:
                        self.enroll(s['seat'])
        require(drawn[:len(self.drawn)]==self.drawn)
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
            return dict(card=self.cards.get(seat), drawn=self.drawn.copy(), prizes=self.prizes.copy())
