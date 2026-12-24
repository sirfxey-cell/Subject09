# Damages the sculpted figure: python3 still.py <folder with s0..5.raw> <out.png>. Six frames side by side, grey + alpha.
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, map_coordinates as mc
src, out = sys.argv[1:3]; W, H = 576, 720; w, h = 208, 260; R = np.random.default_rng(1909); fr = [np.fromfile(f'{src}/s{i}.raw', 'f4').reshape(H, W, 2) for i in range(6)]; sheet = np.zeros((h, w*6, 2))
sm = lambda n, s: (lambda q: (q - q.mean())/(q.std() + 1e-6))(gf(R.normal(0, 1, n), s))
for k, a in enumerate(fr):
    L, M = a[..., 0].copy(), a[..., 1].copy(); b = fr[(k*2 + 1) % 6]; Y, X = np.mgrid[0:H, 0:W].astype(float); cy = np.where(M.any(1))[0]; top = cy[0]
    # the picture was pulled while it dried: long slow bends, then torn slices
    dx = sm(H, 38)*7 + sm(H, 9)*1.2; i = 0; sl = np.zeros(H)
    while i < H:
        n = int(R.integers(6, 60)); sl[i:i+n] = R.normal(0, 9) if R.random() < .13 else 0; i += n
    X2 = X + (dx + sl)[:, None]; stretch = np.clip((Y - top - 20)/170, 0, 1); Y2 = Y - 16*np.sin(stretch*np.pi)
    L = mc(L, [Y2, X2], order=1); M = mc(M, [Y2, X2], order=1)
    # a second body, a little behind it
    s = (-1)**k; bL = mc(b[..., 0], [Y*1.03 - 26, X + s*30], order=1); bM = mc(b[..., 1], [Y*1.03 - 26, X + s*30], order=1); L = np.maximum(L, bL*.20); M2 = np.maximum(M, bM*.42)
    # smear one way, only where it was bright
    acc = L.copy(); t = L.copy()
    for d in range(1, 26): t = np.roll(t, s, 1)*.90; acc = np.maximum(acc, t*(.55 + .25*np.sin(Y*.21 + k)))
    L = L*.72 + acc*.34; M2 = np.maximum(M2, np.clip(acc*2.2, 0, .8)*(gf(R.random((H, W)), 1.2) > .47))
    # hair: wet strands from the crown, down over the face
    hy, hx = np.where(M[top:top+70] > .5); cx = hx.mean() if len(hx) else W/2
    for _ in range(30):
        x = cx + R.normal(0, 30); y = top + 14 + R.random()*26 + abs(x - cx)*.45; n = int(R.integers(60, 250)); v = R.normal(0, .12); c = R.uniform(.0, .05)
        for j in range(n):
            xi, yi = int(x), int(y + j)
            if 0 <= yi < H and 1 <= xi < W - 1: q = .82 if j < n*.7 else .82*(n - j)/(n*.3); L[yi, xi:xi+2] = L[yi, xi:xi+2]*(1 - q) + c*q; M2[yi, xi:xi+2] = np.maximum(M2[yi, xi:xi+2], q)
            v += R.normal(0, .05); v *= .97; x += v
    # overexposed, underexposed, never right
    L = np.clip(L*1.12 - .10, 0, 1)**1.22; L *= .62 + .38*np.clip(1.25 - np.abs(Y - top - 60)/560, 0, 1); bl = gf(L, 7); L = np.clip(L*1.02 + bl*.34, 0, 1)
    rot = gf(R.random((H, W)), 3); rot = (rot - rot.min())/np.ptp(rot); L *= np.where(rot > .66, .22, 1); M2 *= np.where(rot > .80, 0, 1)
    for _ in range(9): y = int(R.integers(top, H - 8)); n = int(R.integers(1, 5)); L[y:y+n] = np.roll(L[y:y+n], int(R.integers(-34, 34)), 1); M2[y:y+n] = np.roll(M2[y:y+n], int(R.integers(-34, 34)), 1)
    g = np.asarray(Image.fromarray((L*255).astype('u1')).resize((w, h), Image.BOX)).astype(float)/255; m = np.asarray(Image.fromarray((np.clip(M2, 0, 1)*255).astype('u1')).resize((w, h), Image.BOX)).astype(float)/255
    g = np.clip(g + R.normal(0, .045, g.shape)*(g > .03), 0, 1); g = np.floor(g*15 + R.random(g.shape)*.9)/15; m = (m > .30 + .34*R.random(m.shape)).astype(float); m[:, :3] = m[:, -3:] = 0; m[:2] = 0
    sheet[:, k*w:(k + 1)*w, 0] = g; sheet[:, k*w:(k + 1)*w, 1] = m
im = np.clip(sheet[..., 0]*238 + 3, 0, 255).astype('u1'); Image.merge('LA', [Image.fromarray(im), Image.fromarray((sheet[..., 1]*255).astype('u1'))]).save(out); print(Image.open(out).size)
