"""Sculpts every monster as ONE closed skin. The skeleton (curves with radii) comes from the game; round it goes flesh with ribs, a spine, joints and tendons, and a real skull
with sockets, a jaw that opens and teeth. Everything is blended into a single surface, reduced, coloured from its own shape, and tied to bones.
python3 monsters.py skel.json out.bin [kind ...]"""
import json, sys, numpy as np, fast_simplification as fs
from skimage.measure import marching_cubes
SK = json.load(open(sys.argv[1])); ONLY = sys.argv[3:]; M = 24
nrm = lambda v: v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
ss = lambda a, b, x: (lambda t: t*t*(3 - 2*t))(np.clip((x - a)/(b - a), 0, 1))
G3 = np.random.default_rng(5).random((32, 32, 32)).astype('f4')
def noise(p, f):
    q = p*f; i = np.floor(q).astype(int); t = q - i; t = t*t*(3 - 2*t); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + G3[(i[..., 0]+a) % 32, (i[..., 1]+b) % 32, (i[..., 2]+c) % 32]*np.where(a, t[..., 0], 1-t[..., 0])*np.where(b, t[..., 1], 1-t[..., 1])*np.where(c, t[..., 2], 1-t[..., 2])
    return o
def smin(a, b, k): h = np.clip(.5 + .5*(b - a)/k, 0, 1); return b*(1-h) + a*h - k*h*(1-h)
smax = lambda a, b, k: -smin(-a, -b, k)
# ---------- curves ----------
def curve(P, n):
    P = np.array(P, float); m = len(P) - 1; C, T = [], []
    for j in range(n + 1):
        u = j/n*m; k = min(m-1, int(u)); f = u - k; A, B, D, E = P[max(0, k-1)], P[k], P[k+1], P[min(m, k+2)]
        C.append(.5*(2*B + (D-A)*f + (2*A-5*B+4*D-E)*f*f + (3*B-A-3*D+E)*f**3)); T.append(.5*((D-A) + 2*(2*A-5*B+4*D-E)*f + 3*(3*B-A-3*D+E)*f*f))
    return np.array(C), nrm(np.array(T))
def frames(T, ref):
    X = []; p = np.eye(3)[ref]
    for t in T: p = p - t*p.dot(t); p = p/np.linalg.norm(p); X.append(p.copy())
    X = np.array(X); return X, np.cross(T, X)
qrot = lambda q, v: v + 2*np.cross(q[:3], np.cross(q[:3], v) + q[3]*v)
# ---------- what kind of thing each curve is ----------
CFG = {
 'stilt': dict(torso={0:'up'}, drop=[2], neck=[1], heads=[dict(s=1.12, blind=1, jaw=.55, teeth=.020)], tone=(1, .93, .86)),
 'crab':  dict(torso={0:'up'}, drop=[2], neck=[1], heads=[dict(s=1.12, jaw=.75, teeth=.024, eye=.8)], tone=(.98, .94, .9)),
 'sheet': dict(wrap=[0], heads=[dict(s=1.0, cloth=1, jaw=.8, teeth=0)], tone=(1, 1, 1), tris=7000),
 'maw':   dict(rs={0:.72, 1:.52, 2:.52}, wound=(.70, 1.88, .10), front=([.6, .92, 1.28, 1.66, 1.95], [-.16, -.24, -.34, -.34, -.20]), nobelly=1, torso={0:'back'}, keep=range(10, 36), heads=[dict(s=.62, jaw=.4, teeth=.012), dict(s=.56, jaw=.8, teeth=.012)], tone=(1, .92, .88)),
 'root':  dict(bark=1, heads=[dict(s=1.5, wood=1, jaw=.95, teeth=.0, blind=0)], tone=(1, 1, 1), h=.015),
 'usher': dict(cloth=[0], neck=[1], keepf=1, heads=[dict(s=.92, jaw=.2, teeth=0)], tone=(1, 1, 1)),
 'hang':  dict(hips=1, torso={0:'back'}, drop=[2], neck=[1], keep=range(27, 36), heads=[dict(s=1.2, jaw=.85, teeth=.022, long=1.12)], tone=(1, .92, .86)),
 'knot':  dict(pile=[0], heads=[dict(s=1.05, jaw=.6, teeth=.02), dict(s=1.0, jaw=.9, teeth=.02), dict(s=.95, jaw=.4, teeth=.016, blind=1)], tone=(1, .92, .86)),
 'long':  dict(torso={0:'back'}, drop=[2], neck=[1], heads=[dict(s=1.05, long=1.3, jaw=.5, teeth=.012, eye=.5)], tone=(1, 1, .98), spread=.05),
 'choir': dict(pile=[0], drop=[6, 7, 8, 9, 10], neck=[1, 2, 3, 4, 5], heads=[dict(s=1.0, jaw=.5+.1*i, teeth=.014, blind=i % 2) for i in range(5)], tone=(1, .9, .85)),
 'lure':  dict(torso={0:'up'}, drop=list(range(2, 3)) + list(range(19, 35)), stalk=[1], heads=[dict(s=1.3, jaw=1.15, teeth=.060, eye=.4, wide=1.15)], tone=(1.05, 1, 1)),
 'it':    dict(torso={0:'back'}, drop=[2], neck=[1], heads=[dict(s=1.72, blind=1, long=1.16, wide=.96, jaw=.92, teeth=.044)], tone=(1, .93, .87), tris=11500),
 'drown': dict(torso={0:'up'}, drop=[1], keep=range(22, 44), heads=[dict(s=1.15, jaw=.7, teeth=.016, eye=1.3)], tone=(.86, 1, .95))}
# ---------- the ones on the cameras. They are not alive and they do not move while you watch, so they have no bones: five people, five ways of being wrong
def person(tors, legs, arms, head, hq, neck, s=1.0, r=1.0):
    T = []; f = lambda P, rad, n: T.append(dict(n=n, c=[1, .98, .94], p=[list(map(float, q)) for q in P], R=[[float(np.interp(j/24, np.linspace(0, 1, len(rad)), rad))*r]*16 for j in range(25)]))
    f(tors, [.07, .125, .085, .125, .145, .07], 12); f(neck, [.045, .036, .036], 9)
    for L in legs: f(L, [.072, .062, .046, .046, .026], 9); a, b = np.array(L[-1], float), np.array(L[-2], float); fw = np.array([0, 0, -1.]) if abs((a - b)[1]) > .05 else nrm(a - b); [f([a, a + fw*.09 + [q*.02, -.012, 0], a + fw*.17 + [q*.035, -.02, 0]], [.026, .018, .012], 3) for q in (-1, 0, 1)]
    for A in arms:
        f(A, [.052, .042, .030, .034, .018], 9); a, b = np.array(A[-1], float), np.array(A[-2], float); d = nrm(a - b); sd = nrm(np.cross(d, [.2, .3, 1.])); [f([a, a + d*.07 + sd*q*.02, a + d*.15 + sd*q*.032], [.015, .012, .008], 3) for q in (-1.5, -.5, .5, 1.5)]
    hq = np.array(hq, float); hq = hq/np.linalg.norm(hq); return dict(t=T, h=[dict(p=(np.array(head, float) + qrot(hq, np.array([0, -.012, .092]))*s).tolist(), q=hq.tolist(), w=.2, h=.3)])
_q = lambda rx, ry, rz: (lambda a, b, c: [np.sin(a)*np.cos(b)*np.cos(c) + np.cos(a)*np.sin(b)*np.sin(c), np.cos(a)*np.sin(b)*np.cos(c) - np.sin(a)*np.cos(b)*np.sin(c), np.cos(a)*np.cos(b)*np.sin(c) - np.sin(a)*np.sin(b)*np.cos(c), np.cos(a)*np.cos(b)*np.cos(c) + np.sin(a)*np.sin(b)*np.sin(c)])(rx/2, ry/2, rz/2); mir = lambda P: [[-q[0], q[1], q[2]] for q in P]
leg = [[.075, .93, 0], [.10, .50, -.04], [.10, .05, .03]]; arm = [[.17, 1.42, .0], [.235, 1.10, .06], [.22, .76, -.04]]
SK['s0'] = person([[0, .90, .01], [0, 1.18, -.01], [0, 1.46, .03]], [leg, mir(leg)], [arm, mir(arm)], [.03, 1.68, -.05], _q(.25, np.pi, .35), [[0, 1.44, .03], [0, 1.54, .02], [.02, 1.60, -.01]])
legt = [[.07, 1.25, 0], [.10, .66, -.05], [.09, .05, .02]]; armt = [[.16, 2.0, .0], [.26, 1.42, .08], [.20, .62, -.06]]
SK['s1'] = person([[0, 1.22, .02], [0, 1.62, -.01], [0, 2.04, .04]], [legt, mir(legt)], [armt, mir(armt)], [.17, 2.34, -.16], _q(.5, np.pi, .9), [[0, 2.02, .04], [.04, 2.24, .06], [.12, 2.32, -.06]], r=.94)
SK['s2'] = person([[0, .66, .30], [0, .86, .02], [0, .70, -.28]], [[[.09, .64, .30], [.36, .80, .50], [.44, .04, .62]], [[-.09, .64, .30], [-.36, .84, .46], [-.46, .04, .56]]], [[[.15, .70, -.26], [.42, .78, -.34], [.44, .04, -.46]], [[-.15, .70, -.26], [-.42, .74, -.36], [-.46, .04, -.52]]], [0, .50, -.56], _q(-.1, np.pi, np.pi), [[0, .70, -.28], [0, .66, -.40], [0, .56, -.50]])
SK['s3'] = person([[0, .10, .14], [0, .38, .18], [0, .62, .02]], [[[.08, .10, .10], [.16, .58, -.26], [.13, .05, -.40]], [[-.08, .10, .10], [-.16, .58, -.26], [-.13, .05, -.40]]], [[[.15, .60, .02], [.30, .40, -.20], [.03, .34, -.50]], [[-.15, .60, .02], [-.30, .40, -.20], [-.03, .36, -.48]]], [0, .80, -.16], _q(.35, np.pi, -.25), [[0, .60, .02], [0, .72, -.04], [0, .76, -.10]])
SK['s4'] = person([[0, 2.40, .26], [0, 2.26, .02], [0, 1.96, -.14]], [[[.08, 2.38, .26], [.40, 2.06, .40], [.62, 2.66, .52]], [[-.08, 2.38, .26], [-.40, 2.10, .42], [-.60, 2.66, .56]]], [[[.15, 1.98, -.12], [.46, 1.92, -.10], [.66, 2.56, -.22]], [[-.15, 1.98, -.12], [-.46, 1.88, -.12], [-.68, 2.54, -.16]]], [0, 1.66, -.26], _q(.3, np.pi, 2.7), [[0, 1.98, -.14], [0, 1.86, -.22], [0, 1.76, -.25]])
# for the later places: hung by the feet; sitting with its head down; the same one when it has noticed you; laid out; with both hands on the glass
SK['s5'] = person([[0, 1.52, 0], [0, 1.24, -.03], [0, .98, 0]], [[[.07, 1.50, 0], [.10, 1.94, -.05], [.045, 2.36, .02]], [[-.07, 1.50, 0], [-.09, 1.94, -.04], [-.045, 2.36, .02]]], [[[.17, 1.0, 0], [.24, .62, -.07], [.17, .22, -.10]], [[-.17, 1.0, 0], [-.22, .60, -.03], [-.13, .20, -.05]]], [0, .70, -.05], _q(.25, np.pi, np.pi - .15), [[0, 1.0, 0], [0, .89, -.01], [0, .79, -.03]])
seat_l = [[.08, .52, .06], [.12, .54, -.38], [.12, .05, -.36]]
SK['s6'] = person([[0, .50, .12], [0, .80, .12], [0, 1.05, -.02]], [seat_l, mir(seat_l)], [[[.16, 1.02, -.01], [.25, .78, -.04], [.12, .60, -.34]], [[-.16, 1.02, -.01], [-.25, .76, -.06], [-.12, .60, -.32]]], [0, 1.13, -.24], _q(.85, np.pi, .12), [[0, 1.03, -.02], [0, 1.13, -.07], [0, 1.15, -.16]])
SK['s7'] = person([[0, .50, .12], [0, .82, .10], [0, 1.09, .02]], [seat_l, mir(seat_l)], [[[.16, 1.06, .02], [.26, .80, .0], [.13, .60, -.34]], [[-.16, 1.06, .02], [-.25, .80, -.02], [-.12, .60, -.32]]], [.04, 1.34, -.06], _q(-.02, np.pi, .62), [[0, 1.07, .02], [0, 1.18, .0], [.02, 1.26, -.02]])
SK['s8'] = person([[0, .13, .32], [0, .15, .02], [0, .15, -.26]], [[[.08, .12, .32], [.10, .15, .74], [.07, .09, 1.14]], [[-.08, .12, .32], [-.10, .15, .74], [-.07, .09, 1.14]]], [[[.17, .16, -.24], [.27, .13, .04], [-.02, .31, -.06]], [[-.17, .16, -.24], [-.27, .13, .04], [.02, .35, -.10]]], [0, .15, -.52], _q(-np.pi/2, 0, 0), [[0, .15, -.26], [0, .14, -.35], [0, .14, -.43]])
leg9 = [[.08, .94, .14], [.12, .50, .10], [.11, .05, .18]]
SK['s9'] = person([[0, .92, .14], [0, 1.18, .08], [0, 1.44, .02]], [leg9, mir(leg9)], [[[.17, 1.42, .0], [.34, 1.42, -.14], [.27, 1.70, -.30]], [[-.17, 1.42, .0], [-.33, 1.36, -.12], [-.29, 1.60, -.30]]], [.02, 1.64, -.17], _q(.02, np.pi, .28), [[0, 1.42, .02], [0, 1.52, -.03], [.01, 1.58, -.09]])
for _k, _c in (('s0', 'back'), ('s1', 'back'), ('s2', 'up'), ('s3', 'back'), ('s4', 'up'), ('s5', 'back'), ('s6', 'back'), ('s7', 'back'), ('s8', 'up'), ('s9', 'back')): CFG[_k] = dict(torso={0:_c}, neck=[1], heads=[dict(s=1.0, jaw={'s7': 1.25, 's9': 1.3, 's8': 1.0, 's6': .5}.get(_k, .9), teeth=.014, eye=1.2)], tone=(1, 1, 1), tris=3000, static=1)
# ---------- a skull ----------
def cap(p, a, b, ra, rb):
    a, b = np.array(a, float), np.array(b, float); d = b - a; t = np.clip(((p - a)@d)/max(d@d, 1e-9), 0, 1); return np.linalg.norm(p - a - t[..., None]*d, axis=-1) - (ra + (rb - ra)*t)
def ell(p, c, r): q = (p - np.array(c))/np.array(r); l = np.linalg.norm(q, axis=-1); return (l - 1)*min(r)
def jrot(p, a): # into the jaw's own space: hinge below the ear
    c = np.array([0, -.035, -.005]); q = p - c; ca, sa = np.cos(a), np.sin(a); return np.stack([q[..., 0], q[..., 1]*ca - q[..., 2]*sa, q[..., 1]*sa + q[..., 2]*ca], -1) + c
JA = .55
def skull(p, H):
    """front is +z. Returns the skull and the jaw apart, because only one of them moves"""
    x = np.abs(p[..., 0]); s = np.stack([x, p[..., 1], p[..., 2]], -1); lg = H.get('long', 1); s = s/np.array([H.get('wide', 1), lg, 1])
    d = ell(s, (0, .062, -.028), (.079, .088, .105)); d = smin(d, ell(s, (0, .035, .030), (.066, .066, .058)), .03)
    d = smin(d, cap(s, (.012, .040, .083), (.064, .036, .050), .015, .012), .010)            # brow
    d = smin(d, cap(s, (.052, -.012, .062), (.076, .000, .000), .013, .010), .008)           # cheekbone
    d = smin(d, cap(s, (0, -.022, .070), (.022, -.045, .058), .020, .017), .018)             # upper jaw
    if not H.get('blind'): d = smax(d, -ell(s, (.033, .012, .080), (.0245, .0225, .046)), .006)
    else: d = smax(d, -ell(s, (.033, .010, .090), (.022, .016, .020)), .016)                 # skin grown over a hollow
    d = smax(d, -cap(s, (.004, -.018, .098), (.009, -.030, .094), .007, .009), .005)          # nose
    d = smax(d, -ell(s, (.078, .040, .030), (.027, .034, .042)), .010)                        # temples
    d = smax(d, -ell(s, (.052, -.050, .040), (.024, .030, .036)), .008)                       # under the cheek
    a = JA*H['jaw']; q = jrot(s, a); j = cap(q, (.060, -.030, -.004), (.050, -.082, .020), .011, .012); j = smin(j, cap(q, (.050, -.082, .020), (.014, -.092, .078), .012, .013), .012); j = smin(j, cap(q, (0, -.092, .080), (.014, -.092, .078), .013, .013), .01)
    # skin that did not tear all the way
    st = np.minimum(cap(s, (.056, -.030, .034), (.050, -.075 - .03*a, .030), .0065, .0055), cap(s, (.046, -.036, .050), (.044, -.090 - .05*a, .040), .0045, .0045)); d2 = smin(d, st, .010); return d2, smin(j, st, .010)
def head_field(p, H):
    a, j = skull(p, H); f = smin(a, j, .008)
    if H.get('cloth'): # a wet sheet over all of that
        s = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1); f = ell(p, (0, .02, -.02), (.105, .150, .115)); f = smax(f, -ell(s, (.040, .035, .100), (.030, .034, .040)), .022); f = smax(f, -ell(p, (0, -.075, .098), (.034, .058, .040)), .022); f = smin(f, cap(s, (0, .010, .098), (0, -.020, .108), .012, .014), .02)
    if H.get('wood'): f = f - .004*np.sin(p[..., 0]*260 + 9*noise(p, 14))
    return f
# ---------- a curve with flesh on it ----------
from numba import njit, prange
@njit(parallel=True, fastmath=True, cache=True)
def near_curve(p, C, r, D, U):
    M = len(C) - 1
    for n in prange(len(p)):
        bs = 1e9
        for k in range(M):
            ax, ay, az = C[k]; dx, dy, dz = C[k+1, 0] - ax, C[k+1, 1] - ay, C[k+1, 2] - az; vx, vy, vz = p[n, 0] - ax, p[n, 1] - ay, p[n, 2] - az
            w = (vx*dx + vy*dy + vz*dz)/max(dx*dx + dy*dy + dz*dz, 1e-9); w = min(1., max(0., w)); vx -= w*dx; vy -= w*dy; vz -= w*dz
            e = (vx*vx + vy*vy + vz*vz)**.5; s = e - r[k] - (r[k+1] - r[k])*w
            if s < bs: bs = s; D[n] = e; U[n] = (k + w)/M
def tube_field(p, t, cls, cfg, near):
    """p: N,3 -> distance, u"""
    C = t['C']; n = len(p); D = np.full(n, 9., 'f4'); U = np.zeros(n, 'f4')
    near_curve(p.astype('f8'), C, t['r'], D, U)
    X = lambda a: np.stack([np.interp(U*M, np.arange(M+1), a[:, c]) for c in range(3)], -1)
    if t.get('subs'): # several bodies that share these bones
        d = np.full(n, 9., 'f4'); 
        for q in t['subs']: e = np.zeros(n, 'f4'); v = np.zeros(n, 'f4'); near_curve(p.astype('f8'), q['C'], q['r'], e, v); m = e < q['r'].max()*1.8 + .05; f = e - q['r'].max()*1.2; f[m] = tube_field(p[m], q, q['cls'], {}, 0)[0]; d = smin(d, f.astype('f4'), .022)
        return d, U
    c, tx, fx = X(C), X(t['T']), None; rad = p - c; out = nrm(rad); R = np.interp(U*M, np.arange(M+1), t['r']); m = t['m']
    if cls in ('up', 'back'):
        do = np.array([0, 1, 0.]) if cls == 'up' else np.array([0, .25, 1.]); do = nrm(do - tx*(tx@do)[:, None]); sd = np.cross(tx, do); th = np.arctan2(np.abs((out*sd).sum(1)), (out*do).sum(1)); L = t['len']
        nr = max(7, L/.062); arc = U*nr + th*.55; rib = np.abs(np.sin(np.pi*arc)); mask = ss(.12, .24, U)*(1 - ss(.74, .9, U)) if t.get('rv') is None else 1
        cage = ss(.35, .7, th)*(1 - ss(2.35, 2.75, th)); R = R*(1 + cage*mask*(.20*(rib**.7) - .15)); sp = np.exp(-(th/.26)**2); R = R*(1 + sp*(.13 + .20*np.abs(np.sin(np.pi*U*max(8, L/.05)))**1.5)) # vertebrae
        R = R*(1 - (.56*np.exp(-((U - .22)/.2)**2)*(.75 + .25*np.cos(th*2)) if cfg.get('hips') else 0)); R = R*(1 - (0 if cfg.get('nobelly') else .30)*ss(1.7, 2.6, th)*np.exp(-((U - t['belly'])/.18)**2)); R = R*(1 - .12*np.exp(-((th - .55)/.2)**2))
    elif cls == 'pile':
        # bodies that went into one another: spines and ribs in every direction
        az = np.arctan2(p[:, 0], p[:, 2]); y = p[:, 1]; w = 2.2*noise(p, 3.1) - 1.1; R = R*(1 + .34*(noise(p, 5.) - .5) + .10*np.abs(np.sin((y*17 + az*2.4 + w*3)))**.6 - .05); s = np.sin(az*2.5 + w*2 + y*2.2); R = R*(1 + .20*np.exp(-(s/.16)**2)*(.6 + .4*np.abs(np.sin(y*44))))
    elif cls in ('limb', 'neck', 'stalk'):
        th = np.arctan2((out*np.cross(tx, np.array([.31, .87, .38]))).sum(1), (out*np.array([.31, .87, .38])).sum(1)); v = U*m; k = np.abs(v - np.round(v)); inner = (np.round(v) > 0)*(np.round(v) < m); kn = np.exp(-(k/.085)**2)*inner
        f = v - np.floor(v); mus = np.maximum(0, np.sin(np.pi*np.clip(f*1.25, 0, 1)))**1.3
        R = R*(.80 + .34*kn + .30*mus*(.55 + .45*np.cos(th - np.floor(v)*2.1)) - .16*mus*np.exp(-((np.abs(th) - 1.5)/.32)**2) + .06*np.sin(th*5 + v*3)*mus)
        if cls == 'neck': R = R*(1 + .16*np.abs(np.sin(th*3.5))**3) + .003*np.sin(U*70)
        else: R = R*(1 + .75*np.exp(-(U/.075)**2)) # it grows out of the body, it is not stuck on
    elif cls == 'finger':
        v = U*2; R = np.maximum(R*1.15, .0118 - .005*ss(.8, 1, U))*(1 + .38*np.exp(-((v - .95)/.13)**2) + .25*np.exp(-((v - .1)/.15)**2))
    elif cls == 'wrap': # wound tight, round and round, and what is inside still shows
        az = np.arctan2(p[:, 0], p[:, 2]); y = p[:, 1]; R = np.interp(U, [0, .10, .17, .215, .26, .38, .50, .60, .74, .80, .93, 1], [.05, .055, .06, .205, .175, .105, .152, .118, .074, .088, .046, .060]); R = R*(1 - .30*np.abs(np.cos(az))**1.5); w = y*44 + az*.9 + 5*noise(p, 2.2); R = R + .010*np.abs(np.sin(w))**.5 - .006 + .012*(np.sin(w*.37 + 2) > .86); R = R - .016*np.exp(-(az/.13)**2)*(U > .56)*(U < .97) + .02*np.exp(-((np.abs(np.sin(az*1.)) - .9)/.12)**2)*np.exp(-((U - .47)/.05)**2)
    elif cls == 'cloth':
        ax, az = p[:, 0], p[:, 2]; th = np.arctan2(ax, az); i = (th + np.pi)/(2*np.pi)*16; i0 = np.floor(i).astype(int) % 16; f = i - np.floor(i); ju = np.clip(U*M, 0, M-1e-3); j0 = ju.astype(int); g = ju - j0; F = t['Rf']; R = ((F[j0, i0]*(1-f) + F[j0, (i0+1) % 16]*f)*(1-g) + (F[j0+1, i0]*(1-f) + F[j0+1, (i0+1) % 16]*f)*g); R = R*(1 + .10*ss(.25, 1, U)*np.sin(th*11 + 3*noise(p, 3)) + .05*np.sin(U*24 + th*3))
    if cfg.get('bark'): R = R*(1 + .16*np.sin(np.arctan2(out[:, 0], out[:, 2])*7 + U*9 + 4*noise(p, 6)) + .25*(noise(p, 11) - .5))
    return D - R, U
def bones(t, B):
    C, T = curve(t['p'], B - 1); X, Y = frames(T, t['ref']); return [np.block([[np.stack([X[i], Y[i], T[i]], 1), C[i][:, None]], [np.zeros((1, 3)), np.ones((1, 1))]]) for i in range(B)]
def build(k):
    cfg = CFG[k]; S = SK[k]; keep = set(cfg.get('keep', [])); drop = set(cfg.get('drop', [])); T = {}
    for i, t in enumerate(S['t']):
        if i in keep or i in drop: continue
        P = [list(q) for q in t['p']]
        if cfg.get('spread') and i in (5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16): sg = np.sign(P[-1][0]) or 1; P = [[q[0] + sg*cfg['spread']*1.6, q[1], q[2]] for q in P]
        t = dict(t, p=P); C, Tn = curve(P, M); Rf = np.array(t['R'])*cfg.get('rs', {}).get(i, 1); t.update(C=C, T=Tn, Rf=Rf, r=Rf.mean(1), m=len(P)-1, len=np.linalg.norm(np.diff(C, axis=0), axis=1).sum()); t['belly'] = .32 if k in ('stilt', 'crab', 'drown', 'lure') else .75 if k in ('hang',) else .3
        w = np.abs(Tn@np.eye(3)).max(0); t['ref'] = int(np.abs(Tn).mean(0).argmin()); cl = cfg.get('torso', {}).get(i); t['cls'] = cl if cl else 'pile' if i in cfg.get('pile', []) else 'wrap' if i in cfg.get('wrap', []) else 'cloth' if i in cfg.get('cloth', []) else 'neck' if i in cfg.get('neck', []) else 'stalk' if i in cfg.get('stalk', []) else 'finger' if t['n'] <= 4 else 'limb'; T[i] = t
    def sub(P, r, cls, belly=.3): C, Tn = curve(P, M); r = np.interp(np.linspace(0, 1, M+1), np.linspace(0, 1, len(r)), r); return dict(C=C, T=Tn, r=r, m=len(P)-1, len=np.linalg.norm(np.diff(C, axis=0), axis=1).sum(), cls=cls, belly=belly)
    if k == 'knot': # four bodies pulled through each other
        c = T[0]['C'][12]; T[0]['subs'] = [sub([c - nrm(np.array(d))*.44 + np.array(b)*.10, c + np.array(b)*-.04, c + nrm(np.array(d))*.44 + np.array(b)*.10], [.035, .13, .15, .095, .135, .10, .035], cl) for d, b, cl in (((1, .25, .2), (0, 1, 0), 'up'), ((-.3, .9, .4), (0, 0, 1), 'back'), ((.2, -.35, 1), (1, .4, 0), 'up'), ((.8, .8, -.7), (-.5, .4, -.4), 'up'))]; T[0]['r'] = T[0]['r']*0 + .30
    if k == 'choir': # they grew up out of the floor together
        T[0]['subs'] = [sub([[np.sin(a)*R0*1.08, -.16, np.cos(a)*R0*1.08], [np.sin(a + .5)*R0*.86, .34, np.cos(a + .5)*R0*.86], [np.sin(a + .9)*.17, .78, np.cos(a + .9)*.17], [np.sin(a + 1.2)*.09, 1.14, np.cos(a + 1.2)*.09]], [.04, .05, .10, .085, .15, .12, .06], 'back', .35) for a, R0 in ((.2, .46), (1.3, .40), (2.5, .50), (3.6, .42), (4.7, .48), (5.6, .40))] + [sub([[0, 0, 0], [0, .6, 0], [0, 1.12, 0]], [.16, .12, .10], 'limb')]
    H = [dict(h, p=np.array(o['p']), q=np.array(o['q'])) for h, o in zip(cfg['heads'], S['h'])]
    for h in H: h['O'] = h['p'] - qrot(h['q'], np.array([0, -.012, .092]))*h['s'] # patch centre -> middle of the skull
    pts = np.concatenate([t['C'] for t in T.values()] + [h['O'][None] for h in H]); rm = max(t['r'].max() for t in T.values()); lo, hi = pts.min(0) - .10 - rm*.6, pts.max(0) + .10 + rm*.6; lo[1] = max(lo[1], -.12); 
    for h in H: lo, hi = np.minimum(lo, h['O'] - .26*h['s']), np.maximum(hi, h['O'] + .26*h['s'])
    st = cfg.get('h', .0092); dim = np.ceil((hi - lo)/st).astype(int) + 1; F = np.full(dim, .5, 'f4'); parts = {}
    def box(a, b): i0 = np.clip(((a - lo)/st).astype(int), 0, dim - 1); i1 = np.clip(np.ceil((b - lo)/st).astype(int) + 1, 1, dim); return tuple(slice(x, y) for x, y in zip(i0, i1))
    def grid(s): g = np.stack(np.meshgrid(*[lo[c] + st*np.arange(s[c].start, s[c].stop) for c in range(3)], indexing='ij'), -1); return g.reshape(-1, 3), g.shape[:3]
    par = {}; ids = sorted(T)
    for i in ids:
        best = (.10, None); 
        for j in ids:
            if j >= i: break
            for e in (0,): dd = (np.linalg.norm(T[j]['C'] - T[i]['C'][e], axis=1) - T[j]['r']).min()
            if dd < best[0] and not (T[j]['cls'] == 'finger'): best = (dd, j)
        par[i] = best[1]
    for i in ids:
        t = T[i]; pad = t['r'].max()*1.7 + .05; s = box(t['C'].min(0) - pad, t['C'].max(0) + pad); g, sh = grid(s); d0 = np.zeros(len(g), 'f4'); u0 = np.zeros(len(g), 'f4'); near_curve(g, t['C'], t['r'], d0, u0); nb = d0 < t['r'].max()*1.7 + .06; d = np.maximum(d0 - t['r'].max()*1.3, .03).astype('f4'); d[nb] = tube_field(g[nb], t, t['cls'], cfg, 0)[0]; d = d.reshape(sh); parts[i] = (s, d)
        F[s] = np.minimum(F[s], d)
        j = par[i]
        if j is not None:
            kk = .5*min(t['r'][0] + .012, T[j]['r'].max()) + (.03 if t['cls'] in ('limb', 'neck') else .0); s2, d2 = parts[j]; a = [max(x.start, y.start) for x, y in zip(s, s2)]; b = [min(x.stop, y.stop) for x, y in zip(s, s2)]
            if all(x < y for x, y in zip(a, b)): so = tuple(slice(x, y) for x, y in zip(a, b)); sa = tuple(slice(x - y.start, z - y.start) for x, z, y in zip(a, b, s)); sb = tuple(slice(x - y.start, z - y.start) for x, z, y in zip(a, b, s2)); F[so] = np.minimum(F[so], smin(d[sa], d2[sb], max(kk, .008)))
    for h in H:
        r = .25*h['s']; s = box(h['O'] - r, h['O'] + r); g, sh = grid(s); qi = h['q']*np.array([-1, -1, -1, 1]); l = qrot(qi, g - h['O'])/h['s']; d = (head_field(l, h)*h['s']).reshape(sh); F[s] = smin(F[s], d, .030 if not h.get('cloth') else .06) if 1 else 0
    # hollows go all the way in, whatever lies over them
    for h in H:
        if not (h.get('cloth') or h.get('wood')): continue
        r = .24*h['s']; s = box(h['O'] - r, h['O'] + r); g, sh = grid(s); l = qrot(h['q']*np.array([-1, -1, -1, 1]), g - h['O'])/h['s']; x = np.abs(l[:, 0]); q = np.stack([x, l[:, 1], l[:, 2]], -1); fz = .135 if h.get('cloth') else .13
        e = np.minimum(ell(q, (.044, .032, fz), (.030, .034, .075)), ell(q, (0, -.088, fz), (.036, .064, .080))); e = np.minimum(e, ell(q, (.095, -.050, fz - .03), (.026, .060, .045))); br = np.minimum(cap(q, (.012, .074, .112), (.072, .058, .080), .013, .012), cap(q, (0, .050, .118), (0, -.004, .134), .009, .014)); br = np.minimum(br, cap(q, (.060, -.004, .098), (.088, .010, .040), .013, .010))
        f = smin(F[s], (br*h['s']).reshape(sh), .022*h['s']); F[s] = smax(f, -(e*h['s']).reshape(sh), .016*h['s'])
    if cfg.get('wound'):
        a, b, w0 = cfg['wound']; g, sh = grid(tuple(slice(0, d) for d in dim)); yy = np.clip((g[:, 1] - a)/(b - a), 0, 1); wd = w0*np.sin(np.pi*yy)**.6 + .002; zf = np.interp(g[:, 1], *cfg['front']); e = np.sqrt((g[:, 0]/wd)**2 + ((g[:, 2] - zf)/.17)**2) - 1; e = np.where((g[:, 1] < a) | (g[:, 1] > b), .3, e*np.minimum(wd, .1)); lip = np.abs(np.sqrt((g[:, 0]/(wd + .03))**2 + ((g[:, 2] - zf + .015)/.10)**2) - 1)*.06 - .022; lip = np.where((g[:, 1] < a) | (g[:, 1] > b), .3, lip); F = smax(smin(F, lip.reshape(sh).astype('f4'), .03), -e.reshape(sh).astype('f4'), .012)
    # skin is never smooth
    sm = np.argwhere(np.abs(F) < .03); q = lo + st*sm; F[tuple(sm.T)] += ((noise(q, 26) - .5)*.007 + (noise(q*np.array([1, .35, 1]), 60) - .5)*.0045)*(1 if not (cfg.get('cloth') or cfg.get('wrap')) else .35)
    V, I, _, _ = marching_cubes(F, 0, spacing=(st,)*3); V = V + lo; want = cfg.get('tris', 9400 if len(H) < 3 else 11000); 
    # only the body: specks that touch nothing are dropped
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    nc, lb = connected_components(coo_matrix((np.ones(len(I)), (I[:, 0], I[:, 1])), shape=(len(V),)*2) + coo_matrix((np.ones(len(I)), (I[:, 1], I[:, 2])), shape=(len(V),)*2), directed=False); cnt = np.bincount(lb); I = I[cnt[lb[I[:, 0]]] > 220]; big = (cnt > 220).sum()
    # the head is where people look: it is made bigger while triangles are being taken away, so it keeps more of them
    if len(H) <= 2:
        rr = np.linspace(0, 1.2, 600); 
        for h in H: h['wf'] = rr*(1 + (.8 if len(H) == 1 else .6)*(1 - ss(.15*h['s'], .5*h['s'], rr))); v = V - h['O']; r = np.linalg.norm(v, axis=1); V = h['O'] + v*(np.where(r < 1.2, np.interp(r, rr, h['wf']), r)/np.maximum(r, 1e-6))[:, None]
    V, I = fs.simplify(V.astype('f4'), I.astype('i4'), 1 - want/len(I), agg=3); V = V.astype(float)
    if len(H) <= 2:
        for h in H[::-1]: v = V - h['O']; r = np.linalg.norm(v, axis=1); V = h['O'] + v*(np.where(r < 1.2, np.interp(r, h['wf'], rr), r)/np.maximum(r, 1e-6))[:, None]
    us = np.unique(I); mp = np.full(len(V), -1); mp[us] = np.arange(len(us)); V, I = V[us], mp[I]
    def samp(p): from scipy.ndimage import map_coordinates; return map_coordinates(F, ((p - lo)/st).T, order=1, mode='nearest')
    e = .012; Nn = nrm(np.stack([samp(V + np.eye(3)[c]*e) - samp(V - np.eye(3)[c]*e) for c in range(3)], -1)); fl = np.einsum('ij,ij->i', np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]), Nn[I].sum(1)); I[fl < 0] = I[fl < 0][:, ::-1]
    # ---------- bones and weights
    BN, base = [], {}; 
    for i in range(len(S['t'])):
        if i in T: B = 3 if T[i]['cls'] == 'finger' else 7 if S['t'][i]['n'] >= 9 else 5; base[i] = (len(BN), B); BN += bones(T[i], B)
    hb = []; 
    for h in H: R = np.stack([qrot(h['q'], np.eye(3)[c]) for c in range(3)], 1); X = np.eye(4); X[:3, :3] = R; X[:3, 3] = h['O']; hb.append(len(BN)); BN += [X, X.copy()]
    W = np.zeros((len(V), len(BN)), 'f4'); ds = {}; 
    for i in ids: ds[i] = tube_field(V, T[i], T[i]['cls'], cfg, 0)
    A = np.stack([ds[i][0] for i in ids], 1); hd = []; hj = []
    for h in H: l = qrot(h['q']*np.array([-1, -1, -1, 1]), V - h['O'])/h['s']; a, j = skull(l, h); f = head_field(l, h) if h.get('cloth') else np.minimum(a, j); hd.append(f*h['s']); hj.append(ss(-.006, .010, a - j)*(l[:, 1] < -.03) if not h.get('cloth') else 0*a)
    AA = np.concatenate([A, np.stack(hd, 1)], 1); mn = AA.min(1, keepdims=True); owner = AA.argmin(1)
    allow = np.zeros((AA.shape[1],)*2, bool); ix = {i: n for n, i in enumerate(ids)}
    for i in ids: allow[ix[i], ix[i]] = 1; (par[i] is not None) and allow.__setitem__((ix[i], ix[par[i]]), True); (par[i] is not None) and allow.__setitem__((ix[par[i]], ix[i]), True)
    for n in range(len(H)): # a head belongs to whatever curve ends nearest to it
        c = min(ids, key=lambda i: min(np.linalg.norm(T[i]['C'] - H[n]['O'], axis=1)) - (0 if T[i]['cls'] == 'finger' else .05)); m = len(ids) + n; allow[m, m] = allow[m, ix[c]] = allow[ix[c], m] = True
    w = np.exp(-(AA - mn)/.022)*allow[owner]; w[w < .04] = 0; w /= w.sum(1, keepdims=True)
    for i in ids: b0, B = base[i]; u = ds[i][1]*(B - 1); j = np.minimum(B - 2, u.astype(int)); f = u - j; r = np.arange(len(V)); W[r, b0 + j] += w[:, ix[i]]*(1 - f); W[r, b0 + j + 1] += w[:, ix[i]]*f
    for n, b in enumerate(hb): W[:, b] += w[:, len(ids) + n]*(1 - hj[n]); W[:, b + 1] += w[:, len(ids) + n]*hj[n]
    # ---------- colour, from the shape itself
    ao = (np.clip(samp(V + Nn*.022)/.022, 0, 1)*.45 + np.clip(samp(V + Nn*.06)/.06, 0, 1)*.55); C = np.array([S['t'][ids[int(o)]]['c'] if o < len(ids) else (1, .95, .9) for o in owner], float); tone = np.array(cfg['tone'])
    base_c = np.minimum(C, 1.1); flesh = not cfg.get('bark') and not cfg.get('cloth') and not cfg.get('wrap'); mot = noise(V, 9)[:, None]; fine = noise(V, 34)[:, None]; col = base_c*tone*(.42 + .75*ao[:, None]**1.2)*(.72 + .45*mot)*(.82 + .36*fine)
    if flesh: col *= 1 - (np.array([.10, .55, .60])*(1 - ao[:, None])*.8); br = ss(.60, .74, noise(V + 7, 6.5))[:, None]; col = col*(1 - br*.55*np.array([.45, .85, .8])) # bruises
    for i in ids:
        if T[i]['cls'] == 'finger': o = owner == ix[i]; col[o] *= (1 - .62*ss(.25, 1, ds[i][1][o]))[:, None]
    for n, h in enumerate(H):
        o = owner == len(ids) + n; l = qrot(h['q']*np.array([-1, -1, -1, 1]), V - h['O'])/h['s']; ax = np.abs(l[:, 0])/h.get('wide', 1); y = l[:, 1]/h.get('long', 1); f = np.ones(len(V))
        if h.get('cloth') or h.get('wood'): o = (np.abs(l[:, 0]) < .15)*(np.abs(l[:, 1]) < .19)*(l[:, 2] > .02); f *= 1 - .97*ss(1.35, .75, np.sqrt(((ax - .044)/.030)**2 + ((y - .032)/.034)**2)); f *= 1 - .97*ss(1.3, .75, np.sqrt((ax/.036)**2 + ((y + .088)/.064)**2)); f *= 1 - .45*ss(1.4, .5, np.sqrt(((ax - .095)/.03)**2 + ((y + .05)/.06)**2)); col[o] *= f[o][:, None]; continue
        if not h.get('blind'): f *= 1 - .97*ss(1.35, .75, np.sqrt(((ax - .033)/.0235)**2 + ((y - .012)/.0225)**2))*(l[:, 2] > .02)
        else: f *= 1 - .55*ss(1.5, .5, np.sqrt(((ax - .033)/.024)**2 + ((y - .010)/.020)**2))*(l[:, 2] > .02)
        f *= 1 - .92*ss(1.4, .7, np.sqrt((ax/.013)**2 + ((y + .025)/.015)**2))*(l[:, 2] > .06); a, j = skull(l, h); mouth = (l[:, 2] > -.02)*(y < -.042)*(ax < .046)*(Nn@qrot(h['q'], np.array([0, 0, 1.])) < .35); lit = np.where(mouth, .16, 1.); col[o] = (col[o]*1.16*f[o][:, None]*np.where(mouth[o], .22, 1.)[:, None])*np.where(mouth[o][:, None], np.array([1.7, .55, .5]), 1)
    if cfg.get('wound'): a, b, w0 = cfg['wound']; yy = np.clip((V[:, 1] - a)/(b - a), 0, 1); wd = w0*np.sin(np.pi*yy)**.6 + .02; iw = ss(1.35, .7, np.abs(V[:, 0])/wd)*(V[:, 2] < 0)*(V[:, 1] > a)*(V[:, 1] < b); dp = ss(0, .11, V[:, 2] - np.interp(V[:, 1], *cfg['front'])); col = col*(1 - iw[:, None]) + iw[:, None]*np.array([.62, .10, .08])*(1 - .92*dp[:, None])*(.5 + .7*noise(V, 40)[:, None])
    # ---------- teeth and what is left of the eyes: hard little things set into it
    ev, ei, ec, ew = [], [], [], []
    def cone(b, d, L, r, c, bone, h, up=None):
        z = nrm(d); x = nrm(np.cross(z, [.3, .2, .9])); y = np.cross(z, x); n0 = len(V) + len(ev); P = [b + (x*np.cos(a) + y*np.sin(a))*r for a in (0, 2.09, 4.19)] + [b + z*L]; ev.extend(P); ec.extend([np.array(c)*.55]*3 + [np.array(c)]); ew.extend([bone]*4); ei.extend([[n0, n0+1, n0+3], [n0+1, n0+2, n0+3], [n0+2, n0, n0+3]])
    rg = np.random.default_rng(len(k) + 3)
    for n, h in enumerate(H):
        to = lambda l: h['O'] + qrot(h['q'], np.array(l)*np.array([h.get('wide', 1), h.get('long', 1), 1]))*h['s']; dr = lambda l: qrot(h['q'], np.array(l, float))
        if h['teeth']:
            a = JA*h['jaw']; ca, sa = np.cos(a), np.sin(a); c0 = np.array([0, -.035, -.005]); jw = lambda q: (lambda v: np.array([v[0], v[1]*ca + v[2]*sa, -v[1]*sa + v[2]*ca]) + c0)(np.array(q) - c0)
            for i in range(12):
                f = (i + .5)/12*2 - 1; x = f*.036; z = .078 - .030*f*f*1.2; L = h['teeth']*rg.uniform(.55, 1.3); tc = np.array([1.05, .95, .66])*rg.uniform(.65, 1); 
                if rg.random() < .9: cone(to((x, -.050 + .004*abs(f), z)), dr((rg.normal(0, .15), -1, rg.normal(.05, .12))), L*h['s'], .0052*h['s'], tc, hb[n], h)
                x = f*.034; z = .082 - .028*f*f
                if rg.random() < .9: b = jw((x, -.080, z)); d = jw((x + rg.normal(0, .15), -.080 + 1, z + rg.normal(.05, .12))) - b; cone(to(b), dr(d), L*.85*h['s'], .0052*h['s'], tc, hb[n] + 1, h)
        if h.get('eye', 1) and not h.get('blind') and not h.get('cloth') and not h.get('wood') and k != 'usher':
            for sx in (-1, 1): # a wet point of light, far back, not quite level
                c = np.array([sx*.033, .012 + sx*.0015, .056]); r = .0062*h.get('eye', 1); n0 = len(V) + len(ev); O6 = [(r, 0, 0), (-r, 0, 0), (0, r, 0), (0, -r, 0), (0, 0, r)]; ev.extend([to(c + np.array(o)) for o in O6]); ec.extend([np.array([1.25, 1.2, 1.0])]*5); ew.extend([hb[n]]*5); ei.extend([[n0+4, n0, n0+2], [n0+4, n0+2, n0+1], [n0+4, n0+1, n0+3], [n0+4, n0+3, n0]])
    if ev: ev = np.array(ev); W = np.concatenate([W, np.zeros((len(ev), len(BN)), 'f4')]); W[len(V) + np.arange(len(ev)), ew] = 1; Nn = np.concatenate([Nn, np.tile(np.array([[0, .3, 1]]), (len(ev), 1))]); 
    if len(ev): 
        for n in range(len(ev)): h = H[[i for i, b in enumerate(hb) if ew[n] in (b, b+1)][0]]; Nn[len(V)+n] = qrot(h['q'], np.array([0, .3, .95]))
        V = np.concatenate([V, ev]); col = np.concatenate([col, np.array(ec)]); I = np.concatenate([I, np.array(ei)])
    si = np.argsort(-W, 1)[:, :4]; sw = np.take_along_axis(W, si, 1); sw /= sw.sum(1, keepdims=True); print(k, 'grid', tuple(dim), 'pieces', big, 'verts', len(V), 'tris', len(I), 'bones', len(BN), flush=True)
    info = dict(gone=sorted(drop), b=[[round(float(x), 5) for x in np.linalg.inv(m)[:3].T.reshape(-1)] for m in BN], t={str(i): [base[i][0], base[i][1], *[round(float(x), 4) for x in np.concatenate([bones(T[i], base[i][1])[0][:3, 2], bones(T[i], base[i][1])[0][:3, 0]])]] for i in ids}, h=[[hb[n], h['s'], round(JA*h['jaw'], 3)] for n, h in enumerate(H)])
    return V, Nn, np.clip(col, 0, 1.25), si, sw, I, info
if __name__ == '__main__':
    import os; out = sys.argv[2]; head = {}; blob = b''
    if ONLY and os.path.exists(out): raw = open(out, 'rb').read(); n = int.from_bytes(raw[:4], 'little'); head = json.loads(raw[4:4+n]); blob = raw[4+n:]
    chunks = {k: blob[v['o']:v['o'] + v['z']] for k, v in head.items()}
    for k in (ONLY or list(CFG)):
        V, Nn, C, si, sw, I, info = build(k); lo, hi = V.min(0), V.max(0); q = np.round((V - lo)/(hi - lo)*65535).astype('<u2'); sw = np.round(sw*255).astype(int); sw[:, 0] += 255 - sw.sum(1)
        st = CFG[k].get('static'); chunks[k] = b''.join([q.tobytes(), I.astype('<u2').tobytes(), np.round(Nn*127).astype('i1').tobytes(), np.round(C/1.25*255).astype('u1').tobytes()] if st else [q.tobytes(), I.astype('<u2').tobytes(), np.round(Nn*127).astype('i1').tobytes(), np.round(C/1.25*255).astype('u1').tobytes(), si.astype('u1').tobytes(), sw.astype('u1').tobytes()]); chunks[k] += b'\0'*(-len(chunks[k]) % 4); head[k] = dict(dict(b=[], t={}, h=[]) if st else info, n=len(V), f=len(I), lo=[round(float(x), 5) for x in lo], hi=[round(float(x), 5) for x in hi])
    o = 0; body = b''
    for k in chunks: head[k]['o'] = o; head[k]['z'] = len(chunks[k]); o += len(chunks[k]); body += chunks[k]
    j = json.dumps(head, separators=(',', ':')).encode(); j += b' '*(-len(j) % 4); open(out, 'wb').write(len(j).to_bytes(4, 'little') + j + body); print('file', 4 + len(j) + len(body))
