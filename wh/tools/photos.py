"""The photographs. None of these places and none of these people exist: every one is drawn here from nothing, lit by one flash, and then badly looked after.
usage: photos.py <file to write>"""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
S = 384; Z = 2; N = S*Z; rng = np.random.default_rng(31)
def fnoise(n, o, seed):
    r = np.random.default_rng(seed); a = np.zeros((n, n)); 
    for k in range(o): q = 2**(k + 2); a += np.asarray(Image.fromarray(r.random((q + 1, q + 1)).astype(np.float32)).resize((n, n), Image.BICUBIC))/2**(k*.72)
    a -= a.min(); return a/a.max()
WT = fnoise(512, 7, 4); ST = np.clip((fnoise(512, 5, 8) - .52)*4, 0, 1)
def room(w=.8, h=2.4, L=9, cam=(0, 1.35, 0), pitch=0., roll=0., yaw=0., fov=1.05, fall=2.6, tile=.0, bend=0., open=None, k=1.):
    y, x = np.mgrid[0:N, 0:N]/N*2 - 1; c, s = np.cos(roll), np.sin(roll); x, y = x*c - y*s, x*s + y*c; dx, dy, dz = x*fov, -y*fov, np.ones_like(x); dy, dz = dy*np.cos(pitch) - dz*np.sin(pitch), dz*np.cos(pitch) + dy*np.sin(pitch); dx, dz = dx*np.cos(yaw) + dz*np.sin(yaw), dz*np.cos(yaw) - dx*np.sin(yaw); dx = dx + bend*np.sin(dy*3)
    e = 1e-6; tx = np.where(dx > 0, (w - cam[0])/(dx + e), (-w - cam[0])/(dx - e)); ty = np.where(dy > 0, (h - cam[1])/(dy + e), (0 - cam[1])/(dy - e)); tz = np.where(dz > 0, L/(dz + e), 99); t = np.minimum(np.minimum(tx, ty), tz); px, py, pz = cam[0] + dx*t, cam[1] + dy*t, dz*t
    f = np.where(t == tx, 0, np.where(t == ty, 1, 2)); u = np.where(f == 0, pz, np.where(f == 1, pz, px)); v = np.where(f == 0, py, np.where(f == 1, px, py)); U = (np.abs(u)*150).astype(int) % 512; V = (np.abs(v)*150 + f*90).astype(int) % 512; a = .30 + .62*WT[V, U] - .34*ST[(V*2) % 512, (U//2) % 512]
    if tile: a *= np.where((np.abs(u/tile) % 1 < .05) | (np.abs(v/tile) % 1 < .05), .5, 1)
    a *= np.where(f == 1, np.where(dy > 0, .7, .8), 1); d = np.sqrt(dx**2 + dy**2 + dz**2)*t; i = np.where(f == 0, np.abs(dx), np.where(f == 1, np.abs(dy), dz))/np.sqrt(dx**2 + dy**2 + dz**2); a = a*(.25 + .75*i**.5)*np.exp(-d/fall)*2.3*k
    if open: 
        q = (f == 2) & (np.abs(px - open[0]) < open[1]) & (py < open[2]); a = np.where(q, .01, a)
    return a
def at(X, Y, D, cam=1.35, fov=1.05): return ((X/D/fov + 1)/2*N, (1 + (cam - Y)/D/fov)/2*N)
def put(img, lay, a=1.): m = np.asarray(lay[1], float)/255*a; return img*(1 - m) + np.asarray(lay[0], float)/255*m
def layer(f, blur=2., shade=None):
    L = Image.new('L', (N, N), 0); M = Image.new('L', (N, N), 0); f(ImageDraw.Draw(L), ImageDraw.Draw(M)); L = L.filter(ImageFilter.GaussianBlur(blur)); M = M.filter(ImageFilter.GaussianBlur(blur*.8)); return L, M
def person(X, D, H=1.72, thin=1., tone=34, face=150, lean=0., arms=0., blank=True, neck=0., turned=False, cam=1.35, feet=0., up=False):
    """somebody, standing. Seen from the front there is a face, and there is nothing on it"""
    def f(L, M):
        sg = -1 if up else 1; base = feet
        def q(x, y): return at(X + x*thin + lean*(y/H)**2, base + sg*y, D, cam)
        def poly(P, c): P = [q(*p) for p in P]; L.polygon(P, fill=c); M.polygon(P, fill=255)
        def ball(x, y, a, b, c): u, v = q(x, y); r = N/(2*D*1.05); L.ellipse([u - a*r, v - b*r, u + a*r, v + b*r], fill=c); M.ellipse([u - a*r, v - b*r, u + a*r, v + b*r], fill=255)
        h = H; s = h*.82; poly([(-.15, 0), (-.02, 0), (-.01, h*.47), (.01, h*.47), (.02, 0), (.15, 0), (.17, h*.5), (.21, s*.96), (.10, s + .03), (-.10, s + .03), (-.21, s*.96), (-.17, h*.5)], tone)
        for k in (-1, 1): a = h*(.40 - arms); poly([(k*.19, s*.97), (k*.25, s*.95), (k*.29, a + .1), (k*.27, a - .12), (k*.22, a - .1), (k*.2, a + .15)], tone + 8); ball(k*.255, a - .16, .035, .09 + arms*.3, 110 if not turned else 60)
        poly([(-.05, s), (.05, s), (.045, h*.9 + neck), (-.045, h*.9 + neck)], tone if turned else face*7//10); ball(0, h*.93 + neck, .088, .125, 26 if turned else face); ball(0, h*.965 + neck, .095, .10, 18)
        if not turned: ball(0, h*.915 + neck, .075, .10, face)
    return f
def finish(a, blur=1.3, grain=.10, con=1.5, mid=.34, scr=7, burn=1, drift=0., border=True, neg=False):
    g = Image.fromarray((np.clip(a, 0, 1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur*Z)).resize((S, S), Image.BOX); a = np.asarray(g, float)/255
    if drift: a = (a + np.roll(a, int(drift*S), 1) + np.roll(a, int(drift*S*.5), 1))/3
    y, x = np.mgrid[0:S, 0:S]/S*2 - 1; r = np.hypot(x*1.02, y); a = a*(1 - .62*np.clip(r - .35, 0, 1)**1.4); a = np.clip((a - mid)*con + mid*.92, 0, 1)
    if neg: a = 1 - a
    lo = np.asarray(Image.fromarray(rng.random((S//2, S//2)).astype(np.float32)).resize((S, S), Image.BICUBIC)); a = a + (lo - .5)*grain*3.4*(.35 + a) + rng.normal(0, grain*.5, (S, S)); im = Image.fromarray((np.clip(a, 0, 1)*255).astype(np.uint8)); d = ImageDraw.Draw(im)
    for _ in range(scr):
        X = rng.uniform(0, S); c = int(rng.choice([235, 245, 10])); L = rng.uniform(.1, 1)*S; Y = rng.uniform(-.2, .8)*S; d.line([(X, Y), (X + rng.normal(0, 7), Y + L)], fill=c, width=1)
    for _ in range(46): X, Y = rng.uniform(0, S, 2); w = rng.uniform(.4, 2.2); d.ellipse([X - w, Y - w, X + w, Y + w], fill=int(rng.choice([240, 225, 14])))
    a = np.asarray(im, float)/255
    for _ in range(burn): X, Y = rng.choice([-1, 1]), rng.uniform(-1, 1); q = np.exp(-(((x - X)/.34)**2 + ((y - Y)/.55)**2)); a = a*(1 - q*.5) + q*.62*(.6 + .6*fnoise(S, 5, int(rng.integers(1e6))))*.5*2*.8
    a = np.floor(np.clip(a, 0, 1)*22 + .5)/22
    if border: b = 9; m = np.zeros((S, S), bool); m[b:-b - 8, b:-b] = 1; e = .62 + .16*fnoise(S, 6, int(rng.integers(1e6))); a = np.where(m, a, e*.8)
    return Image.fromarray((np.clip(a, 0, 1)*255).astype(np.uint8)).resize((192, 192), Image.BOX).resize((S, S), Image.NEAREST)
P = []
# 0 it does not fit under the ceiling
a = room(L=11, open=(0, .5, 2.1)); a = put(a, layer(person(.02, 2.75, 2.42, .8, 104, 226, lean=.13, arms=.20), 3)); P.append(finish(a))
# 1 everybody is facing the wall except one
a = room(w=2.3, h=2.6, L=4.1, fall=6.5); 
for i, X in enumerate([-1.75, -1.05, -.35, .35, 1.05, 1.75]): a = put(a, layer(person(X, 3.5, 1.6 + .05*((i*3) % 4), 1, 26 if i != 3 else 74, 250 if i == 3 else 0, turned=i != 3), 2.4))
P.append(finish(a, grain=.11))
# 2 a chair, and the flash went off too close to it
a = room(w=1.5, L=5, fall=2.2, k=.75, pitch=.16)
def chair(L, M):
    for p, c in [([(-.26, .47), (.26, .47), (.22, .43), (-.22, .43)], 250), ([(-.26, .47), (-.21, .47), (-.21, 1.12), (-.26, 1.12)], 235), ([(.21, .47), (.26, .47), (.26, 1.12), (.21, 1.12)], 235), ([(-.26, 1.12), (.26, 1.12), (.26, .84), (-.26, .84)], 246), ([(-.26, .45), (-.22, .45), (-.25, -.02), (-.30, -.02)], 225), ([(.22, .45), (.26, .45), (.30, -.02), (.25, -.02)], 225)]: q = [at(x, y + .1, 2.1) for x, y in p]; L.polygon(q, fill=c); M.polygon(q, fill=255)
a = put(a, layer(chair, 2)); P.append(finish(a, con=1.9))
# 3 a family. Somebody did not want them remembered
a = room(w=2.4, h=2.8, L=4.6, fall=5.5, k=.8)
for X, H in [(-.72, 1.78), (-.24, 1.20), (.16, .98), (.62, 1.66)]: a = put(a, layer(person(X, 2.5, H, 1, 96, 225), 2))
im = Image.fromarray((np.clip(a, 0, 1)*255).astype(np.uint8)); d = ImageDraw.Draw(im)
for X, H in [(-.72, 1.78), (-.24, 1.20), (.62, 1.66)]:
    u, v = at(X, H*.93, 2.5)
    for _ in range(46): t = rng.uniform(0, 6.28); r = 62; d.line([(u + np.cos(t)*r*rng.uniform(.5, 1.1), v + np.sin(t)*r*rng.uniform(.6, 1.3)), (u - np.cos(t + .4)*r*rng.uniform(.5, 1.1), v - np.sin(t + .4)*r*rng.uniform(.6, 1.3))], fill=int(rng.choice([250, 235, 8])), width=3)
P.append(finish(np.asarray(im, float)/255, grain=.08))
# 4 a door that is nearly shut, and the hand that is holding it
a = room(w=1.6, L=3.4, fall=3.2, open=(.1, .34, 2.1))
def hand(L, M):
    for i in range(8): x0, y0 = at(-.30, 1.62 - i*.085, 3.3); x1, y1 = at(-.02 - .05*abs(i - 3)*.6, 1.58 - i*.10, 3.3); L.line([(x0, y0), ((x0 + x1)/2, (y0 + y1)/2 - 9), (x1, y1)], fill=215 - i*6, width=12, joint='curve'); M.line([(x0, y0), ((x0 + x1)/2, (y0 + y1)/2 - 9), (x1, y1)], fill=255, width=12, joint='curve')
a = put(a, layer(hand, 1.6)); P.append(finish(a))
# 5 it was much too close when it was taken
a = room(k=.4); y, x = np.mgrid[0:N, 0:N]/N*2 - 1; e = np.exp(-((x + .18)**2/.30 + (y - .08)**2/.55)); a = a*.4 + e*1.05*(.75 + .3*fnoise(N, 5, 12))
for X, Y, w, h in [(-.42, -.22, .13, .20), (.10, -.16, .17, .30)]: a *= 1 - .96*np.exp(-(((x - X)/w)**2 + ((y - Y)/h)**2)**1.6)
a *= 1 - .97*np.exp(-(((x + .12)/.16)**2 + ((y - .62)/.46)**2)**2); P.append(finish(a, blur=5, drift=.03, con=1.4))
# 6 a field, a house, and the light is on the wrong side
y, x = np.mgrid[0:N, 0:N]/N*2 - 1; hz = .22 + .03*np.sin(x*4); a = np.where(y < hz, .78 - .25*fnoise(N, 5, 77), .17*(.6 + .8*fnoise(N, 7, 78)))
def house(L, M):
    f = lambda X, Y: ((X + 1)/2*N, (Y + 1)/2*N)
    for p, c in [([(.18, .26), (.50, .23), (.52, -.12), (.17, -.10)], 20), ([(.12, -.08), (.56, -.11), (.37, -.36)], 12), ([(.30, .25), (.37, .245), (.37, .06), (.30, .065)], 246), ([(.23, .02), (.28, .018), (.28, -.05), (.23, -.045)], 246)]: q = [f(*v) for v in p]; L.polygon(q, fill=c); M.polygon(q, fill=255)
a = put(a, layer(house, 2)); a = put(a, layer(person(-1.1, 4.4, 1.9, .7, 12, 30, turned=True, cam=1.9), 2.2)); P.append(finish(a, neg=False, grain=.12))
# 7 the right way up
a = room(L=9, roll=3.14159 + .05)[:, :]; a = put(a, layer(person(-.08, 2.5, 1.75, .9, 100, 226, arms=-.10), 2.4)); P.append(finish(a))
# 8 everybody came
a = room(w=2.6, h=2.7, L=6.5, fall=4, pitch=.10)
def tab(L, M):
    q = [at(*p) for p in [(-1.5, .82, 4.6), (1.5, .82, 4.6), (1.35, .82, 2.3), (-1.35, .82, 2.3)]]; L.polygon(q, fill=205); M.polygon(q, fill=255); q = [at(*p) for p in [(-1.35, .82, 2.3), (1.35, .82, 2.3), (1.35, .30, 2.3), (-1.35, .30, 2.3)]]; L.polygon(q, fill=128); M.polygon(q, fill=255)
    for i in range(7): u, v = at(-1.2 + i*.4, .86, 3.6); L.ellipse([u - 17, v - 7, u + 17, v + 7], fill=250); u, v = at(-1.2 + i*.4, 1.12, 4.9); L.rectangle([u - 22, v - 40, u + 22, v + 40], fill=38); M.rectangle([u - 22, v - 40, u + 22, v + 40], fill=255)
a = put(a, layer(tab, 2)); a = put(a, layer(person(.42, 4.7, 1.9, 1.25, 84, 252, neck=.12), 2)); P.append(finish(a))
# 9 a window at night, from outside
a = np.full((N, N), .05) + .10*WT[np.mgrid[0:N, 0:N][0] % 512, np.mgrid[0:N, 0:N][1] % 512]; y, x = np.mgrid[0:N, 0:N]/N*2 - 1; w = (np.abs(x) < .62) & (np.abs(y + .05) < .68); a = np.where(w, .26 + .2*fnoise(N, 4, 5), a)
for i in range(13): X, Y = -.48 + (i % 4)*.32 + rng.normal(0, .03), -.48 + (i//4)*.34 + rng.normal(0, .03); e = np.exp(-(((x - X)/.10)**2 + ((y - Y)/.14)**2)**2); a = np.where(w, a + e*.5, a); [exec('a *= 1 - .9*np.exp(-(((x - X - s*.040)/.022)**2 + ((y - Y + .03)/.030)**2))', globals(), dict(s=s, X=X, Y=Y)) if 0 else None for s in (-1, 1)]; a *= 1 - .85*np.exp(-(((x - X + .04)/.024)**2 + ((y - Y + .03)/.034)**2)) - .85*np.exp(-(((x - X - .04)/.024)**2 + ((y - Y + .03)/.034)**2)); a *= 1 - .7*np.exp(-(((x - X)/.03)**2 + ((y - Y - .06)/.05)**2))
a = np.where((np.abs(x) < .025) | (np.abs(y + .05) < .02), np.where(w, .03, a), a); P.append(finish(np.clip(a, 0, 1), blur=2))
# 10 it moved
a = room(w=1., L=8)
for i in range(6): a = put(a, layer(person(-.62 + i*.21, 3.3 - i*.26, 1.75, 1, 225, 255, lean=.2 + i*.05), 4), .42)
P.append(finish(a, neg=True, con=1.3))
# 11 where somebody used to be
a = room(w=3, h=2.7, L=2.9, fall=4.4, tile=.42); a = put(a, layer(person(.1, 2.9, 1.85, 1.08, 8, 8, turned=True, arms=.05), 7), .80); P.append(finish(a))
# 12 and 13 the same place twice
a = room(L=10, fall=3., open=(0, .42, 2.05)); st = rng.bit_generator.state; P.append(finish(a)); rng.bit_generator.state = st; a = put(a, layer(person(-.12, 3.3, 1.8, .9, 92, 224, arms=.08), 2)); P.append(finish(a))
# 14 the floor
a = room(w=1.1, h=2.4, L=7, pitch=.75, cam=(0, 1.5, 0)); y, x = np.mgrid[0:N, 0:N]/N*2 - 1
for X in (-.25, .22): a = a*(1 - .9*np.exp(-(((x - X)/.13)**2 + ((y - .74)/.26)**2)**2)) + .0
for X in (-.33, .30): a = a + .62*np.exp(-(((x - X)/.10)**2 + ((y - .05)/.17)**2)**2)
P.append(finish(a))
# 15 nobody knows
a = fnoise(N, 7, 91)**1.5*.9; e = np.exp(-((x/.5)**2 + ((y + .05)/.62)**2)**2); a = a*(1 - e) + e*(1 - a*1.3); P.append(finish(a, blur=3, con=2, mid=.45))
A = Image.new('L', (S*4, S*4))
for i, p in enumerate(P): A.paste(p, (i % 4*S, i//4*S))
A.save(sys.argv[1], quality=72, optimize=True); print(len(P), A.size)
