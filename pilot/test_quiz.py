import json
import tempfile
import unittest
from pathlib import Path
from quiz import DEFAULT, TEAMS, read_questions
from voto import Room


class QuizTests(unittest.TestCase):
    def setUp(self):
        self.now = 0
        self.room = Room(clock=lambda: self.now)
        self.tickets = []
        for team in TEAMS:
            t = self.send('join', team=team, code=self.room.code)['token']
            self.tickets.append(t)
            self.desk('approve', token=t)

    def send(self, action, local=False, **data):
        return self.room.request({'turn':self.room.turn, 'action':action, **data}, local)

    def desk(self, action, **data):
        return self.send(action, True, admin=self.room.admin, **data)

    def answer(self, i, choice, **data):
        return self.send('vote', token=self.tickets[i], choice=choice, **data)

    def series(self, misses):
        for number, (_, _, correct) in enumerate(DEFAULT[:5], 1):
            self.now += 10
            self.assertEqual(self.desk('quiz')['number'],number)
            for i in range(3):
                choice = 'AB'['A' == correct] if number <= misses[i] else correct
                self.assertEqual(self.answer(i,choice)['ack'],choice)
            self.desk('close')
            self.desk('reveal')

    def test_captain_seat_is_independent_of_question(self):
        for number in range(1,6):
            self.now+=10
            self.desk('quiz')
            public=self.send('watch')
            self.assertNotIn('seat',public)
            for seat,token in enumerate(self.tickets,1):
                state=self.send('state',token=token)
                self.assertEqual((state['seat'],state['number']),(seat,number))
                self.assertEqual(state['prompt'],public['prompt'])
            self.desk('close')
            self.desk('reveal')

    def test_round_private_and_receipt(self):
        self.desk('quiz')
        self.assertIn('error',self.answer(0,'D'))
        self.assertEqual(self.answer(0,'B'),self.answer(0,'C'))
        self.assertEqual(self.send('state',token=self.tickets[0])['ack'],'B')
        self.assertIsNone(self.send('state',token=self.tickets[1])['ack'])
        for action in ('reveal','podium','close','end'):
            self.assertEqual(self.send(action,token=self.tickets[0])['phase'],'aperto')
        self.desk('close')
        for data in (self.send('watch'),self.send('state',token=self.tickets[0])):
            self.assertFalse({'correct','pending','missing','stats','scores','code','totals'} & data.keys())
        score=self.desk('reveal')['scores']
        self.assertEqual(score,dict(Verde=1,Blu=0,Arancio=0))
        self.assertEqual(score,self.desk('reveal')['scores'])
        self.desk('quiz')
        self.assertIn('error',self.answer(0,'A',turn=1))

    def test_pause_deadline_and_manual(self):
        self.assertEqual(self.desk('quiz')['remaining'],20)
        self.now += 8
        self.assertEqual(self.desk('pause')['remaining'],12)
        self.now += 80
        self.assertIn('error',self.answer(0,'B'))
        self.assertEqual(self.desk('resume')['remaining'],12)
        self.now += 11.9
        self.answer(0,'B')
        self.now += .2
        self.assertIn('error',self.answer(1,'B'))
        self.assertEqual(self.send('watch')['phase'],'chiuso')
        self.assertEqual(self.desk('manual')['missing'],['Blu','Arancio'])
        self.assertEqual(self.desk('vote',team='Verde',choice='A')['ack'],'B')
        self.desk('vote',team='Blu',choice='C')
        self.assertEqual(self.answer(1,'B')['ack'],'C')
        self.assertIn('error',self.answer(2,'A'))
        self.desk('close')
        self.assertEqual(self.desk('reveal')['stats'],dict(digital=1,manual=1))

    def test_shared_podium_and_revocation(self):
        self.series([0,0,1])
        self.assertEqual(self.desk('tie')['eligible'],('Verde','Blu'))
        self.assertIn('error',self.answer(2,'C'))
        self.answer(0,'C')
        self.answer(1,'C')
        self.desk('close')
        self.desk('reveal')
        self.assertEqual(self.desk('tie')['phase'],'esito')
        podium=self.desk('podium')
        self.assertEqual(podium['winners'],['Verde','Blu'])
        self.assertEqual(podium['scores'],dict(Verde=6,Blu=6,Arancio=4))
        self.assertEqual(podium['stats'],dict(digital=15,manual=0))
        self.assertEqual(self.desk('quiz')['phase'],'podio')
        self.desk('end')
        self.assertEqual(self.answer(0,'C'),{'phase':'fine'})
        self.assertFalse(self.room.scores or self.room.clients or self.room.votes)

    def test_tie_break_winner(self):
        self.series([1,1,1])
        self.desk('tie')
        self.answer(0,'B')
        self.answer(1,'C')
        self.desk('close')
        self.desk('reveal')
        self.assertEqual(self.desk('podium')['winners'],['Blu'])

    def test_practice_never_adds_points(self):
        self.series([0,1,2])
        self.assertEqual(self.desk('tie')['kind'],'practice')
        self.answer(1,'C')
        self.desk('close')
        self.desk('reveal')
        self.assertEqual(self.desk('podium')['scores'],dict(Verde=5,Blu=4,Arancio=3))

    def test_local_questions(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/'data.json'
            path.write_text(json.dumps(DEFAULT),encoding='utf-8-sig')
            self.assertEqual(read_questions(path),DEFAULT)
            for bad in ([], DEFAULT[:5], [('', ['a','b','c'],'A')]*6,
                        [('x',['uno',' UNO ','tre'],'A')]*6,[('x',['a','b','c'],'Z')]*6):
                path.write_text(json.dumps(bad))
                with self.assertRaises(ValueError):
                    read_questions(path)
            path.write_text(' '*33000)
            with self.assertRaises(ValueError):
                read_questions(path)
