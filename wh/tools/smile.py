"""The sound of the one that smiles. Made only out of recordings the game already has (glass, a violin, metal): sped up, cut into pieces, multiplied by themselves.
usage: smile.py <sfx folder>"""
import sys, subprocess, numpy as np
from scipy.signal import butter, sosfilt
SR = 32000; D = sys.argv[1] + '/'; rng = np.random.default_rng(50)
def rd(k, r=1.):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', D + k + '.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float); x = x/(np.abs(x).max() + 1e-9); n = int(len(x)/r) - 2; return np.interp(np.arange(n)*r, np.arange(len(x)), x)
def fit(x, n): return np.tile(x, n//len(x) + 1)[:n]
def hp(x, f): return sosfilt(butter(3, f, 'high', fs=SR, output='sos'), x)
def lp(x, f): return sosfilt(butter(3, f, 'low', fs=SR, output='sos'), x)
def crush(x, b=14, h=3): return np.round(np.repeat(x[::h], h)[:len(x)]*b)/b
def save(k, x, lvl):
    x = lp(x, 8200); x = np.tanh(x/np.abs(x).max()*1.6); x = x/np.abs(x).max()*lvl; f = 160; x[:f] *= np.linspace(0, 1, f); x[-1600:] *= np.linspace(1, 0, 1600); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0', '-map_metadata', '-1', '-b:a', '72k', D + k + '.mp3'], input=x.astype(np.float32).tobytes(), check=True); print(k, round(len(x)/SR, 2))
# it has seen you: one thin note that laughs
n = int(1.25*SR); t = np.arange(n)/SR; v = fit(rd('strings1', 3.1), n); g = fit(rd('glass1', 1.9), n); trem = (np.sin(6.283*np.cumsum(9 + 15*t)/SR) > -.2).astype(float); trem = np.convolve(trem, np.ones(90)/90, 'same'); a = hp(v*(.6 + .4*g) + .5*g*np.abs(v), 1500)*trem*np.linspace(.35, 1, n); save('smile1', crush(a), .8)
# it is running: the same thing in bits, far too fast, with hard little feet
n = int(1.5*SR); o = np.zeros(n); v = hp(rd('strings2', 3.8), 1700); q = rd('tap2', 1.7); i = 0; s = 0
while i < n - 4000: l = int(rng.uniform(.035, .06)*SR); p = int(rng.uniform(0, max(1, len(v) - l))); w = v[p:p + l]; w = w*np.hanning(len(w)); w = w[:n - i]; o[i:i + len(w)] += w/(np.abs(w).max() + 1e-9)*.8; k = q[:n - i][:3000]; o[i:i + len(k)] += k*.7; i += int((.078 - .018*i/n)*SR)
save('smile2', crush(o, 12, 3), .85)
# standing there: teeth
n = int(2.4*SR); o = np.zeros(n); q = hp(rd('bones1', 2.4), 1900)
for _ in range(34): i = int(rng.uniform(0, n - 1800)); k = q[int(rng.uniform(0, max(1, len(q) - 900))):][:900]*rng.uniform(.3, 1); o[i:i + len(k)] += k*np.hanning(len(k))
save('smile0', o, .5)
# and when it has you
n = int(1.0*SR); t = np.arange(n)/SR; a = crush(hp(fit(rd('strings1', 4.4), n)*fit(rd('screech1', 2.2), n) + .7*fit(rd('glass1', 2.8), n), 1300), 9, 4)*(1 - t/1.0)**.5; b = lp(fit(rd('thud1', .5), n), 300)*np.exp(-t*3); save('smile3', a/np.abs(a).max() + b/np.abs(b).max()*1.1, .95)
