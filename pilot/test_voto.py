import concurrent.futures
import json
import threading
import unittest
import urllib.request
from voto import Room, serve, TEAMS


class Probe(unittest.TestCase):
    def setUp(self):
        self.room = Room()
        self.api = serve(self.room, ('127.0.0.1', 0), True)
        threading.Thread(target=self.api.serve_forever, daemon=True).start()
        self.addCleanup(self.api.server_close)
        self.addCleanup(self.api.shutdown)

    def call(self, action, **args):
        body = json.dumps(dict(action=action, turn=self.room.turn, **args)).encode()
        with urllib.request.urlopen(urllib.request.Request(
                self.api.url+'/api', body, {'Content-Type': 'application/json'}), timeout=8) as response:
            return json.load(response)

    def admin(self, action, **args):
        return self.call(action, admin=self.room.admin, **args)

    def join(self, i):
        return self.call('join', team=TEAMS[i % 3], code=self.room.code)['token']

    def test_vote(self):
        a, b, c = [self.join(i) for i in range(3)]
        self.admin('open')
        self.assertIn('error', self.call('vote', token=a, choice='B'))
        for key in (a, b, c):
            self.admin('approve', token=key)
        self.assertEqual('A', self.call('vote', token=a, choice='A')['ack'])
        self.assertEqual('A', self.call('vote', token=a, choice='B')['ack'])
        self.admin('pause')
        self.assertEqual('A', self.call('state', token=a)['ack'])
        self.assertIn('error', self.call('vote', token=b, choice='A'))
        self.admin('resume')
        self.call('vote', token=b, choice='B')
        self.admin('manual')
        self.assertIn('error', self.call('vote', token=c, choice='B'))
        self.assertEqual(['Arancio'], self.admin('state')['missing'])
        self.admin('vote', team='Arancio', choice='A')
        self.admin('close')
        self.assertNotIn('totals', self.call('watch'))
        self.assertNotIn('pending', self.call('state', token=c))
        self.assertEqual([2, 1], self.admin('reveal')['totals'])
        self.admin('open')
        self.assertIn('error', self.room.request(dict(token=c, choice='A', turn=1, action='vote')))
        self.assertEqual(0, self.call('watch')['count'])
        self.admin('end')
        self.assertFalse(self.room.clients or self.room.votes or self.room.code)

    def test_access(self):
        self.assertIn('error', self.call('join', code='000000', team='Blu'))
        a = self.join(0)
        self.call('open', token=a)
        self.assertEqual('attesa', self.room.phase)
        self.room.request(dict(action='open', turn=0, admin=self.room.admin), local=False)
        self.assertEqual('attesa', self.room.phase)
        self.admin('reject', token=a)
        self.assertTrue(self.call('state', token=a)['expired'])
        with self.assertRaises(urllib.error.HTTPError) as error:
            urllib.request.urlopen(self.api.url+'/voto.py')
        self.assertEqual(404, error.exception.code)

    def load_room(self, size):
        with concurrent.futures.ThreadPoolExecutor(max_workers=size) as pool:
            clients = list(pool.map(self.join, range(size)))
            for key in clients[:3]:
                self.admin('approve', token=key)
            self.admin('open')
            results = list(pool.map(lambda key: self.call('vote', token=key, choice='B'), clients))
            self.assertEqual(3, sum('ack' in reply for reply in results))
            self.assertEqual(3, self.call('watch')['count'])
            self.assertEqual(size, len(set(clients)))
            if size == 50:
                self.assertIn('error', self.call('join', code=self.room.code, team='Blu'))

    def test_20(self):
        self.load_room(20)

    def test_50(self):
        self.load_room(50)

    def test_simultaneous(self):
        a = self.join(0)
        self.admin('approve', token=a)
        self.admin('open')
        with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
            self.assertEqual(1, len(set(pool.map(lambda c: self.call('vote', token=a, choice=c)['ack'], 'AB'*5))))
        self.assertEqual(1, self.call('watch')['count'])
        self.assertTrue(any('error' in self.call('state', token=a) for _ in range(25)))


if __name__ == '__main__':
    unittest.main()
