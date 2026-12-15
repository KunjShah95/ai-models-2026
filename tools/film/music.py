# Composes the film's music bed (needs numpy). Writes music.wav, 62.2 s, 44.1 kHz stereo.
import numpy as np, wave
SR, T = 44100, 62.2
n = int(SR*T); t = np.arange(n)/SR
rng = np.random.default_rng(2026)
hz = lambda m: 440*2**((m-69)/12)
# chords as MIDI notes, changing on the film's cuts
CH = [(0,'Am9',[45,57,60,64,71]),(8,'Fmaj7',[41,53,57,60,64]),(15.5,'C',[48,55,60,64,67]),(23,'G6',[43,55,59,62,64]),
      (29,'Am9',[45,57,60,64,71]),(36.4,'Fmaj7#11',[41,53,57,64,71]),(44.4,'C/E',[40,55,60,64,67]),(51,'G',[43,55,59,62,67]),(56.2,'Cmaj9',[36,55,59,62,64])]
def env_for(a, b, fade=1.6):
    e = np.clip((t-a)/fade, 0, 1) * np.clip((b-t)/fade + 1, 0, 1)
    return e*e*(3-2*e)
pad = np.zeros(n)
for k,(a,name,notes) in enumerate(CH):
    b = CH[k+1][0] if k+1 < len(CH) else T
    e = env_for(a, b+1.2)
    for j,m in enumerate(notes):
        f = hz(m); tone = np.zeros(n)
        for det in (-0.12, 0.0, 0.12):           # three slightly detuned voices for width
            ph = rng.uniform(0, 6.28)
            for h, amp in ((1,1),(2,.32),(3,.14),(4,.06)):   # soft, filtered-saw colour
                tone += amp*np.sin(2*np.pi*(f*h + det*h)*t + ph*h)
        lfo = 0.85 + 0.15*np.sin(2*np.pi*(0.07 + 0.013*j)*t + j)
        pad += tone*lfo*e*(0.9 if j else 1.2)/(len(notes)*3)
# soft pulse while the camera rides: a low "rail" thump at 100 bpm, ducking the pad a touch
pulse = np.zeros(n); beat = 0.6
for bt in np.arange(8.0, 36.2, beat):
    i0 = int(bt*SR); L = int(0.5*SR); tt = np.arange(L)/SR
    f = 52*np.exp(-tt*9) + 38
    k = np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-tt*7.5)
    ramp = min(1, (bt-8)/4) * (1 - max(0, (bt-33)/3.2))
    pulse[i0:i0+L] += k[:max(0, min(L, n-i0))] * 0.55 * ramp
# riser into the map, then low hits on the cuts
noise = rng.standard_normal(n)
from numpy.fft import rfft, irfft
def lowpass(x, fc):
    X = rfft(x); fr = np.fft.rfftfreq(len(x), 1/SR); X[fr > fc] *= np.exp(-(fr[fr > fc]-fc)/fc*4); return irfft(X, len(x))
riser = lowpass(noise, 2500) * np.clip((t-33.2)/3.2, 0, 1)**2.2 * (t < 36.45) * 0.22
hits = np.zeros(n)
for ht, g in ((36.4, 1.0), (44.4, 0.8), (56.2, 0.9)):
    i0 = int(ht*SR); L = int(3.2*SR); tt = np.arange(L)/SR
    boom = np.sin(2*np.pi*(34 + 30*np.exp(-tt*5))*tt) * np.exp(-tt*1.4) + 0.25*lowpass(rng.standard_normal(L), 400)*np.exp(-tt*3)
    hits[i0:i0+L] += boom[:max(0,min(L,n-i0))]*0.7*g
mix = pad*0.9 + pulse + riser + hits
mix *= np.clip(t/1.0, 0, 1) * np.clip((T-t)/2.4, 0, 1)      # fade in from black, out at the end
mix = np.tanh(mix*1.4)/1.4
st = np.stack([mix, np.roll(mix, int(0.011*SR))*0.96], 1)   # a little stereo width
st /= np.abs(st).max()/0.8
with wave.open('music.wav','wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st*32767).astype('<i2').tobytes())
print('music ok', st.shape)
