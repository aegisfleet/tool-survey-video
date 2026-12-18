#!/usr/bin/env python3
"""Generate a bespoke 15.0s cinematic stereo 48kHz soundtrack for the 3D motion demo."""

import math
import wave
import numpy as np

SR = 48000
DUR = 15.0
N = int(SR * DUR)
t = np.linspace(0, DUR, N, endpoint=False)

rng = np.random.default_rng(42)

def lowpass_1pole(x: np.ndarray, cutoff_hz: np.ndarray) -> np.ndarray:
    """Time-varying 1-pole lowpass filter (vectorized block-wise for speed)."""
    out = np.zeros_like(x)
    block = 256
    y = 0.0
    for i in range(0, len(x), block):
        fc = float(np.clip(cutoff_hz[i], 30.0, SR * 0.45))
        alpha = 1.0 - math.exp(-2.0 * math.pi * fc / SR)
        seg = x[i : i + block]
        for j in range(len(seg)):
            y += alpha * (seg[j] - y)
            out[i + j] = y
    return out

def env_adsr(t_arr, start, attack, hold, release):
    e = np.zeros_like(t_arr)
    rel_t = t_arr - start
    m1 = (rel_t >= 0) & (rel_t < attack)
    m2 = (rel_t >= attack) & (rel_t < attack + hold)
    m3 = (rel_t >= attack + hold) & (rel_t < attack + hold + release)
    if attack > 0:
        e[m1] = rel_t[m1] / attack
    e[m2] = 1.0
    if release > 0:
        e[m3] = np.clip(1.0 - (rel_t[m3] - attack - hold) / release, 0.0, 1.0) ** 1.6
    return e

# 1. Warm cinematic sub-bass + harmonic pad (D minor / D sus2 cinematic progression)
# Act 1 (0-3.2): D2 (73.42), Act 2 (3.2-6.8): A1 (55.00), Act 3 (6.8-10.2): B1 (61.74), Act 4-5 (10.2-15.0): D2 (73.42)
chords = [
    (0.0, 3.4, [73.42, 146.83, 220.00, 329.63, 440.00]),   # Dsus2
    (3.2, 3.8, [55.00, 110.00, 220.00, 293.66, 329.63]),   # Asus4
    (6.8, 3.6, [61.74, 123.47, 246.94, 293.66, 440.00]),   # Bm7
    (10.2, 4.8, [73.42, 146.83, 220.00, 293.66, 440.00, 587.33]),  # D5/Dmaj shimmer
]

pad_l = np.zeros(N)
pad_r = np.zeros(N)

for start, length, freqs in chords:
    env = env_adsr(t, start, 0.55, max(0.1, length - 1.35), 0.95)
    for idx, f in enumerate(freqs):
        # Slight stereo detune for lush cinema width
        det = 0.0022 * (idx + 1)
        amp = 0.22 if idx == 0 else (0.11 / (idx ** 0.55))
        # Rich harmonic blend (sine + soft 2nd/3rd)
        sig_l = np.sin(2 * np.pi * f * (1 - det) * t) + 0.25 * np.sin(2 * np.pi * 2 * f * (1 - det) * t)
        sig_r = np.sin(2 * np.pi * f * (1 + det) * t) + 0.25 * np.sin(2 * np.pi * 2 * f * (1 + det) * t)
        pad_l += env * amp * sig_l
        pad_r += env * amp * sig_r

# Slow evolving filter sweep on pad
pad_cutoff = 420.0 + 950.0 * (0.5 - 0.5 * np.cos(2 * np.pi * t / 15.0))
pad_l = lowpass_1pole(pad_l, pad_cutoff)
pad_r = lowpass_1pole(pad_r, pad_cutoff)

# 2. Subtle rhythmic tech pulse (120 BPM = 0.5s eighth-note arpeggio shimmer in Acts 2-4)
pulse_l = np.zeros(N)
pulse_r = np.zeros(N)
arp_notes = [293.66, 329.63, 440.00, 587.33, 440.00, 329.63, 493.88, 587.33]
for step in range(6, 26):  # 3.0s to 13.0s
    st = step * 0.5
    f = arp_notes[step % len(arp_notes)]
    e = env_adsr(t, st, 0.015, 0.04, 0.32)
    tone = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2 * t)
    pan = 0.35 if step % 2 == 0 else 0.65
    pulse_l += e * 0.085 * (1.0 - pan) * tone
    pulse_r += e * 0.085 * pan * tone

# 3. Cinema sub-impacts + filtered whooshes on act transitions
sfx_l = np.zeros(N)
sfx_r = np.zeros(N)
noise_l = rng.standard_normal(N)
noise_r = rng.standard_normal(N)

transitions = [0.05, 3.2, 6.8, 10.2, 13.0]
for tr in transitions:
    # Sub drop boom
    rel = np.maximum(0.0, t - tr)
    mask = (t >= tr) & (t < tr + 1.1)
    freq_sweep = 95.0 * np.exp(-rel[mask] * 4.2) + 34.0
    phase = 2 * np.pi * np.cumsum(freq_sweep) / SR
    boom = np.sin(phase) * np.exp(-rel[mask] * 3.8) * 0.42
    sfx_l[mask] += boom
    sfx_r[mask] += boom

    # Pre-transition riser whoosh (0.8s before transition, except at 0.05)
    if tr > 1.0:
        w_start = tr - 0.85
        w_env = env_adsr(t, w_start, 0.72, 0.05, 0.25)
        w_cut = 180.0 + 3200.0 * w_env
        wl = lowpass_1pole(noise_l * w_env * 0.16, w_cut)
        wr = lowpass_1pole(noise_r * w_env * 0.16, w_cut)
        sfx_l += wl
        sfx_r += wr

# 4. Crystalline lockup harmonic chime at Act 5 (13.0s)
chime_freqs = [587.33, 880.00, 1174.66, 1318.51]  # D5, A5, D6, E6
for idx, f in enumerate(chime_freqs):
    st = 13.0 + idx * 0.045
    e = env_adsr(t, st, 0.01, 0.05, 1.75)
    bell = np.sin(2 * np.pi * f * t) + 0.18 * np.sin(2 * np.pi * f * 2.0 * t)
    pan = 0.3 + 0.4 * (idx / max(1, len(chime_freqs) - 1))
    sfx_l += e * 0.095 * (1.0 - pan) * bell
    sfx_r += e * 0.095 * pan * bell

# Mix & master with smooth fade-in / fade-out and soft limiter
mix_l = pad_l + pulse_l + sfx_l
mix_r = pad_r + pulse_r + sfx_r

fade_in = np.clip(t / 0.35, 0.0, 1.0)
fade_out = np.clip((DUR - t) / 0.85, 0.0, 1.0)
mix_l *= fade_in * fade_out
mix_r *= fade_in * fade_out

# Soft-clip & normalize peak to -1.5 dBFS
mix_l = np.tanh(mix_l * 1.15)
mix_r = np.tanh(mix_r * 1.15)
peak = max(np.max(np.abs(mix_l)), np.max(np.abs(mix_r)), 1e-6)
gain = 0.84 / peak
mix_l *= gain
mix_r *= gain

interleaved = np.empty((N, 2), dtype=np.int16)
interleaved[:, 0] = np.clip(mix_l * 32767.0, -32768, 32767).astype(np.int16)
interleaved[:, 1] = np.clip(mix_r * 32767.0, -32768, 32767).astype(np.int16)

out_path = "/working_dir/c_0fd7cdd74f5a89eb/artifacts/file_generation/ttl=63d/intermediate/commercial-3d-demo/soundtrack.wav"
with wave.open(out_path, "wb") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    wf.writeframes(interleaved.tobytes())
print(f"Generated {out_path} ({DUR}s, {SR}Hz stereo)")
