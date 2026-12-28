"""Live audience. The dedicated listener serves no director assets, commands or previews."""
import json
from arena import Tombola, Village, team_of, tally
import re
import secrets
import threading
import time
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from qr_regia import address_qr
from telecomando import MobileServer, Denied, require, PROTOCOL

LIMIT = 60
REACTIONS = ('clap','heart','fire')


def clean(value, size):
    require(isinstance(value, str) and 0 < len(value) <= size and value.strip()
            and value.isprintable())
    return value.strip()


CONTESTS = tuple(k for k,v in PROTOCOL['scenes'].items() if v.get('live'))


def check_clubs(clubs):
    require(isinstance(clubs,list) and len(clubs)==3)
    for row in clubs:
        require(isinstance(row,list) and len(row)==3)
        clean(row[0],16)
        require(isinstance(row[1],str) and re.fullmatch('#[a-f0-9]{6}',row[1]))
        require(row[2] in ('','★','◆','●','▲','♥','☀','♞','⚡'))
    require(len({c[0].lower() for c in clubs})==3)


def check_game(game):
    if game is None:
        return
    require(isinstance(game, dict))
    keys = {'turn','kind','phase','left','prompt','options'}
    require(game.get('kind') in ('quiz','poll')+CONTESTS and game.get('phase') in ('open','paused','closed','revealed'))
    count = 2 if game['kind']=='poll' else 3
    if count==3 and game['phase']=='revealed':
        if game['kind'] in CONTESTS:
            keys.update(('scores','answers'))
            for field,limit in [('scores',1000),('answers',2)]:
                require(isinstance(game.get(field),list) and len(game[field])==3 and
                        all((field=='answers' and v is None) or (type(v) is int and 0<=v<=limit) for v in game[field]))
            if game['kind']=='lampo' and 'bonus' in game:
                keys.add('bonus')
                bonus=game['bonus']
                require(type(bonus) is int and -1<=bonus<=2)
                require(game.get('correct') not in game['answers'] if bonus==-1
                        else game['answers'][bonus]==game.get('correct'))
        keys.add('correct')
        require(type(game.get('correct')) is int and 0 <= game['correct'] < count)
    require(set(game)==keys and type(game['turn']) is int and game['turn']>0)
    require(type(game['left']) is int and 0 <= game['left'] <= 20000)
    require(isinstance(game['options'],list) and len(game['options'])==count)
    clean(game['prompt'],120)
    for option in game['options']:
        clean(option,42)


class Room:
    def __init__(self, clock=time.monotonic):
        self.lock=threading.Lock()
        self.now=clock
        self.reset()

    def reset(self):
        self.host=self.code=self.lobby=''
        self.receipts={}
        self.clubs=None
        self.moves={}
        self.turn_moves={}
        self.last=self.until=self.deadline=0
        self.seats={}
        self.attempts={}
        self.requests=[]
        self.number=self.turn=0
        self.board=Tombola()
        self.village=Village()
        self.game=None
        self.votes={}
        self.hearts=dict.fromkeys(REACTIONS,0)
        self.admit=self.songs=self.cheers=False
        self.quiet=True

    def team(self, seat):
        return self.moves.get(seat,team_of(seat))

    def expire(self, now):
        if self.host and (now-self.last>12 or now>=self.until):
            self.reset()
        if self.game and self.game['phase']=='open' and now>=self.deadline:
            self.game={**self.game,'phase':'closed','left':0}

    def update(self, data, now):
        game=data.get('game')
        check_game(game)
        clubs=data.get('clubs')
        if clubs is not None:
            check_clubs(clubs)
        flags=('admit','songs','cheers','quiet')
        require(all(type(data.get(k)) is bool for k in flags))
        require(sum(data.get(k) is not None for k in ('game','board','village'))<=1)
        # Validate the incoming scene before hiding the current one.
        if game:
            require(game['turn']>=self.turn)
        if data.get('board') is not None:
            self.board.sync(data['board'],self.seats.values())
        self.village.sync(data.get('village'),self.seats.values())
        if data.get('board') is None:
            self.board.sync(None,())
        if game:
            turn=game['turn']
            if turn!=self.turn:
                self.votes={}
                # The roster can change while the previous result is still visible.
                self.turn_moves=self.moves.copy()
                self.turn=turn
            if game['phase']=='open':
                end=now+game['left']/1000
                if self.game and self.game['turn']==turn:
                    if self.game['phase']=='closed':
                        game={**game,'phase':'closed','left':0}
                    elif self.game['phase']=='open':
                        end=min(end,self.deadline)
                self.deadline=end
        self.game=game
        self.clubs=clubs
        self.admit,self.songs,self.cheers,self.quiet=(data[k] for k in flags)
        self.expire(now)

    def totals(self):
        if not self.game or self.game['phase']!='revealed':
            return None
        return [sum(c==i for c in self.votes.values()) for i in range(len(self.game['options']))]

    def director(self, data, now):
        op=data.get('op')
        if op=='open':
            require(not self.host)
            self.host=secrets.token_urlsafe(32)
            self.lobby=secrets.token_hex(12)
            self.code=f'{secrets.randbelow(1000000):06d}'
            self.last,self.until=now,now+8*3600
            return dict(token=self.host,code=self.code)
        require(self.host and self.host==data.get('token'))
        if op=='stop':
            self.reset()
            return {}
        require(op=='sync')
        self.update(data,now)
        self.last=now
        action=data.get('review')
        if action:
            require(isinstance(action,dict) and action.get('status') in ('queued','archive','block')
                    and type(action.get('id')) is int)
            item=next((x for x in self.requests if x['id']==action['id']),None)
            if item:
                owner=next((s for s in self.seats.values() if s['seat']==item['seat']),None)
                if action['status']=='queued':
                    item['status']='queued'
                else:
                    self.requests.remove(item)
                    if owner and action['status']=='block':
                        owner['blocked']=True
                        self.board.cards.pop(owner['seat'],None)
                if owner:
                    owner['song']=action['status']
        game=self.game
        locked=bool(game and game['phase']!='revealed' or data.get('lockTeams'))
        members=[s['seat'] for s in self.seats.values() if not s['blocked']]
        move=data.get('move')
        moved=None
        if move is not None:
            require(isinstance(move,list) and len(move)==2 and all(type(x) is int for x in move))
            n,group=move
            require(-1<=group<=2)
            moved=not locked and n in members
            if moved:
                if group==-1:
                    self.moves.pop(n,None)
                else:
                    self.moves[n]=group
        answers=order=None
        if game and game['kind'] in CONTESTS and game['phase']=='closed':
            answers=tally(self.votes,self.team)
            if game['kind']=='lampo':
                order=[self.team(n) for n in self.votes]
        online=[s['seat'] for s in self.seats.values() if now-s['seen']<10 and not s['blocked']]
        away=sum(not s['blocked'] for s in self.seats.values())-len(online)
        return dict(onlineSeats=online,village=self.village.status(),online=len(online),away=away,order=order,moved=moved,locked=locked,
                    lineup=[[n,self.moves.get(n,-1)] for n in members],
                    teams=[sum(self.team(n)==i for n in online) for i in range(3)],
                    answers=answers,board=self.board.status(),
                    seats=len(self.seats),requests=list(self.requests),reactions=self.hearts.copy(),
                    turn=self.turn,answered=len(self.votes),totals=self.totals())

    def guest(self, data, now, address):
        op=data.get('op')
        if op=='lobby':
            # Public readiness only. The room id scopes retries and changes on each opening.
            state=('waiting' if not self.host else 'paused' if self.quiet or now-self.last>3
                   else 'locked' if not self.admit else 'full' if len(self.seats)>=LIMIT else 'open')
            return dict(room=self.lobby,state=state)
        require(self.host)
        if op=='join':
            receipt=data.get('receipt')
            if 'receipt' in data or 'room' in data:
                require(isinstance(receipt,str) and re.fullmatch('[a-f0-9]{32}',receipt))
                if data.get('room')!=self.lobby:
                    return dict(error='changed')
            if self.quiet or now-self.last>3:
                return dict(error='locked')
            if len(self.attempts)>256:
                self.attempts={ip:v for ip,v in self.attempts.items() if now-v[0]<60}
                require(len(self.attempts)<=256 or address in self.attempts)
            start,tries=self.attempts.get(address,(now,0))
            if now-start>=60:
                start,tries=now,0
            if tries>=8:
                return dict(error='later')
            code=data.get('code')
            if not isinstance(code,str) or not code.isascii() or not secrets.compare_digest(code,self.code):
                self.attempts[address]=(start,tries+1)
                return dict(error='code')
            # Under the room lock a repeated join can only reclaim its own seat.
            # Verify the PIN first, even when admissions are closed or all seats taken.
            if receipt in self.receipts:
                token=self.receipts[receipt]
                user=self.seats[token]
                if user['blocked']:
                    return dict(error='blocked')
                user['seen']=now
                return dict(token=token,seat=user['seat'],resumed=True)
            if not self.admit:
                return dict(error='locked')
            if len(self.seats)>=LIMIT:
                return dict(error='full')
            token=secrets.token_urlsafe(32)
            if receipt:
                self.receipts[receipt]=token
            seat=len(self.seats)+1
            self.seats[token]=dict(seat=seat,seen=now,blocked=False,song='',reactAt=0,songAt=0,
                                   window=now,traffic=0)
            self.board.enroll(seat)
            return dict(token=token,seat=seat)
        user=self.seats.get(data.get('token'))
        require(user and not user['blocked'])
        if now-user['window']>=2:
            user['traffic']=0
            user['window']=now
        user['traffic']+=1
        if user['traffic']>12:
            return dict(error='later')
        user['seen']=now
        if self.quiet or now-self.last>3:
            return dict(quiet=True)
        seat=user['seat']
        g=self.game
        if op=='village':
            error=self.village.cast(seat,data)
            if error:
                return dict(error=error)
        elif op=='answer':
            choice=data.get('choice')
            if not g or g['phase']!='open' or type(data.get('turn')) is not int or data['turn']!=self.turn:
                return dict(error='closed')
            require(set(data)=={'op','token','turn','choice'} and type(choice) is int and 0<=choice<len(g['options']))
            if g['kind']=='lampo' and seat not in self.votes and any(
                    self.team(n)==self.team(seat) for n in self.votes):
                return dict(error='taken')
            if self.votes.setdefault(seat,choice)!=choice:
                return dict(error='voted')
        elif op=='cheer':
            kind=data.get('kind')
            require(kind in REACTIONS)
            if not self.cheers or now<user['reactAt']:
                return dict(error='later')
            self.hearts[kind]+=1
            user['reactAt']=now+2
        elif op=='song':
            title=clean(data.get('title'),80)
            if not self.songs or now<user['songAt'] or user['song'] in ('new','queued'):
                return dict(error='later')
            if len(self.requests)>=30:
                return dict(error='queue')
            self.number+=1
            self.requests.append(dict(id=self.number,seat=seat,title=title,status='new'))
            user['song']='new'
            user['songAt']=now+30
        else:
            require(op=='poll')
        public=None
        if g:
            left=max(0,round((self.deadline-now)*1000)) if g['phase']=='open' else g['left']
            public={**g,'left':left,'mine':self.votes.get(seat)}
            if g['kind']=='lampo':
                public['taken']=any(self.team(n)==self.team(seat) for n in self.votes)
            if g['phase']=='revealed':
                public['totals']=self.totals()
                if g['kind'] in CONTESTS:
                    public['playedFor']=self.turn_moves.get(seat,team_of(seat))
        return dict(seat=seat,team=self.team(seat),clubs=self.clubs,village=self.village.guest(seat),board=self.board.guest(seat),game=public,cheers=self.cheers,songs=self.songs,song=user['song'],
                    cooldown=max(0,round(user['songAt']-now)))

    def request(self, desk, data, address='local'):
        require(isinstance(data,dict))
        with self.lock:
            now=self.now()
            self.expire(now)
            return self.director(data,now) if desk else self.guest(data,now,address)


def post(handler, desk):
    try:
        require(handler.path=='/live' and handler.headers.get('Host')==handler.server.authority)
        require(handler.headers.get('Origin')==handler.server.origin and 'Transfer-Encoding' not in handler.headers)
        length=int(handler.headers.get('Content-Length',0))
        require(handler.headers.get_content_type()=='application/json' and 0<length<=(4096 if desk else 1024))
        handler.connection.settimeout(4)
        data=json.loads(handler.rfile.read(length))
        result=handler.server.audience.request(desk,data,handler.client_address[0])
        if desk and data.get('op')=='open':
            url=handler.server.audience_url
            result['url']=url
            if url.startswith('https://'):
                result['qr']=address_qr(url)
        body=json.dumps(result).encode()
        status=200
    except (Denied,TypeError,ValueError,OSError,RecursionError):
        status,body=403,b'{}'
    handler.send_response(status)
    handler.send_header('Cache-Control','no-store')
    handler.send_header('Content-Type','application/json')
    handler.send_header('Content-Length',str(len(body)))
    handler.end_headers()
    handler.wfile.write(body)


class GuestPage(BaseHTTPRequestHandler):
    timeout=5

    def log_message(self,*args):
        pass

    def do_GET(self):
        if self.path!='/' or self.headers.get('Host')!=self.server.authority:
            return self.send_error(404)
        body=Path(__file__).with_name('pubblico.html').read_bytes()
        # Same drawings as the projection. No new public file route or external assets.
        root=Path(__file__).resolve().parent
        for directory in (root/'dist', root.parent/'dist', root.parent):
            asset=directory/'smorfia.js'
            if asset.is_file():
                body=body.replace(b'<!--smorfia-->',b'<script>'+asset.read_bytes()+b'</script>')
                break
        self.send_response(200)
        for key,value in [('Content-Type','text/html; charset=utf-8'),('Cache-Control','no-store'),
            ('Content-Length',str(len(body))),('X-Frame-Options','DENY'),('Referrer-Policy','no-referrer'),
            ('Permissions-Policy','camera=(), microphone=(), geolocation=(), display-capture=()'),
            ('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'")]:
            self.send_header(key,value)
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        post(self,False)


class AudienceServer(MobileServer):
    request_queue_size=96

    def service_actions(self):
        with self.audience.lock:
            self.audience.expire(self.audience.now())


def connect(local,mobile,port=8767):
    # Reuse the validated network binding and TLS context, never the operator relay.
    if mobile.private_http:
        raise ValueError('La rete del pubblico richiede HTTPS.')
    server=AudienceServer((mobile.server_address[0],port),GuestPage)
    server.tls=mobile.tls
    server.authority='%s:%d'%server.server_address
    server.origin=('https://' if server.tls else 'http://')+server.authority
    local.audience_url=server.origin+'/'
    local.audience=server.audience=Room()
    return server
