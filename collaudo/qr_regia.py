"""Offline QR for the PC address. No PIN, tokens, files or network requests.

Our only payload is an ASCII local IPv4 URL (at most 30 bytes). Use one
fixed QR Model 2 layout: version 3, byte mode, level M, mask 0. Return bits
only. The display adds four blank modules on all sides.
"""
from ipaddress import IPv4Address, IPv4Network
from urllib.parse import urlsplit

PRIVATE = tuple(map(IPv4Network, ('10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16')))


def private_ip(value):
    addr = IPv4Address(value)
    if not any(addr in net for net in PRIVATE):
        raise ValueError('Usa un IPv4 privato del portatile.')
    return str(addr)


def _multiply(x, y):
    result = 0
    while y:
        if y & 1:
            result ^= x
        y >>= 1
        x = (x << 1) ^ (0x11d if x & 128 else 0)
    return result


def _codewords(url):
    # 44 data bytes and one 26-byte Reed-Solomon error correction block.
    bits = '0100' + format(len(url), '08b') + ''.join(format(b, '08b') for b in url.encode('ascii')) + '0000'
    data = [int(bits[i:i+8], 2) for i in range(0, len(bits), 8)]
    data.extend(([236, 17] * 22)[:44-len(data)])
    generator = [1]
    factor = 1
    for _ in range(26):
        generator = [a ^ _multiply(b, factor) for a, b in zip(generator+[0], [0]+generator)]
        factor = _multiply(factor, 2)
    remainder = [0]*26
    for value in data:
        leading = value ^ remainder[0]
        remainder = [a ^ _multiply(b, leading) for a, b in zip(remainder[1:]+[0], generator[1:])]
    return data + remainder


def address_qr(url, *, private_http=False):
    parts = urlsplit(url)
    scheme = 'http' if private_http else 'https'
    if not parts.port or url != f'{scheme}://{private_ip(parts.hostname)}:{parts.port}/':
        raise ValueError('Il QR accetta solo l’indirizzo privato previsto.')
    size = 29
    grid = [[None]*size for _ in range(size)]
    for i in range(size):
        grid[i][6] = grid[6][i] = i % 2 == 0
    # Finder patterns, separators and the single alignment pattern.
    for cx, cy, radius in [(3,3,4), (25,3,4), (3,25,4), (22,22,2)]:
        for y in range(max(0,cy-radius), min(size,cy+radius+1)):
            for x in range(max(0,cx-radius), min(size,cx+radius+1)):
                d = max(abs(x-cx), abs(y-cy))
                grid[y][x] = d != 1 if radius == 2 else d not in (2,4)
    # Both copies of format M/0, from least significant bit.
    first = [(8,y) for y in (0,1,2,3,4,5,7,8)] + [(x,8) for x in (7,5,4,3,2,1,0)]
    second = [(28-i,8) for i in range(8)] + [(8,y) for y in range(22,29)]
    for copy in (first,second):
        for i,(x,y) in enumerate(copy):
            grid[y][x] = (0x5412 >> i) & 1
    grid[21][8] = 1
    payload = iter(''.join(format(n,'08b') for n in _codewords(url))+'0000000')
    for column in range(28,0,-2):
        right = column if column > 6 else column-1
        for i in range(size):
            y = i if column % 4 else 28-i
            for x in (right,right-1):
                if grid[y][x] is None:
                    grid[y][x] = int(next(payload)) ^ ((x+y)%2 == 0)
    return [''.join(str(int(cell)) for cell in row) for row in grid]
