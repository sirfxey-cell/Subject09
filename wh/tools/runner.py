# Flat, smeared pictures of the visitor. python3 runner.py <folder with raw0..7.png on magenta> <out.png>
import sys, numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]; R = np.random.default_rng(909); KINDS, FR, W, H = 6, 4, 80, 112
raws = [np.asarray(Image.open(f'{src}/raw{i}.png').convert('RGB')).astype(float) for i in range(8)]
def cut(a):
    m = ~((a[..., 0] > 150) & (a[..., 2] > 150) & (a[..., 1] < 90)); a = np.clip(a*(190/np.percentile(a.mean(2)[m], 93)), 0, 255); ys, xs = np.where(m); p = 6
    y0, y1, x0, x1 = max(0, ys.min()-p), ys.max()+p, max(0, xs.min()-p), xs.max()+p; return a[y0:y1, x0:x1], m[y0:y1, x0:x1]
def samp(a, y, x): return a[np.clip(y, 0, a.shape[0]-1).astype(int), np.clip(x, 0, a.shape[1]-1).astype(int)]
sheet = Image.new('RGBA', (W*FR, H*KINDS))
for k in range(KINDS):
    P = R.uniform(0, 6.28, 8); tw = R.uniform(.5, 1.0)*R.choice([-1, 1]); cy = R.uniform(.12, .3); neck = R.uniform(1.5, 3.2); wide = R.uniform(.75, 1.5)
    for f in range(FR):
        a, m = cut(raws[(k*3 + f*(1 + k % 3)) % 8]); b, mb = cut(raws[(k*5 + f + 2) % 8]); h, w = m.shape; v, u = np.mgrid[0:H, 0:W]; y = v/H; x = u/W - .5; q = R.uniform(-1, 1, 6)
        # the top of the body is pulled out like wet paper, the rest is squeezed
        yy = np.where(y < .45, (y/.45)**neck*.3, .3 + (y - .45)/.55*.7); xx = x*wide*(1 + .5*np.sin(y*7 + P[0] + f))
        xx = xx + .10*np.sin(y*9 + P[1] + f*1.7) + .05*np.sin(y*31 + P[2] + f*2.9) + .16*q[0]*np.exp(-((y - .2)/.12)**2)
        r = np.hypot(xx*1.2, yy - cy); an = tw*3.2*np.exp(-(r/.2)**2)*(1 + .3*q[1]); dx, dy = xx, yy - cy; xx = dx*np.cos(an) - dy*np.sin(an); yy = cy + dx*np.sin(an) + dy*np.cos(an)
        # torn rows
        row = np.zeros(H); i = 0
        while i < H:
            n = int(R.integers(2, 11)); row[i:i+n] = R.normal(0, .10) if R.random() < .4 else 0; i += n
        xx = xx + row[:, None]; Y, X = yy*h, (xx + .5)*w; ok = (X >= 0) & (X < w) & (Y >= 0) & (Y < h); M = samp(m, Y, X) & ok; C = samp(a, Y, X)
        # a second body bleeding through the first
        X2 = (xx*.8 + .5 + .16*q[2])*mb.shape[1]; Y2 = (yy*.9 + .06*q[3])*mb.shape[0]; ok2 = (X2 >= 0) & (X2 < mb.shape[1]) & (Y2 >= 0) & (Y2 < mb.shape[0]); M2 = samp(mb, Y2, X2) & ok2; C2 = samp(b, Y2, X2)
        add = M2 & ~M & (np.sin(y*23 + P[4] + f) > .3); t = (M2 & (np.sin(y*40 + P[3]) > .4)) | add; C = np.where(t[..., None], C2, C); M = M | add
        # drips: dark pixels run down the columns
        L = C.mean(2)
        for c in range(W):
            if R.random() < .5:
                s = int(R.integers(int(H*.1), int(H*.8))); n = int(R.integers(5, 34))
                if M[s, c]: C[s:s+n, c] = C[s, c]*np.linspace(1, .5, len(C[s:s+n, c]))[:, None]; M[s:s+n, c] |= R.random(len(M[s:s+n, c])) < .85
        L = C.mean(2)/255; L = np.clip((L - .12)*1.5, 0, 1)**1.25; L = np.floor(L*7 + R.random((H, W))*.8)/7
        col = np.stack([L*205 + 14, L*178 + 8, L*150 + 8], 2); red = (np.sin(y*13 + P[5] + 2.2*np.sin(u*.17 + P[6] + f)) > .86) & (np.sin(u*.23 + P[7] + y*9) > .1) & (L > .2); col[red] = np.stack([L*170 + 40, L*40, L*34], 2)[red]
        # holes where eyes should be, never where you expect
        for e in range(int(R.integers(2, 5))):
            ey, ex = int(H*R.uniform(.06, .42)), int(W*R.uniform(.3, .7)); ry, rx = int(R.integers(2, 9)), int(R.integers(1, 4)); g = ((v - ey)/ry)**2 + ((u - ex)/rx)**2 < 1; col[g & M] = (4, 3, 3)
            if R.random() < .5 and M[ey, ex]: col[ey, ex] = (235, 228, 200)
        M &= np.abs(u/W - .5) < .5 - .16*R.random(H)[:, None]; M &= R.random((H, W)) > .035; im = np.dstack([np.clip(col, 0, 255), M*255]).astype('uint8'); sheet.paste(Image.fromarray(im, 'RGBA'), (f*W, k*H))
sheet.save(out)
