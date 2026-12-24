# Damages the six others, each in its own way: python3 figs.py <folder with fg<who><picture>.raw> <out.png>. Two rows of six, colour + alpha.
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, map_coordinates as mc
src, out = sys.argv[1:3]; W, H = 576, 720; w, h = 176, 220; R = np.random.default_rng(4117); sheet = np.zeros((h*2, w*6, 4))
nz = lambda s: (lambda q: (q - q.min())/np.ptp(q))(gf(R.random((H, W)), s)); Y, X = np.mgrid[0:H, 0:W].astype(float)
COL = [([10, 14, 8], [196, 204, 150]), ([22, 8, 8], [226, 176, 158]), ([4, 6, 16], [120, 150, 190]), ([16, 9, 3], [214, 170, 104]), ([3, 3, 4], [70, 66, 62]), ([14, 2, 2], [214, 96, 74])]
for k in range(6):
    for f in range(2):
        a = np.fromfile(f'{src}/fg{k}{f}.raw', 'f4').reshape(H, W, 2); L, M = a[..., 0].copy(), a[..., 1].copy()
        if k == 0:   # torn into strips that were put back a little wrong
            sh = np.zeros(H); i = 0
            while i < H: n = int(R.integers(5, 44)); sh[i:i+n] = R.normal(0, 11) if R.random() < .34 else 0; i += n
            L, M = (mc(q, [Y, X + sh[:, None]], order=1) for q in (L, M)); L = np.clip(L*1.25 - .06, 0, 1)
        elif k == 1: # a colour photograph of something too close, gone soft and greasy
            b = gf(L, 9); L = np.clip(L*.7 + b*.6, 0, 1); d = nz(16); L, M = (mc(q, [Y + (d - .5)*26, X + (nz(14) - .5)*22], order=1) for q in (L, M)); L *= .55 + .6*nz(4)
        elif k == 2: # moved while the shutter was open
            ac, am = L.copy(), M.copy()
            for d in range(1, 34): ac = np.maximum(ac, np.roll(L, -d*3, 1)*.95**d*.62); am = np.maximum(am, np.roll(M, -d*3, 1)*(R.random((H, W)) < .9**d*.8))
            L, M = ac, am
        elif k == 3: # two pictures on one piece of film
            L = np.maximum(L, np.roll(L[:, ::-1], 22, 1)*.42); M = np.maximum(M, (np.roll(M[:, ::-1], 22, 1) > .5)*.55); L *= 1 - .5*(nz(26) > .60)
        elif k == 4: # almost all of it is dark. Only the eyes took the light
            e = np.clip(L - .93, 0, 1)*14; L = np.clip(L, 0, .9)**1.5*.55 + gf(e, 1.5)*2.2 + e*2; L = np.clip(L, 0, 2.6)
        else:        # developed twice, the second time backwards
            s = gf(L, 1.2); L = np.where(np.sin(Y*.05 + nz(20)*5) > .25, np.clip(.92 - s, 0, 1)*M, s*1.15); L = np.clip(L, 0, 1)
        rot = nz(2.6 + k*.5); M = M*(rot < (.86 if k != 4 else .97)); g = np.asarray(Image.fromarray((np.clip(L/2.6 if k == 4 else L, 0, 1)*255).astype('u1')).resize((w, h), Image.BOX)).astype(float)/255*(2.6 if k == 4 else 1); m = np.asarray(Image.fromarray((np.clip(M, 0, 1)*255).astype('u1')).resize((w, h), Image.BOX)).astype(float)/255
        g = np.clip(g + R.normal(0, .06, g.shape), 0, 2.6); g = np.floor(g*11 + R.random(g.shape))/11; m = m > .34 + .3*R.random(m.shape); m[:, :2] = m[:, -2:] = 0; m[:2] = 0
        c0, c1 = (np.array(q, float) for q in COL[k]); im = c0 + (c1 - c0)*np.minimum(g, 2.4)[..., None]*(1 if k != 4 else 1.35); sheet[f*h:(f+1)*h, k*w:(k+1)*w, :3] = np.clip(im, 0, 255); sheet[f*h:(f+1)*h, k*w:(k+1)*w, 3] = m*255
Image.fromarray(sheet.astype('u1'), 'RGBA').quantize(96, method=Image.Quantize.FASTOCTREE).convert('RGBA').save(out); print(Image.open(out).size)
