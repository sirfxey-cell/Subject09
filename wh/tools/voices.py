# A voice for everything that lives here. python3 voices.py : reads ../../sfx (real recordings), writes ../../sfx/v_*.mp3. Each one has its own instrument and nobody borrows another's scream.
import subprocess, os, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 32000; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'sfx'); R = np.random.default_rng(909); C = {}
def L(n):
    if n not in C: C[n] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{D}/{n}.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, 'f4').astype(float); x = C[n]; C[n] = x/(abs(x).max() + 1e-9)
    return C[n].copy()
def rate(x, r): n = max(8, int(len(x)/r)); return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x)
def bend(x, pts): t = np.linspace(0, 1, len(x)); r = np.interp(t, np.linspace(0, 1, len(pts)), pts); p = np.cumsum(r); p = p[p < len(x) - 1]; return np.interp(p, np.arange(len(x)), x)
def stretch(x, k, g=.09, j=.4):
    n = int(g*SR); h = n//3; w = np.hanning(n); out = np.zeros(int(len(x)*k) + n*2); x = np.pad(x, (0, n*2)); i = 0
    while i < len(out) - n: s = int(np.clip(i/k + R.normal(0, j*n), 0, len(x) - n - 1)); out[i:i+n] += x[s:s+n]*w; i += h
    return out/1.5
def flt(x, lo=None, hi=None, o=3):
    if lo: x = sosfilt(butter(o, lo, 'high', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(o, min(hi, SR*.49), 'low', fs=SR, output='sos'), x)
    return x
def ring(x, f, d=1): t = np.arange(len(x))/SR; f = np.interp(t, np.linspace(0, t[-1] + 1e-9, len(f)), f) if hasattr(f, '__len__') else f; return x*(1 - d) + d*x*np.sin(2*np.pi*np.cumsum(np.full(len(x), f) if np.isscalar(f) else f)/SR)
def comb(x, f, g=.8):
    d = max(2, int(SR/f)); y = np.pad(x, (0, SR//2))
    for i in range(d, len(y), d): e = min(i + d, len(y)); y[i:e] += g*y[i-d:i-d+e-i]
    return y
def sat(x, k=3): return np.tanh(x*k)/np.tanh(k)
def nz(x): return x/(abs(x).max() + 1e-9)
def lay(T, *q):
    o = np.zeros(int(T*SR))
    for x, t, v in q: s = int(t*SR); e = min(len(o), s + len(x)); o[s:e] += x[:e-s]*v if e > s else 0
    return o
def fade(x, a=.01, b=.15): n, m = int(a*SR), int(b*SR); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m)**1.5; return x
def room(x, s=.9, w=.35): n = int(s*SR); ir = R.normal(0, 1, n)*np.exp(-np.arange(n)/SR*5/s); ir = flt(ir, 150, 3500); y = fftconvolve(x, ir)[:len(x) + n//2]; return nz(np.pad(x, (0, len(y) - len(x))))*(1 - w) + nz(y)*w
def cut(x, T): return x[:int(T*SR)]
def many(names, n, T, ra, rb, va=.4, vb=1, acc=0): return lay(T, *[(rate(L(names[i % len(names)]), R.uniform(ra, rb)), (T - .3)*((i/n)**(1/(1 + acc)) if acc else R.random()), R.uniform(va, vb)) for i in range(n)])
def save(n, x, p=.89, a=.008, b=.2):
    x = fade(nz(x), a, b)*p; f = f'{D}/v_{n}.mp3'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '64k', f], input=x.astype('f4').tobytes()); print(n, round(len(x)/SR, 2), 'rms', round(float(np.sqrt((x**2).mean())), 3), os.path.getsize(f))
B = ['bones1', 'bones2', 'bones3']; M = [f'mouth{i}' for i in range(1, 7)]; K = [f'tap{i}' for i in range(1, 7)]
# the listener: dry clicks, and air going down a long throat
save('stilt_i', room(lay(2.6, (comb(flt(stretch(rate(L('breath1'), .55), 1.6), 120, 1800), 71, .86), 0, .8), (many(B, 5, 2.2, 1.6, 2.4), .2, .55))))
save('stilt_a', room(lay(1.9, (many(B + ['tick1', 'tick2'], 26, 1.7, 1.5, 3, acc=1.4), 0, 1), (comb(flt(L('breath2'), 200, 2500), 95, .8), .9, .5)), .5, .25))
save('stilt_g', sat(lay(1.7, (comb(bend(L('screech1'), [.35, .9, .5, .3]), 88, .82), 0, 1), (many(B, 14, .7, .7, 1.4), 0, .9), (rate(L('hit3'), .45), 0, 1), (flt(bend(L('scream2'), [.5, .28]), 200), .08, .8)), 3.4))
# the folded: a hinge, and an insect's leg drawn along another
st = lambda f, T: ring(R.normal(0, 1, int(T*SR))*(np.sin(np.arange(int(T*SR))/SR*2*np.pi*31) > .2), f)
save('crab_i', room(lay(2.1, (flt(st(2300, .7), 1500, 6000), 0, .35), (flt(st(1700, .9), 1200, 5000), 1.0, .4), (rate(L('creak1'), .7), .3, .8)), .4, .2))
save('crab_a', room(lay(1.5, (flt(st(3100, 1.1), 1500), 0, .6), (bend(rate(L('creak2'), .8), [.6, 1.9]), 0, 1), (flt(L('hiss1'), 1200), .2, .5)), .3, .2))
save('crab_g', sat(lay(1.5, (bend(L('screech2'), [1.7, .7, 1.4, .5]), 0, 1), (ring(L('hiss1'), 440), 0, .7), (flt(st(1900, 1.2), 900), 0, .5), (rate(L('bones3'), .5), 0, 1)), 4))
# the patient: linen, and somebody breathing in through it
save('sheet_i', room(lay(2.8, (flt(stretch(rate(L('breath1')[::-1], .8), 2), 90, 700), 0, 1), (rate(L('cloth2'), .5), .6, .4)), .5, .2), .8)
save('sheet_g', sat(lay(1.8, (flt(bend(L('scream1'), [.55, .75]), None, 420)[:int(.45*SR)], 0, 2.2), (bend(L('scream1'), [.75, .95, .5]), .42, 1), (rate(L('tear1'), .8), .4, .9), (rate(L('cloth4'), .5), 0, .8)), 3))
# the mouth: machinery being chewed
gr = lambda T, f: ring(many(['metal1', 'metal3', 'clank2', 'gore1', 'squish2'], 22, T, .3, .6), f, .5)
save('maw_i', room(lay(3, (gr(2.6, 38), 0, .8), (flt(stretch(rate(L('growl3'), .4), 1.4), None, 600), 0, 1))))
save('maw_a', room(sat(lay(2.4, (bend(rate(L('bigroar'), .5), [.5, .9, .6]), 0, 1), (gr(2, 55), 0, .7)), 2)))
save('maw_g', sat(lay(1.9, (ring(rate(L('bigroar'), .75), [70, 40, 90], .55), 0, 1), (rate(L('roar7'), .5), 0, .9), (gr(1.2, 80), .1, 1), (rate(L('thud1'), .4), 0, 1)), 4))
# the one that is a tree: wood under load, a bow on a long string
save('root_i', room(lay(3, (rate(L('creak1'), .32), 0, 1), (flt(stretch(rate(L('strings1'), .22), .8), 60, 900), .2, .5))))
save('root_a', room(lay(1.8, (rate(L('crack1'), .42), 0, 1), (rate(L('crack2'), .5), .35, .9), (rate(L('creak2'), .3), .3, .9))))
save('root_g', sat(lay(1.7, (rate(L('crack1'), .6), 0, 1), (rate(L('crack2'), .45), .12, 1), (comb(bend(L('creature1'), [.9, .35]), 58, .84), .05, 1), (bend(rate(L('strings2'), .5), [.6, 2.2]), .1, .7)), 3.2))
# the usher: a bell that has been dropped, a bow drawn the wrong way
bl = lambda f, T: sum(np.sin(2*np.pi*f*q*np.arange(int(T*SR))/SR)*np.exp(-np.arange(int(T*SR))/SR*(2 + i*1.6))/(i + 1) for i, q in enumerate([1, 2.03, 2.94, 4.31, 5.6]))
save('usher_i', room(lay(2.8, (bl(311, 2), 0, .8), (bl(293, 2), .55, .6), (rate(L('whisper1'), .62), .5, .6))))
save('usher_a', room(lay(1.8, (bend(L('strings1')[::-1], [.5, 1.2]), 0, 1), (bl(622, 1), 1.1, .7))))
save('usher_g', sat(lay(1.7, (bend(L('strings1'), [.7, 2.4, 1.1]), 0, 1), (bend(L('strings2'), [1.3, .8, 2]), 0, .8), (bl(1244, 1.4) + bl(1187, 1.4), 0, .7), (rate(L('glass1'), .7), .05, .9)), 3))
# the hanging one: rope, weight, a breath let out from high to low
save('hang_i', room(lay(3.2, (rate(L('creak2'), .45), 0, .9), (rate(L('creak2'), .4), 1.5, .8), (flt(bend(stretch(L('breath2'), 2.2), [1.3, .5]), 100, 1500), .5, .5))))
save('hang_a', room(lay(1.7, (bend(rate(L('groan1'), 1.1), [1.6, .35]), 0, 1), (rate(L('chains2'), .7), .5, .8))))
save('hang_g', sat(lay(1.7, (bend(L('scream2'), [1.5, .3]), 0, 1), (rate(L('chains1'), .6), 0, 1), (rate(L('cloth3'), .4), 0, .8), (comb(bend(L('groan2'), [1.4, .5]), 140, .7), .1, .8)), 3))
# the knot: too many feet, everybody talking at once under a blanket
mu = lambda T, n: flt(many(M, n, T, .55, 1.5), 200, 1300)
save('knot_i', room(lay(2.4, (mu(2.2, 9), 0, 1), (many(K, 14, 2.1, .7, 1.1), 0, .5))))
save('knot_a', room(lay(1.6, (mu(1.4, 18), 0, 1), (many(K + ['run1', 'run3'], 40, 1.4, .8, 1.5, acc=1.2), 0, .9)), .4, .2))
save('knot_g', sat(lay(1.6, (flt(many(M + ['hurt1', 'hurt2', 'grunt3'], 26, 1.2, .7, 1.8), 150), 0, 1), (many(K, 44, 1.1, .8, 1.6), 0, .8), (bend(L('roar4'), [.7, 1.2, .6]), 0, .7)), 4))
# the long one: a ship's horn heard through a mountain
hn = lambda a, k: flt(stretch(bend(rate(L('scream1'), .2), a), k), 40, 520)
save('long_i', room(lay(4, (hn([1, .9, 1], .7), 0, 1), (hn([1.035, .94, 1.03], .7), 0, 1)), 1.6, .5), .85, .5, 1)
save('long_a', room(lay(2.4, (hn([1.2, .5], .4), 0, 1), (rate(L('bones1'), .4), .6, .8)), 1.2, .4), .85, .15, .5)
save('long_g', sat(lay(2, (hn([.8, 2.6], .5), 0, 1), (hn([1.62, 4.1], .3), .12, .8), (many(B, 16, .9, .9, 1.5), 0, 1.2)), 2.4))
# the choir: one vowel, five throats, never quite in tune
vo = lambda T, P, g=1: lay(T, *[(comb(flt(stretch(rate(L('groan1' if i % 2 else 'groan2'), p), 2.4), 120, 2200), 95*p, .74), i*.13, g) for i, p in enumerate(P)])
save('choir_i', room(vo(4, [.6, .71, .8, .9, 1.02]), 1.5, .5), .8, .5, .9)
save('choir_a', room(sat(bend(vo(4.4, [.8, .95, 1.07, 1.2, 1.43]), [.8, 2.2]), 2), 1, .3))
save('choir_g', sat(lay(2, (bend(vo(3.6, [1, 1.12, 1.27, 1.5, 1.7]), [1, 2.8, 2]), 0, 1), (bend(L('scream1'), [.8, 1.3]), 0, .8), (bend(L('scream2'), [1.1, .7]), .05, .7)), 4))
# the lamp: mains hum, a filament, a relay chattering
hm = lambda T, f=50: sat(sum(np.sin(2*np.pi*f*q*np.arange(int(T*SR))/SR + q)/q for q in (1, 2, 3, 5, 7)), 2)*(.6 + .4*(np.repeat(R.random(int(T*SR)//900 + 1), 900)[:int(T*SR)] > .35))
save('lure_i', room(lay(2.4, (hm(2.2), 0, .6), (many(['tick1', 'tick2'], 9, 2.2, 1.6, 3), 0, .8)), .4, .2), .75)
save('lure_a', lay(1.3, (hm(.9, 50), 0, .5), (many(['tick1', 'tick2'], 30, 1, 2, 4, acc=1.5), 0, .9), (rate(L('glass1'), 1.5), .95, .8)))
save('lure_g', sat(lay(1.5, (rate(L('glitch3'), .8), 0, 1), (ring(bend(L('scream2'), [1.2, 1.7, .6]), 50, .7), 0, 1), (hm(1.2, 100), 0, .7), (rate(L('glass1'), .8), 0, .9)), 4.5))
# the drowned: everything through water
wt = lambda x, f=700: flt(x*(1 + .5*np.sin(np.arange(len(x))/SR*2*np.pi*7)), 60, f)
bb = lambda T, n: lay(T, *[(np.sin(2*np.pi*np.cumsum(np.linspace(f, f*2.3, 1500))/SR)*np.hanning(1500), R.random()*(T - .1), R.uniform(.3, 1)) for f in R.uniform(180, 620, n)])
save('drown_i', room(lay(2.8, (bb(2.6, 26), 0, .7), (wt(stretch(rate(L('growl2'), .45), 1.5)), .2, 1))))
save('drown_a', room(lay(1.8, (bb(1.6, 40), 0, .8), (many(['squish1', 'squish3', 'squish4'], 8, 1.5, .4, .8), 0, 1), (wt(rate(L('roar2'), .5), 900), .3, .9))))
save('drown_g', sat(lay(1.8, (wt(bend(L('scream1'), [.5, .9, .4]), 1100), 0, 1.4), (bb(1.2, 70), 0, .8), (rate(L('squish2'), .4), 0, 1), (wt(rate(L('roar5'), .55), 1500), .1, 1)), 4))
# the flat ones: a sound each, for when you find them
save('fig0', lay(1.9, (rate(L('tear1'), .42), 0, .9), (bend(L('rarebreath')[::-1], [.6, 1.1]), .15, 1)))
save('fig1', room(lay(2.3, *[(flt(rate(L('grunt2'), .42 + .02*i), 60, 900), i*.42, .9 - .1*i) for i in range(5)])))
save('fig2', lay(1.3, *[(rate(L(K[i % 6]), .55), i*.085, .9) for i in range(12)], (bend(L('swoosh1'), [.5, 1.3]), 0, .8)))
save('fig3', room(lay(2.4, (flt(rate(L('mouth3'), .6), 150, 2000), 0, 1), (flt(rate(L('mouth3'), .66), 150, 2000), .31, 1), (flt(rate(L('mouth5'), .6), 150, 2000), 1.1, 1), (flt(rate(L('mouth5'), .66), 150, 2000), 1.41, 1))))
wh = np.arange(int(2.6*SR))/SR; save('fig4', room(flt(np.sin(2*np.pi*np.cumsum(210*2**(wh/2.6*1.6 + .03*np.sin(wh*31)))/SR)*(.5 + .5*nz(flt(R.normal(0, 1, len(wh)), None, 30))) + .25*R.normal(0, 1, len(wh)), 180, 2600), 1.2, .5), .55, .9, .02)
save('fig5', lay(2, (many(['cloth1', 'cloth3', 'cloth4'], 16, 1.7, .8, 1.5), 0, .8), (rate(L('heart1'), .8), 0, 1), (bend(L('scream2'), [.3, .5]), 1.1, .4)))
