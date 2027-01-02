"""The lullabies. Old tunes (all written before 1900, all public domain) played note by note on recordings of a real piano, a real music box
and a real reed organ, and then spoiled: backwards, worn out, skipping, heard through a wall.
usage: lullabies.py <folder with samples> <folder to write to>"""
import sys, os, re, base64, subprocess, json
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 32000; SRC, OUT = sys.argv[1], sys.argv[2]; rng = np.random.default_rng(9)
def dec(b):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', 'pipe:0', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], input=b, capture_output=True, check=True).stdout, np.float32).astype(float)
NM = {'C':0, 'D':2, 'E':4, 'F':5, 'G':7, 'A':9, 'B':11}
def num(s):
    m = re.match(r'([A-G])(#|s|b)?(-?\d)', s); return NM[m[1]] + (1 if m[2] in ('#', 's') else -1 if m[2] == 'b' else 0) + 12*(int(m[3]) + 1)
P = {}; d = SRC + '/x_audio-samples-piano-velocity4/package/audio/'
for f in os.listdir(d): P[num(f.split('v4')[0])] = d + f
H = {}; d = SRC + '/x_tonejs-instrument-harmonium-mp3/package/'
for f in os.listdir(d):
    if f.endswith('.mp3'): H[num(f[:-4])] = d + f
B = {num(k):base64.b64decode(v) for k, v in re.findall(r'"([A-G]b?\d)": "data:audio/mp3;base64,([^"]+)"', open(SRC + '/mb.js').read())}
cache = {}
def inst(bank, n):
    k = min(bank, key=lambda q: abs(q - n)); key = (id(bank), k)
    if key not in cache:
        v = bank[k]; x = dec(v if isinstance(v, bytes) else open(v, 'rb').read()); a = np.abs(x); i = np.argmax(a > a.max()*.05); x = x[max(0, i - 40):]; cache[key] = x/np.abs(x).max()
    return cache[key], 2**((n - k)/12)
def note(bank, n, dur, v=1., det=0., rel=.5):
    x, r = inst(bank, n); r *= 2**(det/1200); m = min(int((dur + rel)*SR), int(len(x)/r) - 2); y = np.interp(np.arange(m)*r, np.arange(len(x)), x); k = min(int(rel*SR), m); y[-k:] *= np.linspace(1, 0, k)**1.6; return y*v
def play(bank, tune, beat, tr=0, v=.7, det=9, rel=1.4, late=.02, each=0, tail=3.):
    L = sum(q[1] for q in tune)*beat + tail; o = np.zeros(int(L*SR)); t = 0.
    for n, b in tune:
        if n is not None:
            for q in (n if isinstance(n, tuple) else (n,)):
                y = note(bank, q + tr, b*beat*(1.9 if bank is P else 1.2), v*rng.uniform(.75, 1.05), rng.normal(0, det), rel)
                a = t
                if each: y = y[::-1]; a = t + b*beat - len(y)/SR + .05   # every note breathes in instead of out, and lands where it should have begun
                i = int(max(0, a + rng.uniform(0, late))*SR); y = y[:max(0, len(o) - i)]; o[i:i + len(y)] += y
        t += b*beat
    return o
def T(s):
    o = []
    for w in s.split():
        n, b = w.split(':'); o.append((None if n == 'r' else tuple(num(q) for q in n.split('+')) if '+' in n else num(n), float(b)))
    return o
# Brahms, Wiegenlied, 1868
BR = T('E4:.5 E4:.5 G4:2 E4:.5 E4:.5 G4:2 E4:.5 G4:.5 C5:1 B4:1 A4:1 A4:1 G4:1 D4:.5 E4:.5 F4:1 D4:1 D4:.5 E4:.5 F4:2 D4:.5 F4:.5 B4:.5 A4:.5 G4:1 B4:1 C5:2')
BR2 = T('C4:.5 C4:.5 C5:2 A4:.5 F4:.5 G4:2 E4:.5 C4:.5 F4:1 G4:1 A4:1 G4:2 C4:.5 C4:.5 C5:2 A4:.5 F4:.5 G4:2 E4:.5 C4:.5 F4:1 E4:1 D4:1 C4:3')
MIN = {4:3, 9:8, 11:10}
def minor(t): return [(None if n is None else n - 1 if n % 12 in (4, 9, 11) else n, b) for n, b in t]
# Frere Jacques, the way Mahler heard it in 1888
FJ = T('D4:1 E4:1 F4:1 D4:1 D4:1 E4:1 F4:1 D4:1 F4:1 G4:1 A4:2 F4:1 G4:1 A4:2 A4:.5 A#4:.5 A4:.5 G4:.5 F4:1 D4:1 A4:.5 A#4:.5 A4:.5 G4:.5 F4:1 D4:1 D4:1 A3:1 D4:2 D4:1 A3:1 D4:3')
# Satie, Gymnopedie no. 1, 1888
GY = T('r:1 F#5:1 A5:1 G5:1 F#5:1 C#5:1 B4:1 C#5:1 D5:1 A4:3 F#4:5 r:1 F#5:1 A5:1 G5:1 F#5:1 C#5:1 B4:1 C#5:1 D5:1 A4:3')
GB = T(' '.join(['G2:1 B3+D4+F#4:2', 'D2:1 A3+C#4+F#4:2']*5))
# Greensleeves, 1580
GS = T('A4:1 C5:2 D5:1 E5:1.5 F5:.5 E5:1 D5:2 B4:1 G4:1.5 A4:.5 B4:1 C5:2 A4:1 A4:1.5 G#4:.5 A4:1 B4:2 G#4:1 E4:3')
# Ah! vous dirai-je, maman, 1761
TW = T('C4:1 C4:1 G4:1 G4:1 A4:1 A4:1 G4:2 F4:1 F4:1 E4:1 E4:1 D4:1 D4:1 C4:2')
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def wow(x, depth=.006, sl=.35, drop=0):   # the motor is not well
    n = len(x); t = np.arange(n)/SR; c = np.cumsum(rng.normal(0, 1, n//400 + 2)); c = np.convolve(c - np.linspace(c[0], c[-1], len(c)), np.ones(25)/25, 'same'); c /= np.abs(c).max() + 1e-9
    r = 1 + depth*np.sin(6.283*sl*t) + depth*.45*np.sin(6.283*5.3*t) + depth*1.3*np.interp(t, np.linspace(0, t[-1], len(c)), c)
    for _ in range(drop): a = rng.uniform(.15, .9)*t[-1]; r -= rng.uniform(.10, .22)*np.exp(-((t - a)/rng.uniform(.12, .35))**2)
    p = np.cumsum(r); return np.interp(p[p < n - 1], np.arange(n), x)
def hall(x, s=3.2, wet=.6, dark=2200):
    n = int(s*SR); ir = rng.normal(0, 1, n)*np.exp(-np.arange(n)/SR*4.6/s); ir = sosfilt(butter(2, dark, fs=SR, output='sos'), ir); ir /= np.sqrt((ir**2).sum()); y = fftconvolve(x, ir)[:len(x) + n//2]; x = np.pad(x, (0, len(y) - len(x))); return x*(1 - wet) + y*wet
def worn(x, hiss=.006, holes=6, crack=5):   # an old recording of it
    n = len(x); y = x.copy()
    for _ in range(holes): a = int(rng.uniform(0, .95)*n); w = int(rng.uniform(.03, .16)*SR); y[a:a + w] *= rng.uniform(.02, .3)
    h = bp(rng.normal(0, 1, n), 500, 5200); y += h*hiss*(1 + .4*np.sin(np.arange(n)/SR*1.1)); k = np.zeros(n); i = rng.integers(0, n, int(n/SR*crack)); k[i] = rng.uniform(-1, 1, len(i))**3; return y + bp(k, 700, 6000)*.5
def skip(x, at, ln, times):   # stuck
    a, l = int(at*SR), int(ln*SR); s = x[a:a + l].copy(); f = int(.004*SR); s[:f] *= np.linspace(0, 1, f); s[-f:] *= np.linspace(1, 0, f); return np.concatenate([x[:a]] + [s]*times + [x[a + l:]])
def add(*L):
    n = max(len(q) for q in L); o = np.zeros(n)
    for q in L: o[:len(q)] += q
    return o
def save(k, x, lvl=.16, fade=.02, br='56k'):
    x = x - x.mean(); x = x/(np.sqrt(np.mean(x**2)) + 1e-9)*lvl; x = np.tanh(x*1.1)/1.1; f = int(fade*SR); x[:f] *= np.linspace(0, 1, f); x[-SR//2:] *= np.linspace(1, 0, SR//2)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0', '-map_metadata', '-1', '-b:a', br, OUT + '/' + k + '.mp3'], input=x.astype(np.float32).tobytes(), check=True); print(k, round(len(x)/SR, 1), 's')
R = lambda x: x[::-1].copy()
# 1: a music box, a little flat, that gets stuck on the same four notes
a = play(B, BR + BR2, .56, 12, .8, 14); a = skip(a, 9.52, 1.12, 5); save('lull1', worn(wow(hall(bp(a, 260, 5200), 1.6, .25), .008, .3, 2)))
# 2: the same one, sad, and the whole thing backwards
a = add(play(P, minor(BR + BR2), .78, 0, .8, 8), play(P, minor(BR + BR2), .78, -12, .35, 12, late=.05)); save('lull2', worn(wow(R(hall(a, 3.5, .5)), .005, .22, 2), .004, 3, 2))
# 3: two music boxes that do not agree about how fast it goes, backwards
a = add(play(B, FJ + FJ, .60, 12, .8, 10), .55*play(B, FJ + FJ, .617, 0, .8, 22)); save('lull3', worn(wow(R(hall(a, 2.4, .4)), .009, .41, 3), .006, 8, 6))
# 4: every note breathes in
a = add(play(P, GY, .92, 0, .9, 6, each=1), .5*play(P, GB[:len(GB)], .92, 0, .55, 6)); save('lull4', worn(wow(hall(a, 3.8, .55, 1700), .004, .18, 1), .004, 2, 1))
# 5: forwards, but the notes are not
a = add(play(P, GS + GS, .74, 0, .9, 9, each=1), .35*play(B, GS + GS, .74, 12, .8, 18)); save('lull5', worn(wow(hall(a, 3., .5), .006, .27, 2), .004, 4, 2))
# 6: counting stars, in the wrong key, slower and slower until it stops
a = play(B, minor(TW), .52, 12, .9, 16, tail=2.); n = len(a); r = np.linspace(1., .34, n*2); p = np.cumsum(r); a = np.interp(p[p < n - 1], np.arange(n), a); save('lull6', worn(hall(bp(a, 220, 5600), 1.4, .25), .006, 4, 7))
# 7: a reed organ holding its breath, with the first tune somewhere inside it, backwards
n = int(46*SR); dr = np.zeros(n)
for k, (q, v) in enumerate([('D2', .8), ('A2', .5), ('D3', .34), ('D#3', .16)]):
    x, r = inst(H, num(q)); r *= .5*2**(rng.normal(0, 14)/1200); c = np.interp((np.arange(int(len(x)/r) - 2))*r, np.arange(len(x)), x); c = c[int(.15*len(c)):int(.85*len(c))]; f = len(c)//3; w = np.ones(len(c)); w[:f] = np.linspace(0, 1, f); w[-f:] = np.linspace(1, 0, f); i = int(k*1.7*SR)
    while i < n: m = min(len(c), n - i); dr[i:i + m] += (c*w)[:m]*v; i += len(c) - f
b9 = R(hall(play(B, minor(BR), .95, 0, .8, 20), 4., .75, 1300)); save('lull7', worn(wow(add(sosfilt(butter(2, 900, fs=SR, output='sos'), dr)*.5, np.pad(b9*.55, (int(8*SR), 0))[:n]), .006, .12, 2), .005, 2, 1))
# single notes, backwards: something going to happen
for i, (q, l) in enumerate([(('D2', 'D3', 'G#3'), 4.2), (('A1', 'A#4', 'E5'), 3.4), (('F2', 'B3', 'C4', 'F#4'), 3.8), (('C#5', 'D5', 'G5'), 2.6)]):
    o = add(*[play(P, [(num(k), l*.5)], 1., 0, .8, 10, l*.6, tail=l*.2) for k in q]); o = R(hall(o, 2.2, .35)); save('rev%d' % (i + 1), wow(o, .004, .4), .17, .3)
# one music box note at a time: it is being wound by somebody who is not in a hurry
for i, q in enumerate(['E5', 'G5', 'C6']): save('tine%d' % (i + 1), worn(wow(hall(play(B, [(num(q), 1.)], 1., 0, .9, 20, 1.2, tail=.8), 1.2, .2), .01, .6), .003, 0, 2), .12, .005)
