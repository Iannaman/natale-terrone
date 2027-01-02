"""Public access is independent from the DJ. All clients use isolated loopback servers."""
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path
import json
import os
import re
import sys
import threading
import unittest
from urllib.request import urlopen, Request
from urllib.error import HTTPError

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'collaudo' if (ROOT/'collaudo').is_dir() else ROOT))
import stagebrio as sb
import pubblico as live
import telecomando as tel
sys.path.pop(0)


class LiveRoomTests(unittest.TestCase):
    def setUp(self):
        self.now=200
        self.room=live.Room(lambda:self.now)
        data=self.room.request(True,dict(op='open'))
        self.host=data['token']
        self.code=data['code']
        self.game=dict(turn=1,kind='quiz',phase='open',left=20000,prompt='Due più due?',options=['4','5','6'])
        self.sync()

    def sync(self,**changes):
        args=dict(op='sync',token=self.host,admit=True,cheers=True,songs=True,quiet=False,game=self.game)
        return self.room.request(True,{**args,**changes})

    def join(self):
        return self.room.request(False,dict(op='join',code=self.code))['token']

    def post(self,key,op='poll',**params):
        return self.room.request(False,dict(token=key,op=op,**params))

    def test_vote_once_across_sixty_seats_and_no_early_solution(self):
        tokens=[self.join() for _ in range(60)]
        self.assertEqual(self.room.request(False,dict(op='join',code=self.code))['error'],'full')
        def choose(i):
            return self.post(tokens[i],'answer',turn=1,choice=i%3)['game']
        with ThreadPoolExecutor(max_workers=16) as pool:
            result=list(pool.map(choose,list(range(60))*2))
        self.assertTrue(all('correct' not in row and 'totals' not in row for row in result))
        self.assertEqual(self.post(tokens[0],'answer',turn=1,choice=2)['error'],'voted')
        self.assertEqual(self.sync()['answered'],60)
        self.game.update(phase='closed')
        self.assertIsNone(self.sync()['totals'])
        self.game.update(phase='revealed',correct=0)
        self.assertEqual(self.sync()['totals'],[20,20,20])
        g=self.post(tokens[0])['game']
        self.assertEqual((g['correct'],g['mine'],g['totals']),(0,0,[20,20,20]))

    def test_pause_resume_deadline_stale_answer_and_blackout(self):
        ticket=self.join()
        self.game.update(phase='paused',left=1400)
        self.sync()
        self.assertEqual(self.post(ticket,'answer',turn=1,choice=0)['error'],'closed')
        self.now+=4
        self.sync(quiet=True)
        self.assertEqual(self.post(ticket),{'quiet':True})
        self.assertEqual(self.post(ticket,'cheer',kind='fire'),{'quiet':True})
        self.game.update(phase='open')
        self.sync()
        self.now+=1.5
        self.assertEqual(self.post(ticket,'answer',turn=1,choice=1)['error'],'closed')
        self.sync()
        self.assertEqual(self.post(ticket)['game']['phase'],'closed')
        self.game.update(turn=2,kind='poll',options=['Sì','No'])
        self.sync()
        self.assertEqual(self.post(ticket,'answer',turn=1,choice=0)['error'],'closed')
        self.assertEqual(self.post(ticket,'answer',turn=2,choice=1)['game']['mine'],1)
        self.game.update(phase='revealed')
        self.sync()
        self.assertEqual(self.post(ticket)['game']['totals'],[0,1])
        self.assertNotIn('correct',self.post(ticket)['game'])

    def test_rate_limits_moderation_and_revocation(self):
        one,two=self.join(),self.join()
        self.post(one,'cheer',kind='heart')
        self.assertEqual(self.post(one,'cheer',kind='heart')['error'],'later')
        self.assertEqual(self.sync()['reactions']['heart'],1)
        self.sync(cheers=False,songs=False,admit=False)
        self.assertEqual(self.room.request(False,dict(op='join',code=self.code))['error'],'locked')
        self.assertEqual(self.post(one,'song',title='Riservato')['error'],'later')
        self.sync()
        self.assertEqual(self.post(one,'song',title='Riservato')['song'],'new')
        self.assertEqual(self.post(one,'song',title='Altra')['error'],'later')
        self.assertNotIn('Riservato',json.dumps(self.post(two)))
        self.sync(review=dict(id=1,status='queued'))
        self.assertEqual(self.post(one)['song'],'queued')
        self.assertFalse(self.sync(review=dict(id=1,status='archive'))['requests'])
        self.assertEqual(self.post(one)['song'],'archive')
        self.post(two,'song',title='Brano')
        self.sync(review=dict(id=2,status='block'))
        self.assertRaises(tel.Denied,self.post,two)
        self.assertEqual(self.sync()['online'],1)
        self.room.request(True,dict(op='stop',token=self.host))
        self.assertRaises(tel.Denied,self.post,one)
        self.assertFalse(self.room.requests or self.room.seats or self.room.votes)

    def test_expiry_codes_and_untrusted_fields(self):
        ticket=self.join()
        for _ in range(8):
            self.assertEqual(self.room.request(False,dict(op='join',code='bad'))['error'],'code')
        self.assertEqual(self.room.request(False,dict(op='join',code=self.code))['error'],'later')
        self.assertRaises(tel.Denied,self.post,ticket,'sync')
        self.assertRaises(tel.Denied,self.post,self.host)
        self.assertRaises(tel.Denied,self.post,ticket,'song',title='x'*81)
        self.assertRaises(tel.Denied,self.post,ticket,'answer',turn=1,choice=0,seat=2)
        self.assertRaises(tel.Denied,self.post,ticket,'answer',turn=1,choice=True)
        self.assertRaises(tel.Denied,self.sync,game={**self.game,'correct':1})
        self.assertRaises(tel.Denied,self.sync,game={**self.game,'kind':'mime'})
        self.now+=4
        self.assertEqual(self.post(ticket),{'quiet':True})
        self.now+=9
        self.assertRaises(tel.Denied,self.post,ticket)
        self.assertFalse(self.room.host or self.room.seats)



    def test_team_plurality_abstention_and_reveal(self):
        seats=[self.join() for _ in range(9)]
        self.game.update(turn=2,kind='sfida')
        self.assertEqual(self.sync()['teams'],[3]*3)
        for i,k in enumerate(seats):
            self.assertEqual(self.post(k)['team'],i%3)
        for i,choice in [(0,2),(3,2),(6,1),(1,0),(4,1)]:
            answer=self.post(seats[i],'answer',turn=2,choice=choice)['game']
            self.assertNotIn('answers',answer)
            self.assertNotIn('scores',answer)
        self.assertIsNone(self.sync()['answers'])
        self.game.update(phase='closed')
        self.assertEqual(self.sync()['answers'],[2,None,None])
        self.assertNotIn('answers',self.post(seats[0])['game'])
        self.game.update(phase='revealed',answers=[2,None,None],scores=[3,0,1],correct=2)
        self.sync()
        self.assertEqual(self.post(seats[2])['game']['scores'],[3,0,1])
        self.assertRaises(tel.Denied,self.sync,game={**self.game,'answers':[2,4,0]})

    def test_card_layout_sixty_seats_and_no_client_draw(self):
        board=dict(id='a'*36,drawn=[])
        self.sync(game=None,board=board)
        seats=[self.join() for _ in range(60)]
        cards=[self.post(k)['board']['card'] for k in seats]
        self.assertEqual(self.sync(game=None,board=board)['board']['count'],60)
        self.assertEqual(len(set(map(str,cards))),60)
        for card in cards:
            self.assertEqual(len(card),3)
            self.assertEqual(len({n for row in card for n in row if n}),15)
            for row in card:
                self.assertEqual(len(row),9)
                self.assertEqual(sum(bool(n) for n in row),5)
            for c,col in enumerate(zip(*card)):
                numbers=[n for n in col if n]
                self.assertTrue(numbers)
                self.assertTrue(all(1<=n<=90 and min(n//10,8)==c for n in numbers))
                self.assertEqual(numbers,sorted(numbers))
        self.assertRaises(tel.Denied,self.post,seats[0],'draw',n=90)
        for drawn in ([1,1],[False],[0],[91]):
            self.assertRaises(tel.Denied,self.sync,game=None,board=dict(board,drawn=drawn))
        self.assertIsNone(self.sync(game=None)['board'])
        self.assertIsNone(self.post(seats[0])['board'])
        self.sync(game=None,board=board)
        self.assertEqual(self.post(seats[0])['board']['card'],cards[0])
        self.sync(game=None,board=board,quiet=True)
        self.assertEqual(self.post(seats[0]),{'quiet':True})

    def test_manual_claims_and_stale_game_cannot_hide_board(self):
        token=self.join()
        board=dict(id='a'*36,drawn=[])
        self.sync(game=dict(self.game,turn=2))
        self.sync(game=None,board=board)
        card=self.post(token)['board']['card']
        board['drawn']=[n for n in card[0] if n][:2]
        board['manual']=[[board['drawn'][1],'Anna'],None,None,None,None]
        self.sync(game=None,board=board)
        before=self.post(token)['board']
        self.assertEqual(before['manual'],board['manual'])
        self.assertEqual(len(before['prizes']),1)
        self.assertRaises(tel.Denied,self.sync)
        self.assertEqual(self.post(token)['board'],before)
        self.assertRaises(tel.Denied,self.sync,game=None,board=dict(board,manual=[None]*4+[[1,'Pippo']]))
        del board['manual']
        self.sync(game=None,board=board)
        after=self.post(token)['board']
        self.assertNotIn('manual',after)
        self.assertEqual(before['prizes'],after['prizes'])

    def test_village_spies_and_guest_clues_are_isolated(self):
        keys=[self.join() for _ in range(6)]
        group=dict(id='a'*36,phase='night',step=1,sealed=False,
                   players=[[i+1,role,True] for i,role in enumerate(['wolf','guard','seer','medium','mayor'])])
        self.sync(game=None,village=group)
        self.assertEqual(self.post(keys[2])['village']['targets'],[1,2,4,5])
        self.assertRaises(tel.Denied,self.post,keys[2],'village',id=group['id'],step=1,choice=3)
        self.post(keys[2],'village',id=group['id'],step=1,choice=1)
        group.update(phase='talk',step=2,clues=[[3,'Indizio privato']])
        self.sync(game=None,village=group)
        for i,k in enumerate(keys):
            self.assertEqual(self.post(k)['village'].get('clue'),'Indizio privato' if i==2 else None)
        self.assertRaises(tel.Denied,self.sync,game=None,village=dict(group,clues=[[2,'Privato']]))
        self.assertEqual(self.post(keys[2])['village']['clue'],'Indizio privato')

    def test_village_private_seats_sealing_and_stale_votes(self):
        keys=[self.join() for _ in range(5)]
        roles=['wolf','guard','local','local','local']
        group=dict(id='a'*36,phase='night',step=1,sealed=False,
                   players=[[i+1,role,True] for i,role in enumerate(roles)])
        def sync():
            return self.sync(game=None,village=group)['village']
        self.assertRaises(tel.Denied,self.sync,village=group)
        self.assertEqual(sync()['count'],0)
        late=self.join()
        self.assertIsNone(self.post(late)['village']['role'])
        for key,role in zip(keys,roles):
            v=self.post(key)['village']
            self.assertEqual(v['role'],role)
            self.assertEqual(set(v),{'id','phase','step','alive','role','voted','targets'})
        def cast(key,choice,**extra):
            return self.post(key,'village',id=group['id'],step=1,choice=choice,**extra)
        self.assertRaises(tel.Denied,cast,keys[0],1)
        self.assertRaises(tel.Denied,cast,keys[2],4)
        self.assertRaises(tel.Denied,cast,late,2)
        self.assertRaises(tel.Denied,cast,keys[0],3,seat=2)
        self.assertTrue(cast(keys[0],3)['village']['voted'])
        self.assertEqual(cast(keys[0],4)['error'],'voted')
        self.assertTrue(cast(keys[1],3)['village']['voted'])
        self.assertIsNone(sync()['votes'])
        self.sync(game=None)
        self.assertIsNone(self.post(keys[0])['village'])
        group['sealed']=True
        self.assertEqual(sync()['votes'],{1:3,2:3})
        self.assertEqual(cast(keys[0],3)['error'],'closed')
        group.update(step=3,phase='vote',sealed=False)
        group['players'][2][2]=False
        self.assertEqual(sync()['count'],0)
        self.assertEqual(cast(keys[1],4)['error'],'closed')
        self.assertEqual(self.post(keys[2])['village']['targets'],[])
        self.assertEqual(self.post(keys[0])['village']['targets'],[2,4,5])

    def test_tombola_same_card_and_awards_across_modes(self):
        key=self.join()
        board=dict(id='c'*36,drawn=[])
        self.sync(game=None,board=board)
        card=self.post(key)['board']['card']
        board['drawn']=sorted(x for row in card for x in row if x)
        self.sync(game=None,board=board)
        original=self.post(key)['board']
        self.assertEqual(len(original['prizes']),5)
        self.sync(game=None,board=dict(board,smorfia=True))
        self.assertEqual(self.post(key)['board'],dict(original,smorfia=True))
        self.sync(game=None,board=board)
        self.assertEqual(self.post(key)['board'],original)
        self.assertRaises(tel.Denied,self.sync,game=None,board=dict(board,smorfia=1))

    def test_tombola_shared_prizes_late_entry_and_restart(self):
        first,second=self.join(),self.join()
        board=dict(id='b'*36,drawn=[])
        self.sync(game=None,board=board)
        # Controlled cards share a complete row to exercise simultaneous prizes.
        self.room.board.cards[1]=[[1,10,20,30,40],[2,11,21,31,41],[3,12,22,32,42]]
        self.room.board.cards[2]=[[1,10,20,30,40],[4,14,24,34,44],[5,15,25,35,45]]
        board['drawn']=[1]
        self.sync(game=None,board=board)
        late=self.join()
        self.assertIsNone(self.post(late)['board']['card'])
        board['drawn']+=list(range(2,91))
        for _ in range(2):
            data=self.sync(game=None,board=board)['board']
            self.assertEqual([p['name'] for p in data['prizes']],['Ambo','Terno','Quaterna','Cinquina','Tombola'])
            self.assertEqual(data['prizes'][0]['seats'],[1,2])
            self.assertEqual(data['prizes'][-1],dict(name='Tombola',at=42,seats=[1]))
        self.assertRaises(tel.Denied,self.sync,game=None,board=dict(board,drawn=[3]))
        self.assertEqual(set(self.post(second)['board']),{'card','drawn','prizes'})
        data=self.sync(game=None,board=dict(id='d'*36,drawn=[]))['board']
        self.assertEqual((data['count'],data['prizes']),(3,[]))
        self.room.request(True,dict(op='stop',token=self.host))
        self.assertFalse(self.room.board.cards)




    def test_receipt_reuses_confirmed_vote_with_closed_admissions_and_full_room(self):
        def join():
            return self.room.request(False,dict(op='join',room=self.room.lobby,
                                     code=self.code,receipt='4'*32))
        with ThreadPoolExecutor(max_workers=8) as pool:
            result=list(pool.map(lambda _:join(),range(12)))
        token=result[0]['token']
        self.assertEqual({row['token'] for row in result},{token})
        self.assertEqual(sum(r.get('resumed',False) for r in result),11)
        self.post(token,'answer',turn=1,choice=2)
        for _ in range(59):
            self.join()
        self.assertEqual(self.room.request(False,dict(op='lobby'))['state'],'full')
        self.assertEqual(join()['seat'],1)
        self.sync(admit=False)
        self.assertTrue(join()['resumed'])
        self.assertEqual(self.post(token)['game']['mine'],2)
        self.assertEqual(self.sync()['answered'],1)
        self.assertNotIn('receipt',json.dumps(self.post(token)))
        self.assertNotIn('4'*32,json.dumps(self.sync()))

    def test_receipt_rejects_revoked_or_wrong_room_and_requires_pin(self):
        lobby=self.room.request(False,dict(op='lobby'))
        self.assertEqual(set(lobby),{'room','state'})
        self.assertEqual(lobby['state'],'open')
        data=dict(op='join',room=lobby['room'],code=self.code,receipt='b'*32)
        token=self.room.request(False,data)['token']
        self.assertEqual(self.room.request(False,{**data,'code':'bad'})['error'],'code')
        for bad in [None,123,'f'*31,'g'*32,{'x':1}]:
            self.assertRaises(tel.Denied,self.room.request,False,{**data,'receipt':bad})
        self.post(token,'song',title='Musica')
        self.sync(review=dict(id=1,status='block'))
        self.assertEqual(self.room.request(False,data)['error'],'blocked')
        self.assertEqual(self.sync()['away'],0)
        self.room.request(True,dict(op='stop',token=self.host))
        self.assertEqual(self.room.request(False,dict(op='lobby')),dict(room='',state='waiting'))
        self.assertFalse(self.room.receipts)
        new=self.room.request(True,dict(op='open'))
        self.assertEqual(self.room.request(False,{**data,'code':new['code']})['error'],'changed')
        self.assertFalse(self.room.seats)

    def test_background_seat_expiry_and_board_catchup(self):
        data=dict(op='join',code=self.code,room=self.room.lobby,receipt='a'*32)
        token=self.room.request(False,data)['token']
        board=dict(id='d'*36,drawn=[])
        self.sync(game=None,board=board)
        card=self.post(token)['board']['card']
        self.now+=10
        board['drawn']=[x for x in card[0] if x][:2]
        status=self.sync(game=None,board=board,admit=False)
        self.assertEqual((status['online'],status['away']),(0,1))
        self.assertEqual(self.room.request(False,dict(op='lobby'))['state'],'locked')
        self.assertEqual(self.room.request(False,data)['token'],token)
        got=self.post(token)['board']
        self.assertEqual(got['card'],card)
        self.assertEqual(got['prizes'][0]['seats'],[1])
        self.assertEqual(self.sync(game=None,board=board,quiet=True)['away'],0)
        self.assertEqual(self.room.request(False,data)['error'],'locked')
        self.now+=13
        self.assertRaises(tel.Denied,self.post,token)
        self.assertFalse(self.room.receipts or self.room.board.cards)




    def test_evolution_roster_and_restored_seat_never_change_a_live_turn(self):
        clubs=[['Soli','#9bf1d5','★'],['Lune','#94d2ff','◆'],['Comete','#ffe488','⚡']]
        key=self.join()
        self.assertFalse(self.sync(clubs=clubs,move=[1,2])['moved'])
        self.assertEqual(self.post(key)['team'],0)
        data=self.sync(clubs=clubs,game=None,move=[1,2])
        self.assertEqual((data['lineup'],data['teams']),([[1,2]],[0,0,1]))
        self.assertEqual(self.post(key)['clubs'],clubs)
        self.assertNotIn('lineup',self.post(key))
        self.game.update(turn=2,kind='sfida')
        self.sync(clubs=clubs)
        self.post(key,'answer',turn=2,choice=2)
        self.game['phase']='closed'
        data=self.sync(move=[1,0])
        self.assertEqual(data['answers'],[None,None,2])
        self.assertFalse(data['moved'])
        self.assertTrue(self.sync(game=None,move=[1,-1])['moved'])
        self.assertEqual(self.post(key)['team'],0)
        self.assertFalse(self.sync(game=None,move=[55,0])['moved'])
        for bad in [clubs[:2],clubs[:2]+[clubs[0]],clubs[:2]+[['X','bogus','◆']]]:
            self.assertRaises(tel.Denied,self.sync,clubs=bad)
        self.assertRaises(tel.Denied,self.sync,move=[1,3])

    def test_evolution_speed_serializes_first_response_per_team(self):
        tokens=[self.join() for _ in range(60)]
        self.game.update(turn=2,kind='lampo',left=10000)
        self.sync()
        def answer(i):
            return self.post(tokens[i],'answer',turn=2,choice=i%3)
        self.assertNotIn('taken',self.sync())
        answer(2)
        with ThreadPoolExecutor(max_workers=12) as pool:
            result=list(pool.map(answer,[i for i in range(60) if i!=2]))
        self.assertEqual(sum(r.get('error')=='taken' for r in result),57)
        self.assertTrue(self.post(tokens[5])['game']['taken'])
        self.assertNotIn('order',self.post(tokens[5])['game'])
        self.assertIsNone(self.sync()['order'])
        self.game.update(phase='closed')
        data=self.sync()
        self.assertEqual((data['answered'],data['answers'],data['order'][0]),(3,[0,1,2],2))
        self.assertEqual(sorted(data['order']),[0,1,2])
        self.assertEqual(self.sync()['order'],data['order'])
        self.assertNotIn('correct',self.post(tokens[5])['game'])

    def test_evolution_song_tie_and_late_answer(self):
        keys=[self.join() for _ in range(4)]
        self.game.update(turn=2,kind='canzone',options=['Brano A','Brano B','Brano C'])
        self.sync()
        for i,k in enumerate(keys):
            self.post(k,'answer',turn=2,choice=int(i>0))
        self.game['phase']='closed'
        self.assertEqual(self.sync()['answers'],[None,1,1])
        self.assertEqual(self.post(keys[0],'answer',turn=2,choice=1)['error'],'closed')
        self.game.update(phase='revealed',answers=[None,1,1],scores=[0,1,1],correct=1)
        self.sync()
        self.assertEqual(self.post(keys[0])['game']['totals'],[1,3,0])

    def test_evolution_bonus_only_on_reveal_and_roster_changes_next_round(self):
        key=self.join()
        self.sync(game=None,move=[1,2])
        self.game.update(turn=2,kind='lampo',left=10000)
        self.sync()
        self.post(key,'answer',turn=2,choice=0)
        self.game.update(phase='closed',left=0)
        self.sync()
        for field in ('bonus','playedFor','correct'):
            self.assertNotIn(field,self.post(key)['game'])
        self.assertRaises(tel.Denied,self.sync,game={**self.game,'bonus':2})
        self.game.update(phase='revealed',answers=[None,None,0],correct=0,scores=[0,0,2],bonus=2)
        for invalid in [-1,0,True,3]:
            self.assertRaises(tel.Denied,self.sync,game={**self.game,'bonus':invalid})
        self.sync(move=[1,1])
        self.sync()
        data=self.post(key)
        self.assertEqual((data['team'],data['game']['playedFor'],data['game']['bonus']),(1,2,2))
        self.sync(game=dict(turn=3,kind='lampo',phase='open',left=10000,prompt='Due più due?',options=['4','5','6']))
        self.post(key,'answer',turn=3,choice=2)
        self.game.update(turn=3,bonus=-1,answers=[None,2,None])
        self.sync()
        data=self.post(key)['game']
        self.assertEqual((data['playedFor'],data['bonus']),(1,-1))


class LiveIntegration(unittest.TestCase):
    def setUp(self):
        self.pc=sb.LocalServer(('127.0.0.1',0),partial(sb.PublicFiles,directory=ROOT/'dist'))
        self.dj=tel.connect(self.pc,port=0)
        self.pub=live.connect(self.pc,self.dj,port=0)
        for server in [self.pc,self.dj,self.pub]:
            threading.Thread(target=server.serve_forever,daemon=True).start()
            self.addCleanup(server.server_close)
            self.addCleanup(server.shutdown)

    def test_http_separation_and_payload_limits(self):
        url=self.pub.origin
        with urlopen(url+'/') as r:
            self.assertEqual(r.headers['Cache-Control'],'no-store')
            self.assertIn('display-capture=()',r.headers['Permissions-Policy'])
            self.assertIn('StageBrio Live',r.read().decode())
        for path in ('/telefono.html','/pubblico.py','/app.js','/preview','/control','/live'):
            self.assertRaises(HTTPError,urlopen,url+path)
        for base,path,body,origin in [(url,'/control',b'{}',url),(url,'/preview',b'{}',url),
                 (url,'/live',b'{"op":"open"}',url),(self.dj.origin,'/live',b'{}',self.dj.origin),
                 (url,'/live',b'x'*1025,url),(self.pc.origin,'/live',b'{"op":"open"}',url)]:
            req=Request(base+path,body,{'Origin':origin,'Content-Type':'application/json'})
            self.assertRaises(HTTPError,urlopen,req)
        # 60 different phones joining and sending the first choice concurrently.
        def post(server,**args):
            req=Request(server.origin+'/live',json.dumps(args).encode(),
                        {'Origin':server.origin,'Content-Type':'application/json'})
            with urlopen(req,timeout=5) as r:
                return json.load(r)
        state=post(self.pc,op='open')
        self.assertNotIn('qr',state)
        self.assertEqual(state['url'],url+'/')
        game=dict(turn=1,kind='poll',phase='open',left=20000,prompt='Test',options=['A','B'])
        def sync():
            return post(self.pc,op='sync',token=state['token'],game=game,admit=True,quiet=False,songs=True,cheers=True)
        sync()
        def choose(i):
            token=post(self.pub,op='join',code=state['code'])['token']
            return post(self.pub,op='answer',token=token,turn=1,choice=i%2)['game']['mine']
        with ThreadPoolExecutor(max_workers=12) as pool:
            self.assertEqual(sum(pool.map(choose,range(60))),30)
        self.assertEqual(sync()['answered'],60)
        self.assertFalse(self.dj.relay.enabled)
        self.assertRaises(HTTPError,post,self.dj,op='open')

    def test_live_desk_two_guests_and_private_requests(self):
        from playwright.sync_api import sync_playwright
        shots=os.getenv('STAGEBRIO_LIVE_SHOTS')=='1'
        def shot(page,name,selector=None):
            if not shots:
                return
            out=ROOT/'schermate'
            out.mkdir(exist_ok=True)
            page.evaluate("document.fonts.ready")
            target=page
            if selector:
                target=page.locator(selector)
                target.scroll_into_view_if_needed()
            page.mouse.move(1,1)
            target.screenshot(path=out/('live-'+name+'.png'),animations='disabled',caret='hide',timeout=12000)
        # Render the offline QR with an example LAN URL. Requests still use only loopback.
        self.pc.audience_url='https://192.168.10.11:8767/'
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('TEST_CHROMIUM'))
            errors=[]
            try:
                ctx=browser.new_context(viewport=dict(width=1280,height=800),reduced_motion='reduce')
                ctx.set_default_timeout(10000)
                p=ctx.new_page()
                p.on('pageerror',lambda e:errors.append(str(e)))
                p.goto(self.pc.origin+'/')
                p.click('#deskHome')
                self.assertTrue(p.is_hidden('[data-audience]'))
                with p.expect_popup() as pop:
                    p.click('[data-act=pop]')
                r=pop.value
                r.set_viewport_size(dict(width=1024,height=1200))
                r.on('pageerror',lambda e:errors.append(str(e)))
                r.on('dialog',lambda dialog:dialog.accept())
                r.click('[data-layout=simple]')
                r.click('[data-audience]')
                r.click('[data-live-open]')
                r.locator('[data-live-status]').filter(has_text='Stanza attiva').wait_for()
                code=re.search(r'\b[0-9]{6}\b',r.inner_text('[data-live-code]'))[0]
                self.assertNotIn(code,p.inner_text('body'))
                r.click('[data-live-invite]')
                p.wait_for_selector('#liveInvite:not([hidden])')
                self.assertEqual(p.inner_text('#liveCode'),code)
                self.assertEqual(p.inner_text('#liveAddress'),self.pc.audience_url)
                self.assertEqual(p.locator('#liveQr canvas').count(),1)
                # The global stage canvas is fixed. Keep this QR inside its own column.
                for w,h in [(1920,1080),(390,820),(1024,768),(1280,800)]:
                    p.set_viewport_size(dict(width=w,height=h))
                    qr=p.locator('#liveQr canvas').bounding_box()
                    self.assertGreater(qr['width'],min(w,h)*.35)
                    self.assertAlmostEqual(qr['width'],qr['height'],delta=1)
                    for target in ['#liveInvite h2','#liveAddress','#liveCode']:
                        label=p.locator(target).bounding_box()
                        self.assertTrue(qr['x']+qr['width']<label['x'] or qr['y']+qr['height']<label['y'],(w,h,qr,label))
                        self.assertLessEqual(label['x']+label['width'],w)
                        self.assertLessEqual(label['y']+label['height'],h)
                self.assertFalse(self.dj.relay.enabled)
                shot(p,'invite')
                r.check('[data-live-songs]')
                r.check('[data-live-project]')
                def join(width):
                    m=browser.new_page(viewport=dict(width=width,height=820),has_touch=True,device_scale_factor=2)
                    m.set_default_timeout(10000)
                    m.on('pageerror',lambda e:errors.append(str(e)))
                    m.goto(self.pub.origin+'/')
                    m.fill('#pin',code)
                    if width==390:
                        shot(m,'join','#join')
                    m.click('#join button')
                    m.wait_for_selector('#reactions')
                    self.assertTrue(m.evaluate('document.body.scrollWidth<=innerWidth'))
                    return m
                one,two=join(390),join(320)
                r.locator('[data-live-count]').filter(has_text='2 online').wait_for()
                r.uncheck('[data-live-admit]')
                p.wait_for_selector('#liveInvite',state='hidden')
                r.click('[data-live-show]')
                r.click('[data-show-action=slides]')
                p.wait_for_selector('#slidesView:visible')
                one.click('[data-kind=clap]')
                p.locator('#livePulse').filter(has_text='+1').wait_for()
                self.assertIn('👏 1',r.inner_text('[data-live-hearts]'))
                one.fill('#song','La serata perfetta')
                one.click('#request button')
                r.locator('[data-live-queue]').filter(has_text='La serata perfetta').wait_for()
                self.assertNotIn('La serata perfetta',p.inner_text('body'))
                self.assertNotIn('La serata perfetta',two.inner_text('body'))
                shot(r,'desk','[data-live-panel]')
                r.click('[data-review=queued]')
                one.locator('#songState').filter(has_text='in coda').wait_for()
                shot(one,'song')
                r.click('[data-review=archive]')
                r.wait_for_selector('[data-review=archive]',state='detached')
                r.click('[data-live-editor] summary')
                r.fill('[data-live-prompt]','Quale musica mettiamo dopo?')
                r.fill('[data-live-a]','Dance anni 90')
                r.fill('[data-live-b]','Disco anni 80')
                r.click('[data-live-apply]')
                shot(r,'editor','[data-live-editor]')
                r.click('[data-live-editor] summary')
                r.locator('[data-show-action=round]').nth(1).click()
                one.locator('#prompt').filter(has_text='Quale musica').wait_for()
                self.assertIn('Quale musica',p.inner_text('#showScreen'))
                one.click('.choice:first-child')
                two.click('.choice:last-child')
                r.locator('[data-live-votes]').filter(has_text='2 risposte').wait_for()
                self.assertEqual(p.inner_text('#showScreen output'),'Squadre · 0 / 3 risposte')
                one.reload()
                one.wait_for_selector('.choice.chosen')
                self.assertTrue(one.is_disabled('.choice:last-child'))
                self.assertEqual(one.inner_text('#seat'),'Posto 1')
                r.click('[data-show-action=close]')
                one.locator('#state').filter(has_text='Risposte chiuse').wait_for()
                self.assertEqual(one.inner_text('.choice:first-child strong'),'')
                r.click('[data-show-action=reveal]')
                one.locator('#result').filter(has_text='Voti del pubblico').wait_for()
                self.assertEqual(one.inner_text('.choice:first-child strong'),'1')
                p.locator('#liveResult').filter(has_text='B  1').wait_for()
                self.assertEqual(p.locator('#showScreen span').filter(has_text='Squadre · 0').count(),2)
                shot(one,'poll')
                shot(p,'result')
                r.locator('[data-show-action=round]').first.click()
                one.locator('#state').filter(has_text='Quiz').wait_for()
                one.wait_for_selector('.choice:nth-child(3):enabled')
                self.assertEqual(one.locator('.won').count(),0)
                shot(one,'quiz')
                one.click('.choice:nth-child(2)')
                r.locator('[data-live-votes]').filter(has_text='1 risposta').wait_for()
                r.click('[data-show-action=slides]')
                two.locator('#state').filter(has_text='In pausa').wait_for()
                self.assertTrue(two.is_disabled('.choice:first-child'))
                r.click('[data-show-action=resume]')
                two.click('.choice:first-child:enabled')
                r.locator('[data-live-votes]').filter(has_text='2 risposte').wait_for()
                r.click('[data-show-action=close]')
                r.click('[data-show-action=reveal]')
                one.wait_for_selector('.choice.won.chosen')
                self.assertIn('Verde · 0',r.inner_text('[data-pane=show]'))
                shot(one,'quiz-result')
                r.locator('[data-show-action=round]').nth(2).click()
                one.wait_for_selector('.choice',state='detached')
                self.assertNotIn('Suonare la chitarra',one.inner_text('body'))
                r.click('[data-black]')
                one.locator('#prompt').filter(has_text='in pausa').wait_for()
                self.assertTrue(one.is_hidden('#request'))
                r.click('[data-black]')
                one.wait_for_selector('#request')
                r.click('[data-live-end]')
                one.wait_for_selector('#join')
                two.wait_for_selector('#join')
                self.assertFalse(self.pub.audience.host)
                self.assertFalse(self.pub.audience.seats)
                self.assertTrue(r.is_enabled('[data-quiet]'))
                self.assertEqual(errors,[])
            except Exception:
                for context in browser.contexts:
                    for current in context.pages:
                        try:
                            print('Live check',current.evaluate("""()=>[...document.querySelectorAll(
                             '#state,#prompt,#note,#result,#showScreen h2,[data-live-status],[data-live-votes],[data-note],#liveResult'
                            )].filter(el=>el.getClientRects().length).map(el=>el.innerText)"""))
                        except Exception:
                            pass
                print('Live errors',errors)
                raise
            finally:
                browser.close()

    def test_arena_board_backup_full_draw_and_legacy_event(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('TEST_CHROMIUM'))
            try:
                p=browser.new_page()
                p.goto(self.pc.origin+'/')
                data=p.evaluate("""async ()=>{
                  const {StageArena}=await import('./arena.js')
                  const {StagePlan}=await import('./show-plan.js')
                  const plan=StagePlan.fresh(StagePlan.setup('natale'))
                  const old=StagePlan.validate(plan,'natale')
                  plan.steps.push({key:'sfida',seconds:0},{key:'tombola',seconds:0})
                  plan.board=StageArena.fresh()
                  for(let i=0;i<95;i++)StageArena.draw(plan.board)
                  const restored=StagePlan.validate(JSON.parse(JSON.stringify(plan)),'natale')
                  const template=StagePlan.template({show:plan})
                  let failed=0
                  for(const drawn of [[1,1],[0],[91],[1.5],['1']]){
                    try{StagePlan.validate({...plan,board:{...plan.board,drawn}},'natale')}catch{failed++}
                  }
                  StagePlan.start(plan,'sfida',0,0)
                  StagePlan.answer(plan,1,1)
                  const guarded=plan.round.answers[1]===null
                  plan.round.phase='closed'
                  try{StagePlan.reveal(plan)}catch{failed++}
                  plan.round.answers=[1,null,0];plan.round.sealed=true
                  StagePlan.reveal(plan);StagePlan.reveal(plan)
                  const copy=StagePlan.validate(structuredClone(plan),'natale')
                  return [old.board===undefined,template.board===undefined,restored.board.drawn.length,
                    new Set(restored.board.drawn).size,failed,guarded,copy.history.length,StagePlan.scores(copy)]
                }""")
                self.assertEqual(data,[True,True,90,90,6,True,1,[1,0,0]])
            finally:
                browser.close()

    def test_live_desk_village_five_seats(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('TEST_CHROMIUM'))
            try:
                p=browser.new_page()
                p.goto(self.pc.origin+'/')
                p.click('#deskHome')
                with p.expect_popup() as pop:
                    p.click('[data-act=pop]')
                r=pop.value
                r.set_default_timeout(12000)
                r.click('[data-audience]')
                r.click('[data-live-open]')
                r.locator('[data-live-status]').filter(has_text='Stanza attiva').wait_for()
                pin=re.search(r'\b[0-9]{6}\b',r.inner_text('[data-live-code]'))[0]
                guests=[]
                for i in range(5):
                    m=browser.new_page(viewport=dict(width=360,height=800))
                    m.set_default_timeout(12000)
                    m.goto(self.pub.origin+'/')
                    m.fill('#pin',pin)
                    m.click('#join button')
                    m.wait_for_selector('main')
                    guests.append(m)
                r.click('[data-audience]')
                r.click('[data-tab=scene]')
                r.click('[data-tile=lupi]')
                r.click('[data-cue-go]')
                r.click('[data-village-live]:enabled')
                for m in guests:
                    m.wait_for_selector('#village summary')
                    self.assertTrue(m.is_hidden('#village strong'))
                r.click('[data-village-next]:enabled')
                p.locator('#showScreen h2').filter(has_text='Notte').wait_for()
                voters=0
                for m in guests:
                    m.locator('#village h2').filter(has_text='Notte').wait_for()
                    m.click('#village summary')
                    if m.locator('#village button').count():
                        if not voters:
                            m.context.set_offline(True)
                            m.wait_for_selector('#connection')
                            self.assertEqual(m.locator('#village strong').count(),0)
                            m.context.set_offline(False)
                            m.wait_for_selector('#village summary')
                            self.assertTrue(m.is_hidden('#village strong'))
                            m.click('#village summary')
                        m.locator('#village button:enabled').first.click()
                        m.locator('#village p').filter(has_text='Scelta registrata').wait_for()
                        voters+=1
                self.assertEqual(voters,2)
                r.locator('[data-village-status]').filter(has_text='2 / 2').wait_for()
                r.click('[data-village-next]')
                p.locator('#showScreen h2').filter(has_text='Discussione').wait_for()
                self.assertNotIn('Lupo',p.inner_text('#showScreen'))
            finally:
                browser.close()

    def test_live_desk_arena_teams_cards_and_dj(self):
        from playwright.sync_api import sync_playwright
        def shot(target,label):
            if os.getenv('STAGEBRIO_LIVE_SHOTS')!='1':
                return
            out=ROOT/'schermate'
            out.mkdir(exist_ok=True)
            target.screenshot(path=out/('arena-'+label+'.png'),animations='disabled',caret='hide',timeout=12000)
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('TEST_CHROMIUM'))
            errors=[]
            def page(server,w,h):
                t=browser.new_page(viewport=dict(width=w,height=h),reduced_motion='reduce',
                                   has_touch=w<500,device_scale_factor=2 if w<500 else 1)
                t.on('pageerror',lambda e:errors.append(str(e)))
                t.set_default_timeout(12000)
                t.goto(server.origin+'/')
                return t
            try:
                p=page(self.pc,1280,800)
                p.click('#deskHome')
                with p.expect_popup() as pop:
                    p.click('[data-act=pop]')
                r=pop.value
                r.set_viewport_size(dict(width=1024,height=1200))
                r.on('pageerror',lambda e:errors.append(str(e)))
                r.on('dialog',lambda dialog:dialog.accept())
                r.click('[data-layout=simple]')
                r.click('[data-audience]')
                r.click('[data-live-open]')
                r.locator('[data-live-status]').filter(has_text='Stanza attiva').wait_for()
                pin=re.search(r'\b[0-9]{6}\b',r.inner_text('[data-live-code]'))[0]
                guests=[]
                def enter(width,name):
                    m=page(self.pub,width,840)
                    m.fill('#pin',pin)
                    m.click('#join button')
                    m.locator('#side strong').filter(has_text=name).wait_for()
                    guests.append(m)
                enter(390,'Verde')
                enter(320,'Blu')
                r.locator('[data-live-count]').filter(has_text='2 online').wait_for()
                r.click('[data-audience]')
                r.click('[data-mobile]')
                r.click('[data-link]')
                r.locator('[data-pair-status]').filter(has_text='Codice per').wait_for()
                code=re.search(r'\b[0-9]{8}\b',r.inner_text('[data-pair-status]'))[0]
                dj=page(self.dj,390,840)
                dj.fill('#pin',code)
                dj.click('#join button')
                r.click('[data-allow]')
                dj.wait_for_selector('main')
                r.click('[data-mobile]')
                r.click('[data-tab=scene]')
                r.click('[data-group-link=program]')
                r.uncheck('[data-game-toggle=lupi]')
                dj.wait_for_selector('#cue option[value=lupi]',state='detached')
                r.check('[data-game-toggle=lupi]')
                dj.wait_for_selector('#cue option[value=lupi]',state='attached')
                r.click('[data-config]')
                for scene in ['sfida','tombola']:
                    r.click('[data-tile='+scene+']')
                    r.click('[data-cue-add]')
                self.assertTrue(p.is_hidden('#showScreen'))
                r.click('[data-tile=sfida]')
                shot(r.locator('[data-pane=scene]'),'catalog')
                r.click('[data-cue-go]')
                p.locator('#showScreen h2').filter(has_text='Sfida a squadre').wait_for()
                self.assertTrue(p.is_hidden('#showScreen [data-clock]'))
                # A roster refresh must not replace the operator's unsaved question.
                r.click('[data-layout=advanced]')
                editor=r.locator('[data-pane=show] details').filter(has_text='Prepara la domanda')
                editor.locator('summary').click()
                editor.locator('input').first.fill('Bozza privata')
                enter(365,'Arancio')
                r.locator('.arGuide').filter(has_text='Arancio 1').wait_for()
                self.assertEqual(editor.locator('input').first.input_value(),'Bozza privata')
                self.assertNotIn('Bozza privata',p.inner_text('body'))
                r.click('[data-layout=simple]')
                dj.click('[data-key=sfida]:enabled')
                guests[0].wait_for_selector('.choice:enabled')
                shot(guests[0],'challenge')
                self.assertTrue(dj.is_hidden('#teams'))
                self.assertEqual(r.locator('[data-show-action=answer]').count(),0)
                for m,choice in zip(guests,[1,0,1]):
                    m.locator('.choice').nth(choice).click()
                    m.wait_for_selector('.chosen')
                p.locator('#liveResult').filter(has_text='3 risposte').wait_for()
                r.click('[data-show-action=pause]')
                guests[1].locator('#state').filter(has_text='In pausa').wait_for()
                dj.locator('#phase').filter(has_text='Turno in pausa').wait_for()
                r.click('[data-show-action=resume]')
                dj.locator('#phase').filter(has_text='Risposte aperte').wait_for()
                dj.click('[data-key=close]:enabled')
                r.locator('.arGuide').filter(has_text='Verde · B').wait_for()
                self.assertTrue(guests[0].is_hidden('#score'))
                r.click('[data-show-action=reveal]:enabled')
                # Each guest polls on its own schedule. Wait for every handset.
                for m in guests:
                    m.locator('#score').filter(has_text='Verde 1').wait_for()
                    self.assertIn('Blu 0',m.inner_text('#score'))
                    self.assertIn('Arancio 1',m.inner_text('#score'))
                shot(guests[0],'result')
                r.click('[data-show-action=podium]')
                p.locator('#showScreen h2').filter(has_text='Classifica').wait_for()
                self.assertEqual(p.locator('#showScreen .win').count(),2)
                shot(p,'podium')
                # The step is available in both scenes. An enabled button alone
                # does not mean the phone has received the PC's new revision.
                dj.locator('#air').filter(has_text='Podio').wait_for()
                dj.click('#plan summary')
                dj.locator('#step option').filter(has_text='Tombola').wait_for(state='attached')
                dj.select_option('#step',index=dj.locator('#step option').count()-1)
                dj.click('#takeStep:enabled')
                p.wait_for_selector('.arStage')
                r.locator('.arNotice').filter(has_text='3 cartelle').wait_for()
                self.assertEqual(p.locator('.arNumbers li').count(),90)
                guests[0].wait_for_selector('#numbers span')
                card=guests[0].locator('#numbers span').all_text_contents()
                self.assertEqual(sum(bool(n) for n in card),15)
                guests[0].reload()
                guests[0].wait_for_selector('#numbers span')
                self.assertEqual(card,guests[0].locator('#numbers span').all_text_contents())
                dj.click('#plan summary')
                dj.click('[data-key=draw]:enabled')
                p.wait_for_selector('.arNumbers .latest')
                r.select_option('[data-board-mode]','smorfia')
                guests[0].wait_for_selector('#symbol svg')
                self.assertEqual(guests[0].text_content('#symbol figcaption'),p.text_content('.smorfiaCard figcaption'))
                self.assertEqual(card,guests[0].locator('#numbers span').all_text_contents())
                r.select_option('[data-board-mode]','simple')
                guests[0].wait_for_selector('#symbol svg',state='detached')
                self.assertTrue(dj.is_hidden('[data-key=pause]'))
                self.assertTrue(dj.is_hidden('[data-key=close]'))
                for _ in range(16):
                    r.click('[data-draw]:enabled')
                r.wait_for_selector('[data-draw]:enabled')
                count=17
                while not p.locator('.arPrizes .awarded').count() and count<79:
                    r.click('[data-draw]:enabled')
                    r.wait_for_selector('[data-draw]:enabled')
                    count+=1
                progress=f'{count} / 90'
                guests[0].locator('#drawn').filter(has_text=progress).wait_for()
                dj.locator('#drawInfo').filter(has_text=progress).wait_for()
                for surface in (r,p):
                    self.assertTrue(surface.locator('.arPrizes .awarded').first.evaluate("""row=>
                      ['small','strong'].every(tag=>getComputedStyle(row.querySelector(tag)).color===getComputedStyle(row).color)"""))
                called=p.locator('.arNumbers .marked,.arNumbers .latest').all_text_contents()
                self.assertEqual(len(set(called)),count)
                self.assertEqual(set(card)&set(called),set(guests[0].locator('#numbers .hit').all_text_contents()))
                self.assertTrue(guests[1].evaluate('document.body.scrollWidth<=innerWidth'))
                self.assertTrue(p.evaluate("document.querySelector('.arPrizes').getBoundingClientRect().bottom<=innerHeight"))
                r.fill('[data-award-name]','Premio carta')
                r.click('[data-award="0"]')
                guests[0].locator('#prize').filter(has_text='Premio carta').wait_for()
                self.assertIn('Premio carta',p.inner_text('.arPrizes'))
                r.click('[data-award="0"]')
                guests[0].locator('#prize').filter(has_text='Premio carta').wait_for(state='hidden')
                self.assertEqual(len(guests[0].locator('#numbers .hit').all()),len(set(card)&set(called)))
                self.assertTrue(p.locator('.arPrizes .awarded').count())
                shot(p,'board')
                shot(guests[0],'ticket')
                shot(r.locator('.arPanel'),'desk')
                dj.locator('#game').evaluate("e=>e.scrollIntoView({block:'start'})")
                shot(dj,'dj')
                r.click('[data-show-action=slides]')
                guests[0].wait_for_selector('#ticket',state='hidden')
                r.click('[data-show-action=back]')
                guests[0].locator('#drawn').filter(has_text=progress).wait_for()
                self.assertEqual(card,guests[0].locator('#numbers span').all_text_contents())
                r.click('[data-new-board]')
                guests[0].locator('#drawn').filter(has_text='0 / 90').wait_for()
                self.assertEqual(p.locator('.arNumbers .marked,.arNumbers .latest').count(),0)
                r.click('[data-audience]')
                r.click('[data-live-end]')
                guests[0].wait_for_selector('#join')
                self.assertFalse(self.pub.audience.board.cards)
                r.click('[data-draw]:enabled')
                p.wait_for_selector('.arNumbers .latest')
                self.assertEqual(errors,[])
            except Exception:
                for ctx in browser.contexts:
                    for current in ctx.pages:
                        try:
                            print('Arena check',current.evaluate("""()=>[...document.querySelectorAll(
                              '#state,#note,#result,#score,#air,#info,#showScreen h2,#drawInfo,.arNotice,.arGuide,[data-note],[data-live-status],[data-live-votes]'
                            )].filter(el=>el.getClientRects().length).map(el=>el.innerText)"""))
                        except Exception:
                            pass
                print('Arena errors',errors)
                raise
            finally:
                browser.close()

    def test_live_desk_rejoin_after_lost_reply_offline_and_closed_tab(self):
        from playwright.sync_api import sync_playwright
        room=self.pub.audience
        room.now=lambda:200
        access=room.request(True,dict(op='open'))
        # A leading zero, formatted like a copied code, must survive entry.
        room.code='012304'
        game=dict(turn=1,kind='quiz',phase='open',left=20000,prompt='Due più due?',options=['4','5','6'])
        def sync(**changes):
            data=dict(op='sync',token=access['token'],game=game,admit=True,quiet=False,songs=False,cheers=False)
            return room.request(True,{**data,**changes})
        sync()
        out=ROOT/'schermate'
        def shot(m,label):
            if os.getenv('STAGEBRIO_LIVE_SHOTS')=='1':
                out.mkdir(exist_ok=True)
                m.mouse.move(1,1)
                m.screenshot(path=out/('live-'+label+'.png'),animations='disabled',caret='hide',timeout=10000)
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('TEST_CHROMIUM'))
            try:
                ctx=browser.new_context(viewport=dict(width=390,height=844),has_touch=True,device_scale_factor=2)
                ctx.set_default_timeout(10000)
                errors=[]
                def phone():
                    m=ctx.new_page()
                    m.on('pageerror',lambda e:errors.append(str(e)))
                    m.goto(self.pub.origin+'/')
                    return m
                interrupted=set()
                calls=[]
                def route(req):
                    op=req.request.post_data_json['op']
                    calls.append(op)
                    if op in interrupted:
                        if op in ['join','answer']:
                            req.fetch()   # server has accepted it, only the reply is lost
                        req.fulfill(status=503,body='Unavailable')
                    else:
                        req.continue_()
                ctx.route('**/live',route)
                m=phone()
                m.wait_for_selector('#join button:enabled')
                self.assertFalse(m.is_checked('#remember'))
                m.fill('#pin','999999')
                m.click('#join button')
                m.locator('#note').filter(has_text='Verifica il codice').wait_for()
                self.assertFalse(room.seats)
                self.assertIsNone(m.evaluate("sessionStorage.getItem('sb-live-receipt')"))
                self.assertEqual(m.inner_text('#join button'),'Partecipa')
                m.fill('#pin','012 304')
                self.assertEqual(m.input_value('#pin'),'012304')
                m.check('#remember')
                shot(m,'remember')
                interrupted.update(['join','lobby'])
                m.click('#join button')
                m.wait_for_selector('#connection')
                self.assertEqual(len(room.seats),1)
                interrupted.clear()
                m.click('#retry')
                m.click('#join button:enabled')
                m.wait_for_selector('.choice:enabled')
                self.assertEqual(len(room.seats),1)
                self.assertEqual(m.inner_text('#seat'),'Posto 1')
                saved=m.evaluate("localStorage.getItem('sb-live-receipt')")
                self.assertEqual(set(json.loads(saved)),{'id','room','until','remember'})
                self.assertNotIn(next(iter(room.seats)),saved)
                interrupted.add('answer')
                m.click('.choice:first-child')
                m.wait_for_selector('.choice.chosen')
                self.assertEqual(calls.count('answer'),1)
                self.assertEqual(sync()['answered'],1)
                interrupted.clear()
                ctx.set_offline(True)
                m.wait_for_selector('#connection')
                self.assertTrue(m.is_disabled('.choice:last-child'))
                shot(m,'offline')
                board=dict(id='c'*36,drawn=[])
                sync(game=None,board=board,admit=False)
                ctx.set_offline(False)
                m.wait_for_selector('#ticket')
                card=m.locator('#numbers span').all_text_contents()
                self.assertEqual(len([v for v in card if v]),15)
                m.close()
                board['drawn']=[n for n in room.board.cards[1][0] if n][:2]
                sync(game=None,board=board,admit=False)
                m=phone()
                m.locator('#join button').filter(has_text='Riprendi').wait_for()
                m.fill('#pin',room.code)
                shot(m,'return')
                m.click('#join button')
                m.locator('#prize').filter(has_text='Ambo').wait_for()
                self.assertEqual(m.inner_text('#seat'),'Posto 1')
                self.assertEqual(m.locator('#numbers span').all_text_contents(),card)
                self.assertEqual(m.locator('#numbers .hit').count(),2)
                self.assertEqual(len(room.seats),1)
                m.click('#forget')
                self.assertIsNone(m.evaluate("localStorage.getItem('sb-live-receipt')"))
                m.reload()
                m.wait_for_selector('#ticket')
                self.assertEqual(m.inner_text('#seat'),'Posto 1')
                other=phone()
                other.locator('#entry').filter(has_text='Ingressi chiusi').wait_for()
                self.assertTrue(other.is_disabled('#join button'))
                room.request(True,dict(op='stop',token=access['token']))
                m.wait_for_selector('#join')
                self.assertIsNone(m.evaluate("sessionStorage.getItem('sb-live-seat')"))
                self.assertEqual(errors,[])
            finally:
                browser.close()

    def test_live_desk_close_releases_services_and_allows_reopen(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('TEST_CHROMIUM'))
            try:
                ctx=browser.new_context(reduced_motion='reduce')
                ctx.set_default_timeout(12000)
                errors=[]
                ctx.on('page',lambda page:page.on('pageerror',lambda e:errors.append(str(e))))
                p=ctx.new_page()
                p.goto(self.pc.origin+'/')

                def open_desk():
                    p.keyboard.press('r')
                    with p.expect_popup() as popup:
                        p.click('#desk[open] [data-act=pop]')
                    desk=popup.value
                    desk.set_viewport_size(dict(width=1024,height=1200))
                    desk.click('[data-layout=simple]')
                    desk.click('[data-audience]')
                    desk.click('[data-live-open]')
                    desk.locator('[data-live-status]').filter(has_text='Stanza attiva').wait_for()
                    desk.click('[data-audience]')
                    desk.click('[data-mobile]')
                    desk.click('[data-link]')
                    desk.locator('[data-pair-status]').filter(has_text='Codice per').wait_for()
                    return desk

                def stop_reply(path):
                    return lambda res:res.url==self.pc.origin+path and res.request.post_data_json['op']=='stop'

                p.wait_for_selector('#deskHome:enabled')
                desk=open_desk()
                room=self.pub.audience
                seat=room.request(False,dict(op='join',code=room.code))['token']
                phone=ctx.new_page()
                phone.goto(self.dj.origin+'/')
                phone.fill('#pin',self.dj.relay.pin)
                phone.click('#join button')
                desk.click('[data-allow]')
                phone.wait_for_selector('main')
                desk.click('[data-mobile]')
                desk.click('[data-tab=scene]')
                desk.click('[data-tile=welcome]')
                desk.click('[data-cue-go]')
                p.wait_for_selector('#showScreen')

                with p.expect_response(stop_reply('/live')) as live_stop, p.expect_response(stop_reply('/control')) as dj_stop:
                    desk.close()
                self.assertTrue(live_stop.value.ok)
                self.assertTrue(dj_stop.value.ok)
                self.assertFalse(self.dj.relay.host)
                self.assertRaises(tel.Denied,room.request,False,dict(op='poll',token=seat))
                p.wait_for_selector('#showScreen',state='hidden')
                p.wait_for_function("!document.documentElement.classList.contains('separateDirector')")
                reopened=open_desk()
                self.assertFalse(self.dj.relay.enabled)
                self.assertRaises(tel.Denied,room.request,False,dict(op='poll',token=seat))
                self.assertTrue(reopened.is_visible('[data-invite]'))
                self.assertEqual(errors,[])
            finally:
                browser.close()

    def test_live_desk_resync_without_destroying_board(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('TEST_CHROMIUM'))
            try:
                ctx=browser.new_context(viewport=dict(width=1280,height=800))
                ctx.set_default_timeout(10000)
                failures=[]
                actions=[]
                def route(req):
                    op=req.request.post_data_json['op']
                    actions.append(op)
                    if op=='sync' and failures:
                        req.fulfill(status=503,body='Unavailable')
                    else:
                        req.continue_()
                ctx.route('**/live',route)
                p=ctx.new_page()
                p.goto(self.pc.origin+'/')
                # A detached desk must retain its layout without a second CSS download.
                ctx.route('**/regia.css*',lambda route:route.abort())
                ctx.route('**/live-guest.css*',lambda route:route.abort())
                p.click('#deskHome')
                with p.expect_popup() as pop:
                    p.click('[data-act=pop]')
                r=pop.value
                r.set_viewport_size(dict(width=1024,height=1200))
                r.on('dialog',lambda dialog:dialog.accept())
                r.click('[data-layout=simple]')
                r.click('[data-audience]')
                r.click('[data-live-open]')
                r.locator('[data-live-status]').filter(has_text='Stanza attiva').wait_for()
                room=self.pub.audience
                seat=room.request(False,dict(op='join',code=room.code))['token']
                r.locator('[data-live-count]').filter(has_text='1 online').wait_for()
                r.click('[data-audience]')
                r.click('[data-tab=scene]')
                r.click('[data-tile=tombola]')
                r.click('[data-cue-go]')
                r.locator('.arNotice').filter(has_text='1 cartella digitale').wait_for()
                r.click('[data-draw]:enabled')
                r.wait_for_selector('[data-draw]:enabled')
                r.click('[data-audience]')
                before=room.request(False,dict(op='poll',token=seat))['board']
                self.assertEqual(len(before['drawn']),1)
                with room.lock:
                    room.seats[seat]['seen']-=11
                r.wait_for_selector('[data-live-away]')
                failures.append(True)
                r.wait_for_selector('[data-live-network]')
                self.assertEqual(r.locator('[data-live-panel] .liveRow').first.evaluate(
                    'row=>getComputedStyle(row).display'),'flex')
                self.assertEqual(r.locator('[data-live-panel]').evaluate(
                    'panel=>getComputedStyle(panel).paddingTop'),'14px')
                self.assertTrue(r.is_disabled('[data-draw]'))
                self.assertTrue(r.is_disabled('[data-new-board]'))
                self.assertTrue(r.is_disabled('[data-live-invite]'))
                self.assertNotIn('Riconnessione',p.inner_text('body'))
                if os.getenv('STAGEBRIO_LIVE_SHOTS')=='1':
                    out=ROOT/'schermate'
                    out.mkdir(exist_ok=True)
                    r.locator('[data-live-panel]').screenshot(path=out/'live-retry.png',animations='disabled')
                failures.clear()
                r.wait_for_selector('[data-live-network]',state='hidden')
                r.wait_for_selector('[data-draw]:enabled')
                self.assertNotIn('stop',actions)
                self.assertEqual(before,room.request(False,dict(op='poll',token=seat))['board'])
                r.wait_for_selector('[data-live-away]',state='hidden')
                r.click('[data-live-end]')
                r.wait_for_selector('[data-live-open]')
                self.assertRaises(tel.Denied,room.request,False,dict(op='poll',token=seat))
                r.click('[data-audience]')
                r.wait_for_selector('[data-paper]')
                self.assertTrue(r.is_disabled('[data-draw]'))
                r.click('[data-paper]')
                r.click('[data-draw]:enabled')
                self.assertEqual(p.locator('.arNumbers .marked,.arNumbers .latest').count(),2)
            finally:
                browser.close()

    def test_evolution_result_history_and_migration(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('TEST_CHROMIUM'))
            try:
                p=browser.new_page()
                p.goto(self.pc.origin+'/')
                result=p.evaluate("""async ()=>{
 const {StageEvolution}=await import('./evolution.js')
 const {StagePlan}=await import('./show-plan.js')
 const E=StageEvolution,P=StagePlan,s=P.fresh(P.setup('natale'))
 const legacy=P.validate(structuredClone(s),'natale')
 const evo=s.evo=E.defaults()
 evo.clubs[0]=['Soli','#ffadca','★']
 evo.cups.push({name:'Coppa',from:0,to:null,games:['lampo','canzone']})
 evo.song=['Onda','Luce','Estate',1]
 const close=(kind,props)=>{
  P.start(s,kind,0,0)
  Object.assign(s.round,{phase:'closed',...props})
  P.reveal(s);P.reveal(s)
 }
 close('lampo',{answers:[1,1,0],order:[2,1,0],sealed:true})
 close('canzone',{answers:[1,null,1],sealed:true})
 evo.cups[0].to=s.history.length
 close('lampo',{answers:[1,null,null],order:[0],sealed:true})
 close('duello',{judge:1})
 close('duello',{judge:2})
 close('poll',{answers:[0,0,0]})
 close('quiz',{answers:[0,1,1]})
 const restored=P.validate(JSON.parse(JSON.stringify(s)),s.theme)
 const bad=[
  t=>t.evo.clubs[1][0]='Soli', t=>t.evo.clubs[0][1]='red',
  t=>t.evo.cups[0].to=50, t=>t.evo.cups[0].games=['lampo','lampo'],
  t=>t.evo.cups.push({name:'X',from:1,to:null,games:['quiz','mime']}),
  t=>t.history[0].order=[1,1,2],t=>t.history[3].judge=4,t=>t.history[1].sealed=false,
  t=>t.evo.song[2]='Luce', t=>t.evo.duel[1]=1,
  t=>t.evo.clubs[1][0]='Blu'+String.fromCharCode(8203), t=>t.evo.song[2]='La'+String.fromCharCode(160)+'notte'
 ]
 const rejected=bad.filter(fn=>{const t=structuredClone(s);fn(t);try{P.validate(t,t.theme);return false}catch{return true}})
 return [legacy.evo===undefined,P.scores(restored),E.standings(restored,restored.evo.cups[0]),
  restored.history.length,rejected.length,P.template({show:s}).evo===undefined]
}""")
                self.assertEqual(result,[True,[4,4,2],dict(scores=[2,2,1],count=2),7,12,True])
            finally:
                browser.close()

    def test_live_desk_evolution_tournament_dj_and_music(self):
        from playwright.sync_api import sync_playwright
        import wave,io
        out=ROOT/'schermate'
        def shot(target,label):
            if os.getenv('STAGEBRIO_LIVE_SHOTS')=='1':
                out.mkdir(exist_ok=True)
                target.screenshot(path=out/('evo-'+label+'.png'),animations='disabled',caret='hide',timeout=12000)
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('TEST_CHROMIUM'))
            errors=[]
            def page(server,w=390,h=846):
                p=browser.new_page(viewport=dict(width=w,height=h),has_touch=w<500,
                                   device_scale_factor=2 if w<500 else 1,reduced_motion='reduce')
                p.set_default_timeout(12000)
                p.on('pageerror',lambda e:errors.append(str(e)))
                p.goto(server.origin+'/')
                return p
            try:
                p=page(self.pc,1280,800)
                p.click('#deskHome')
                with p.expect_popup() as pop:
                    p.click('[data-act=pop]')
                r=pop.value
                r.on('dialog',lambda dialog:dialog.accept())
                r.on('pageerror',lambda e:errors.append(str(e)))
                r.set_viewport_size(dict(width=1080,height=1280))
                r.click('[data-layout=simple]')
                if r.is_hidden('[data-pane=show]'):
                    r.click('[data-tab=show]')
                r.click('[data-edit-clubs] summary')
                for i,(name,icon,color) in enumerate([('Soli',1,0),('Lune',2,4),('Comete',8,5)]):
                    r.locator('[data-club-name]').nth(i).fill(name)
                    r.locator('[data-club-icon]').nth(i).select_option(index=icon)
                    r.locator('[data-club-color]').nth(i).select_option(index=color)
                shot(r.locator('[data-edit-clubs]'),'clubs')
                r.click('[data-save-clubs]')
                r.locator('[data-note]').filter(has_text='Squadre aggiornate').wait_for()
                r.click('[data-cups] summary')
                r.fill('[data-cup-name]','Coppa della serata')
                r.check('[data-cup-game=lampo]')
                r.click('[data-start-cup]')
                self.assertIn('almeno due',r.inner_text('[data-cups]'))
                r.check('[data-cup-game=canzone]')
                self.assertNotIn('almeno due',r.inner_text('[data-cups] [role=status]'))
                r.check('[data-cup-queue]')
                shot(r.locator('[data-cups]'),'setup')
                count=r.locator('[data-step-list] button').count()
                r.click('[data-start-cup]')
                self.assertEqual(r.locator('[data-step-list] button').count(),count+3)
                self.assertIn('Premiazione',r.locator('[data-step-list] button').last.inner_text())
                r.click('[data-audience]')
                r.click('[data-live-open]')
                r.locator('[data-live-status]').filter(has_text='Stanza attiva').wait_for()
                pin=re.search(r'\b[0-9]{6}\b',r.inner_text('[data-live-code]'))[0]
                guests=[]
                for name in ['Soli','Lune','Comete']:
                    m=page(self.pub)
                    m.fill('#pin',pin)
                    m.click('#join button:enabled')
                    m.locator('#side strong').filter(has_text=name).wait_for()
                    guests.append(m)
                r.click('[data-live-assign] summary')
                for seat,idx,name in [(1,3,'Comete'),(3,1,'Soli')]:
                    r.locator('[data-assign="'+str(seat)+'"]:enabled').select_option(index=idx)
                    guests[seat-1].locator('#side strong').filter(has_text=name).wait_for()
                self.assertEqual(r.locator('[data-assign]').count(),3)
                shot(r.locator('[data-live-assign]'),'roster')
                r.click('[data-audience]')
                r.click('[data-mobile]')
                r.click('[data-link]')
                r.locator('[data-pair-status]').filter(has_text='Codice per').wait_for()
                code=re.search(r'\b[0-9]{8}\b',r.inner_text('[data-pair-status]'))[0]
                dj=page(self.dj)
                dj.fill('#pin',code)
                dj.click('#join button')
                r.click('[data-allow]')
                dj.wait_for_selector('main')
                r.click('[data-mobile]')
                def cue(name):
                    if r.is_hidden('[data-pane=scene]'):
                        r.click('[data-tab=scene]')
                    r.click('[data-tile='+name+']')
                    if name=='lampo':
                        shot(r.locator('[data-pane=scene]'),'catalog')
                    r.click('[data-cue-go]:enabled')
                    r.wait_for_selector('[data-pane=show]')
                def vote(m,idx):
                    m.locator('.choice:enabled').nth(idx).click()
                    m.wait_for_selector('.choice.chosen')
                def reveal():
                    r.click('[data-show-action=close]')
                    r.click('[data-show-action=reveal]:enabled')
                    r.locator('[data-note]').filter(has_text='Turno salvato').wait_for()
                cue('lampo')
                dj.click('[data-key=lampo]:enabled')
                self.assertEqual(dj.get_attribute('[data-key=pick00]','aria-label'),'★ Soli · A')
                self.assertEqual(dj.get_attribute('[data-key=pick1x]','aria-label'),'◆ Lune · Togli')
                guests[0].locator('#state').filter(has_text='Quiz lampo').wait_for()
                self.assertIn('2 punti',r.inner_text('[data-pane=show] .arGuide'))
                self.assertTrue(p.is_visible('#showScreen [data-clock]'))
                shot(guests[0],'speed')
                for m,idx in zip(guests,[1,1,0]):
                    vote(m,idx)
                self.assertTrue(dj.is_hidden('#teams'))
                reveal()
                guests[0].locator('#score').filter(has_text='Comete 2').wait_for()
                self.assertIn('+2 punti con bonus',guests[0].inner_text('#result'))
                guests[1].locator('#result').filter(has_text='+1 punto').wait_for()
                guests[2].locator('#result').filter(has_text='0 punti').wait_for()
                self.assertIn('Comete 2 (+2)',p.inner_text('#showScreen output'))
                self.assertIn('Lune 1',r.inner_text('[data-cup-scores]'))
                shot(guests[0],'result')
                r.click('[data-audience]')
                r.locator('[data-assign="1"]:enabled').select_option(index=2)
                guests[0].locator('#result').filter(has_text='Prossimo turno con ◆ Lune').wait_for()
                self.assertIn('Comete sceglie B · +2',guests[0].inner_text('#result'))
                r.locator('[data-assign="1"]:enabled').select_option(index=3)
                guests[0].locator('#side strong').filter(has_text='Comete').wait_for()
                r.click('[data-audience]')
                cue('canzone')
                self.assertTrue(r.is_disabled('[data-challenge]'))
                for i,title in enumerate(['Festa in piazza','Ritmo di dicembre','Luci di sera']):
                    r.locator('[data-song-title]').nth(i).fill(title)
                r.select_option('[data-song-correct]',index=1)
                buf=io.BytesIO()
                with wave.open(buf,'wb') as audio:
                    audio.setparams((1,1,8000,0,'NONE',''))
                    audio.writeframes(bytes([127,128,129,130,129,128,127,126])*24000)
                r.set_input_files('[data-song-file]',dict(name='esempio.wav',mimeType='audio/wav',buffer=buf.getvalue()))
                shot(r.locator('[data-song-setup]'),'music')
                r.click('[data-song-save]')
                r.click('[data-challenge]:enabled')
                p.wait_for_function("document.querySelector('#arenaAudio')?.currentTime>0")
                r.click('[data-show-action=pause]')
                self.assertTrue(p.evaluate("document.querySelector('#arenaAudio').paused"))
                r.click('[data-show-action=resume]')
                p.wait_for_function("document.querySelector('#arenaAudio')?.paused===false")
                guests[0].locator('#state').filter(has_text='Indovina la canzone').wait_for()
                shot(p,'song')
                for m,idx in zip(guests,[0,1,2]):
                    vote(m,idx)
                self.assertNotIn('esempio.wav',guests[0].inner_text('body'))
                reveal()
                self.assertEqual(p.locator('#arenaAudio').count(),0)
                self.assertIn('Lune 2',r.inner_text('[data-cup-scores]'))
                r.click('[data-cups] summary')
                r.click('[data-finish-cup]')
                r.locator('[data-cup-scores]').filter(has_text='Concluso').wait_for()
                cue('duello')
                dj.locator('#air').filter(has_text='Duello').wait_for()
                before_save=int(dj.get_attribute('#air','data-revision'))
                r.fill('[data-duel-prompt]','Chi inventa il balletto più divertente?')
                r.click('[data-duel-save]')
                dj.wait_for_function("previous => Number(document.querySelector('#air').dataset.revision) > previous",arg=before_save)
                dj.click('[data-key=duello]:enabled')
                p.locator('#showScreen h2').filter(has_text='balletto').wait_for()
                shot(p,'duel')
                dj.click('[data-key=close]:enabled')
                dj.wait_for_selector('[data-key=judge1]:enabled')
                self.assertTrue(dj.is_disabled('[data-key=reveal]'))
                dj.locator('#game').evaluate("e=>e.scrollIntoView({block:'start'})")
                shot(dj,'referee')
                dj.click('[data-key=judge1]:enabled')
                dj.click('[data-key=reveal]:enabled')
                p.locator('#showScreen output').filter(has_text='Lune').wait_for()
                self.assertIn('Lune 2',r.inner_text('[data-cup-scores]'))
                dj.locator('#phase').filter(has_text='Esito mostrato').wait_for()
                dj.click('#catalog summary')
                dj.select_option('#cue','premi')
                dj.click('#take:enabled')
                p.wait_for_selector('[data-awards]')
                self.assertIn('Lune',p.inner_text('[data-awards] h2'))
                self.assertNotIn('Comete',p.inner_text('[data-awards] h2'))
                self.assertIn('Comete',p.inner_text('[data-awards] h3'))
                self.assertIn('Lune',p.inner_text('[data-awards] h3'))
                self.assertIn('3 pt',p.inner_text('[data-awards]'))
                self.assertTrue(p.evaluate("document.querySelector('[data-awards]').getBoundingClientRect().bottom<=innerHeight"))
                shot(p,'awards')
                self.assertEqual(errors,[])
            except Exception:
                for ctx in browser.contexts:
                    for current in ctx.pages:
                        try:
                            print('Evolution',current.evaluate("""()=>[...document.querySelectorAll(
                             '#state,#prompt,#air,#info,#game,#note,[data-live-status],[data-note],[data-cup-scores],.arGuide,#showScreen h2,#result'
                            )].filter(el=>el.getClientRects().length).map(el=>el.innerText)"""))
                        except Exception:
                            pass
                print('Evolution errors',errors)
                raise
            finally:
                browser.close()
