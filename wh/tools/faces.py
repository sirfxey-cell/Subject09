# Turns the rendered faces into damaged little photographs with a dark body under them. python3 faces.py <folder with f<n>.<frame> and raw*.png> <out.png>
import sys, io, numpy as np
from PIL import Image
D, out = sys.argv[1], sys.argv[2]; N, W, H = 12, 96, 192; sheet = Image.new('RGBA', (W*N, H*2)); B8 = np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16.
def body(i, R):
    a = np.asarray(Image.open(f'{D}/raw{i%8}.png').convert('RGB')).astype(float); m = ~((a[...,0] > 150) & (a[...,2] > 150) & (a[...,1] < 90)); ys, xs = np.where(m); y0, y1 = ys.min(), ys.max(); y0 = int(y0 + (y1 - y0)*.27); a, m = a[y0:y1], m[y0:y1]; xs = np.where(m.any(0))[0]; x0, x1 = xs.min(), xs.max(); a, m = a[:, x0:x1], m[:, x0:x1]; L = a.mean(2)/np.percentile(a.mean(2)[m], 95); L[~m] = 0
    w = int(W*R.uniform(.62, .8)); h = 112; l = np.asarray(Image.fromarray((np.clip(L, 0, 1)*255).astype('uint8')).resize((w, h), 1))/255.; k = np.asarray(Image.fromarray((m*255).astype('uint8')).resize((w, h), 1)) > 110; return l, k
for n in range(N):
    for f in range(2):
        R = np.random.default_rng(n*7 + 1); a = np.fromfile(f'{D}/f{n}.{f}', 'f4').reshape(512, 384, 4); c = np.clip(a[..., :3], 0, 4)
        c = c*1.4; g = c.mean(2, keepdims=True); c = g + (c - g)*[.75, .45, .9, .5][n % 4]; c = np.clip(c, 0, 1)**.62; c = np.clip((c - .17)*1.42, 0, 1)
        im = Image.fromarray((c*255).astype('uint8')); al = Image.fromarray((a[..., 3]*255).astype('uint8'))
        cw, ch = 92, 123; im, al = im.resize((cw, ch), Image.BOX), al.resize((cw, ch), Image.BOX); b = io.BytesIO(); im.save(b, 'JPEG', quality=26, subsampling=2); im = Image.open(b).convert('RGB'); x = np.asarray(im).astype(float)/255; k = np.asarray(al) > 128
        R = np.random.default_rng(n*31 + f*5 + 3); yy, xx = np.mgrid[0:ch, 0:cw]; s = np.zeros(ch)
        for _ in range(3 + n % 3): y0 = int(R.integers(0, ch - 8)); s[y0:y0 + int(R.integers(2, 9))] += R.integers(-7, 8)
        s += 1.6*np.sin(np.arange(ch)*.13 + n); X = np.clip(xx + s[:, None], 0, cw - 1).astype(int); x, k = x[yy, X], k[yy, X]
        if n % 3 == 1: d = 5; x[d:] = np.maximum(x[d:], x[:-d]*.55)       # moved while the shutter was open
        if n % 4 == 2: x = np.maximum(x, np.roll(x, 6, 1)*.45); k = k | (np.roll(k, 6, 1) & (x.mean(2) > .1))
        for _ in range([0, 26, 0, 34, 14, 0, 40, 0, 22, 30, 0, 18][n]):     # wet hair
            hx, hy, L = R.uniform(.12, .88)*cw, R.uniform(.04, .16)*ch, R.uniform(.25, .95)*ch; v = R.uniform(-.12, .12) + (hx/cw - .5)*.16
            for t in range(int(L)):
                q, w = int(hy + t), int(hx + v*t + 1.4*np.sin(t*.12 + hx)); 
                if q < ch and 0 <= w < cw and (abs(w - cw*.5) > cw*.10 or t < L*.3): x[q, w] = x[q, w]*.12; k[q, w] = True
        full, mk = np.zeros((H, W, 3)), np.zeros((H, W), bool); l, bk = body(n*3 + 1, R); by, bx = H - l.shape[0], (W - l.shape[1])//2; tone = np.array([.23, .20, .17]) if n % 2 else np.array([.15, .15, .15]); full[by:, bx:bx + l.shape[1]] = (l[..., None]**1.4)*tone + .012; mk[by:, bx:bx + l.shape[1]] = bk
        ox = (W - cw)//2; lum = x.mean(2); fade = np.clip((ch - yy)/26., 0, 1); use = k & ((lum > .035) | (R.random((ch, cw)) < .75)) & (R.random((ch, cw)) < fade + .15); y0 = 0; full[y0:y0 + ch, ox:ox + cw][use] = x[use]; mk[y0:y0 + ch, ox:ox + cw] |= use
        yy, xx = np.mgrid[0:H, 0:W]; no = R.normal(0, .035, (H, W, 1)); full = np.clip(full + no*(full > .02), 0, 1); d = B8[yy % 4, xx % 4][..., None]; full = np.floor(full*15 + d)/15; sheet.paste(Image.fromarray(np.dstack([np.clip(full, 0, 1)*255, mk*255]).astype('uint8'), 'RGBA'), (n*W, f*H))
sheet.save(out); print(sheet.size)
