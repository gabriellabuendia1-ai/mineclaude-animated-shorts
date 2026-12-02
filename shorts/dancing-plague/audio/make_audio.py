"""Sound for "The Summer Strasbourg Couldn't Stop Dancing": original score + synthesized SFX + the narration, mixed.

usage (from shorts/dancing-plague/):  python3 -I audio/make_audio.py
reads  voice/voice_v4.wav, voice/voice_v4_words.json, ../../src/videos/dancing/cues.ts (same cue sheet as the picture)
writes audio/out/mix.wav (48 kHz, stereo, 24-bit, exact picture length), stem_voice/music/sfx.wav, cues.md

Music map (the story's joke is in the music: the dancing starts with NO music, the cure is MORE music):
  hook: tabor heartbeat + lonely fife   setting: low drone (famine)   "No music." -> the score stops dead
  collapse..council: no score, only feet   "Luckily" glock sting / "Unluckily" brass wah   "more dancing" drum fill
  stage: full jig (fife, tabor, oom-pah tuba, triangle)   explanation: soft vibes version   "banned" -> gavel, stop
  weddings: solo fiddle ("string instruments")   wagon: slow fife lament   twist: the jig restarts, stops on "But",
  sad trombone on "band."
Standard mix (skill): voice unchanged, music bed +3 dB (voice -10 LU), SFX -6 dB; -15 LUFS, <= -1.2 dBTP.
"""
import os, re, sys, json, time
import numpy as np
from scipy import signal
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dsp import (SR, TAU, ns, tt, rng, lp, hp, bp, reson, peq, dbg, fades, phase, pan, st, place, widen, make_ir, convolve_st,
                 integrated, momentary_max, true_peak, read_wav, write_wav, smooth_noise)
import instruments as I
import sfx_gen as G

ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, "out"); os.makedirs(OUT, exist_ok=True)
CUE = {k: float(v) for k, v in re.findall(r"(\w+): ([\d.]+),", open(os.path.join(ROOT, "../../src/videos/dancing/cues.ts")).read())}
FPS = 30
TOTAL = round((CUE["end"] + 0.6) * FPS)          # same as dstory.ts TOTAL
DUR = TOTAL / FPS
N = ns(DUR)
cut = lambda t: round((t - 0.15) * FPS) / FPS    # dstory.ts k(): shot cuts land just before their word
WORDS = json.load(open(os.path.join(ROOT, "voice/voice_v4_words.json")))
EVENTS = []                                       # (time, what) for cues.md


def log(*a): print(f"[{time.strftime('%H:%M:%S')}]", *a, flush=True)
def ev(t, what): EVENTS.append((t, what))
def F(m): return I.m2f(m)


# ================================================================ instruments not in the kit
def fiddle(f, dur, vel=0.7, r=None, rel=0.12):
    """bowed string: band-limited saw with bow noise, delayed vibrato and a small wooden body"""
    r = r or rng(0)
    n = ns(dur + rel); t = np.arange(n) / SR
    env = np.clip(t / 0.06, 0, 1) * np.clip((dur + rel - t) / rel, 0, 1) * (0.85 + 0.15 * np.sin(TAU * 0.7 * t))
    vib = 14 * np.clip((t - 0.15) / 0.25, 0, 1) * np.sin(TAU * 5.8 * t + r.uniform(0, TAU))
    ph = phase(f * 2 ** (vib / 1200))
    y = sum(np.sin(k * ph) / k * (0.96 ** k) for k in range(1, 14))
    bow = bp(r.standard_normal(n), 2000, 7000, 1) * 0.04
    y = peq(peq(y + bow, 280, 5, 1.4), 2900, 4, 1.0)
    return fades(y * env * vel * 0.35, 0.004, 0.03)


def tabor(vel=0.7, r=None):
    """small medieval drum: snare with loose (no) wires, lower tuning"""
    return I.snare(vel, r, dur=0.4, tune=0.72, snappy=0.18)


# ================================================================ music
D_DOR = {"D": 62, "E": 64, "F": 65, "G": 67, "A": 69, "B": 71, "C": 72, "d": 74, "e": 76, "f": 77, "g": 79, "a": 81}
JIG_A = "A d d e f e d B A d f a g f e d".split()   # 16 eighths: a dorian jig line (own tune)
JIG_B = "f a a g f e d e f d B A G B A F".split()
BEAT = 60 / 132                                     # quarter = 132 bpm, played as straight eighths


def jig(b, t0, t1, vel=1.0, fife=True, drum=True, tuba=True, tri=True, glk=False, r=None, slow=1.0):
    """the band's jig from t0 to t1 (s), cut hard at t1"""
    r = r or rng(7)
    e = BEAT / 2 * slow
    k, t = 0, t0
    line = JIG_A + JIG_B
    while t < t1 - 0.02:
        note = line[k % len(line)]
        d = min(e * 0.92, t1 - t)
        if fife: place(b, pan(I.fife(F(D_DOR[note] + 12), d, 0.55 * vel, r), 0.15), t)
        if glk and k % 2 == 0: place(b, pan(I.vibes(F(D_DOR[note]), 0.5 * vel, r, dur=min(1.4, t1 - t + 0.3)), -0.2), t)
        beat = k % 4
        if drum and beat in (0, 2): place(b, pan(tabor(0.55 * vel if beat == 0 else 0.4 * vel, r), -0.25), t)
        if drum and k % 8 == 7: place(b, pan(tabor(0.3 * vel, r), -0.25), t + e * 0.5)
        if tuba and beat == 0: place(b, pan(I.brass(F(38 if (k // 8) % 2 == 0 else 45), min(e * 1.6, t1 - t), 0.5 * vel, r, kind="tuba"), 0.0), t)
        if tri and beat == 2: place(b, pan(I.triangle(0.18 * vel, r, dur=0.8), 0.45), t)
        k += 1; t = t0 + k * e
    return b


def build_music():
    b = np.zeros((2, N)); r = rng(1518)
    # hook: tabor heartbeat + a few lonely fife notes (one woman, no band)
    for k in range(int(cut(CUE["setting"]) / 0.9)):
        place(b, pan(tabor(0.45, r), -0.1), 0.2 + k * 0.9); place(b, pan(tabor(0.25, r), -0.1), 0.2 + k * 0.9 + 0.22)
    for t, m in [(0.6, "A"), (1.5, "d"), (2.4, "e"), (3.3, "f"), (4.2, "e"), (5.0, "d"), (6.0, "A"), (7.0, "d")]:
        place(b, pan(I.fife(F(D_DOR[m] + 12), 0.7, 0.4, r), 0.2), t)
    ev(0.2, "music: tabor heartbeat + lonely fife (hook)")
    # setting: low drone, famine
    t0, t1 = cut(CUE["setting"]), CUE["noMusic"] - 0.02
    for m, v in [(38, 0.32), (45, 0.22)]:
        x = I.brass(F(m), t1 - t0, v, r, kind="soft")
        place(b, st(x[: ns(t1 - t0)] * np.clip((t1 - t0 - np.arange(ns(t1 - t0)) / SR) / 0.01, 0, 1)), t0)
    for t, m in [(t0 + 0.8, "F"), (t0 + 2.6, "E"), (t0 + 4.6, "D")]:
        place(b, pan(I.fife(F(D_DOR[m] + 12), 1.4, 0.3, r), 0.2), t)
    ev(t0, "music: low drone (famine)"); ev(t1, "music STOPS dead on 'No music.'")
    # stingers
    for k, m in enumerate([74, 78, 81, 86]): place(b, pan(I.glock(F(m), 0.55, r, 1.4), 0.3), CUE["luckily"] - 0.05 + k * 0.09)
    ev(CUE["luckily"], "glock sting up ('Luckily')")
    for k, (m, d) in enumerate([(50, 0.28), (49, 0.28), (48, 0.75)]):
        place(b, pan(I.brass(F(m), d, 0.5, r, kind="horn", fall=-60 if k == 2 else 0), -0.1), CUE["unluckily"] + 0.05 + k * 0.32)
    ev(CUE["unluckily"], "brass wah-wah-wah ('Unluckily')")
    for k in range(8): place(b, pan(tabor(0.3 + 0.07 * k, r), -0.25), CUE["moreDancing"] + 0.05 + k * BEAT / 4)
    ev(CUE["moreDancing"], "tabor fill into the jig ('more dancing')")
    # the stage: the full band
    s0 = cut(CUE["stage"])
    jig(b, s0, cut(CUE["historians"]) + 0.3, 1.0, r=r)
    ev(s0, "music: full jig (fife, tabor, tuba, triangle)")
    # explanation: soft vibes + quiet fife, half speed, until the ban
    jig(b, cut(CUE["historians"]), CUE["banned"] - 0.03, 0.55, fife=False, drum=False, tuba=False, tri=False, glk=True, r=r, slow=2.0)
    ev(cut(CUE["historians"]), "music: soft vibes version (explanation)"); ev(CUE["banned"], "music STOPS on 'banned' (gavel)")
    # weddings: solo fiddle
    w0, w1 = cut(CUE["weddings"]), cut(CUE["worst"])
    tune = [("d", 0.45), ("f", 0.45), ("a", 0.9), ("g", 0.45), ("f", 0.45), ("e", 0.9), ("d", 1.2)]
    t = w0 + 0.1
    for m, d in tune:
        if t >= w1 + 1.0: break
        place(b, pan(fiddle(F(D_DOR[m]), d * 0.95, 0.8, r), 0.35), t); t += d
    ev(w0, "music: solo fiddle (wedding: string instruments only)")
    # wagon: slow fife lament
    t = cut(CUE["worst"]) + 0.6
    for m, d in [("A", 1.2), ("G", 0.6), ("F", 1.2), ("E", 0.6), ("D", 1.8)]:
        place(b, pan(I.fife(F(D_DOR[m] + 12), d * 0.95, 0.3, r), 0.1), t); t += d
    ev(cut(CUE["worst"]), "music: slow fife lament (wagon)")
    # twist: the band starts again ... stops on "But"; sad trombone on "band."
    jig(b, cut(CUE["twist"]) + 0.2, CUE["butWe"] - 0.03, 0.8, r=r)
    ev(cut(CUE["twist"]), "music: the jig restarts"); ev(CUE["butWe"], "music stops ('But')")
    for k, (m, d) in enumerate([(46, 0.32), (45, 0.32), (44, 0.32), (43, 1.1)]):
        place(b, pan(I.brass(F(m), d, 0.55, r, kind="horn", fall=-120 if k == 3 else 0), 0.0), CUE["band"] - 0.9 + k * 0.36)
    ev(CUE["band"] - 0.9, "sad trombone 'wah wah wah waaah' ('band.')")
    room = make_ir(0.9, 11)
    return 0.8 * b + 0.25 * convolve_st(b, room)[:, :N]


# ================================================================ sound effects
def steps(b, r, t0, t1, rate, gain, width=0.6, scuff=0.6):
    """footfalls of dancers: `rate` steps/s, random timing, panned across the frame"""
    t = t0 + r.uniform(0, 0.1)
    while t < t1:
        place(b, pan(G.stroll_step(r, scuff) * gain * r.uniform(0.6, 1.0), r.uniform(-width, width)), t)
        t += r.exponential(1 / rate) if rate > 4 else 1 / rate * r.uniform(0.85, 1.15)


def murmur(dur, r, voices):
    out = np.zeros((2, ns(dur)))
    for v in range(voices):
        kind = r.uniform()
        base, scale = ((r.uniform(95, 140), r.uniform(0.95, 1.05)) if kind < 0.45 else (r.uniform(175, 235), r.uniform(1.12, 1.2)))
        y = G.babble(dur, r, base, scale, r.uniform(3.6, 4.8), r.uniform(0.55, 0.8), fmax=3400)
        out += pan(lp(y, r.uniform(2200, 3600), 1) * r.uniform(0.3, 1.0), r.uniform(-0.85, 0.85))
    return fades(out, 0.25, 0.6)


def yawn(r, base):
    """'aaah-mm' yawn: rising then long falling vowel, breathy"""
    d = r.uniform(1.0, 1.25); n = ns(d); t = np.arange(n) / SR
    f0 = base * G._track(n, [(0, 1.0), (0.25, 1.6), (d * 0.8, 0.9), (d, 0.75)], t)
    forms = G.vowel_track(n, [(0, "a"), (d * 0.6, "a"), (d * 0.85, "o"), (d, "U")])
    amp = np.clip(t / 0.08, 0, 1) * np.clip((d - t) / 0.2, 0, 1)
    return fades(G.vox(f0, forms, amp, r, 1.05, tilt=1.1, breath=0.45), 0.01, 0.05)


def build_sfx():
    b = np.zeros((2, N)); r = rng(2026)
    sh = lambda a, z: (cut(CUE[a]) if a != "0" else 0.0, cut(CUE[z]) if z != "END" else DUR)
    # ambience: birds by day, a warm breeze at sunset
    for a, z, golden in [("0", "collapseLine", 0), ("collapseLine", "thirty", 1), ("thirty", "believed", 0), ("believed", "finally", 1),
                         ("finally", "worst", 0), ("worst", "twist", 1), ("twist", "END", 0)]:
        t0, t1 = sh(a, z)
        amb = G.breeze(t1 - t0, r, 0.05 if golden else 0.03)
        if not golden: amb = amb + st(G.bird_chirps(t1 - t0, r, 0.4) * 0.25)
        place(b, fades(amb, 0.3, 0.3), t0)
    ev(0, "ambience: birds (day) / breeze (golden shots)")
    # Troffea alone (hook) then the crowd
    steps(b, r, 0.2, cut(CUE["dozens"]), 3.2, 0.5, 0.15)
    steps(b, r, cut(CUE["dozens"]), cut(CUE["setting"]), 28, 0.35, 0.9)
    place(b, murmur(cut(CUE["setting"]) - cut(CUE["dozens"]), r, 6) * 0.5, cut(CUE["dozens"]))
    ev(0.2, "dance steps: one woman -> a crowd")
    flash = G.whoosh(0.6, r, peak=0.45)
    place(b, st(flash) * 0.8, round(cut(CUE["setting"]) * FPS - 2) / FPS - 0.45); ev(cut(CUE["setting"]) - 0.1, "whoosh into the white flash")
    # worried townsfolk: low murmur; "scared" gasp
    t0, t1 = sh("but", "frau"); place(b, murmur(t1 - t0, r, 5) * 0.35, t0)
    # the door: footsteps out, then the first dance steps on "dance."; neighbours gasp on "No music."
    steps(b, r, CUE["frau"] + 0.6, CUE["dance"], 2.0, 0.45, 0.1, 0.3)
    steps(b, r, CUE["dance"], cut(CUE["collapseLine"]), 3.2, 0.55, 0.15)
    for k in range(2): place(b, pan(G.whoa(r) * 0.5, -0.5 + k), CUE["noMusic"] + 0.05 + 0.15 * k)
    ev(CUE["noMusic"], "neighbours gasp ('No music')")
    # collapse: thump + oof; then she gets up and dances on
    steps(b, r, cut(CUE["collapseLine"]), CUE["collapses"], 3.2, 0.55, 0.15)
    place(b, st(G.push_thump(r)) * 1.2, CUE["collapses"]); place(b, pan(G.oof(r, "oof", 230, 1.18) * 0.7, 0.1), CUE["collapses"] + 0.03)
    steps(b, r, CUE["gets"] + 0.1, cut(CUE["thirty"]), 3.2, 0.5, 0.15)
    ev(CUE["collapses"], "thump + oof (collapses)")
    # thirty neighbours: the steps thicken
    t0, t1 = sh("thirty", "council")
    for k in range(6): steps(b, r, t0 + k * (t1 - t0) / 8, t1, 3.2 * (k + 1), 0.25, 0.9)
    ev(t0, "steps thicken (thirty neighbours)")
    # council + doctors: indoor-ish murmur, distant dancing
    t0, t1 = sh("council", "stage"); place(b, murmur(t1 - t0, r, 4) * 0.25, t0); steps(b, r, t0, t1, 10, 0.12, 0.9)
    place(b, st(G.push_thump(r)) * 0.6, CUE["moreDancing"]); ev(CUE["moreDancing"], "kick thump ('more dancing')")
    # stage: crowd stomping in time with the jig, cheer
    t0, t1 = sh("stage", "historians")
    k = 0
    while t0 + k * BEAT / 2 < t1:
        for _ in range(3): place(b, pan(G.stroll_step(r, 0.3) * 0.3, r.uniform(-0.9, 0.9)), t0 + k * BEAT / 2 + r.uniform(-0.02, 0.02))
        k += 1
    place(b, murmur(t1 - t0, r, 10) * 0.5, t0); ev(t0, "crowd stomps on the beat + murmur (stage)")
    # explanation: crowd from above, yawns, the Saint Vitus shot
    t0, t1 = sh("historians", "ever"); steps(b, r, t0, t1, 30, 0.18, 0.9)
    for j in range(5): place(b, pan(yawn(r, [120, 210, 140, 230, 110][j]) * 0.6, -0.6 + j * 0.3), CUE["yawn"] + j * 0.95)
    ev(CUE["yawn"], "five yawns in a chain")
    t0, t1 = sh("believed", "finally"); steps(b, r, t0, t1, 24, 0.2, 0.9)
    # ban: gavel knock on "banned", the steps die away
    place(b, st(G.hammer_hit(r, 0.7)), CUE["banned"]); place(b, st(G.hammer_hit(r, 0.5)), CUE["banned"] + 0.32)
    steps(b, r, cut(CUE["finally"]), CUE["banned"], 14, 0.18, 0.9)
    ev(CUE["banned"], "gavel knock-knock ('banned')")
    # wagon: wheels rattle and creak, rolling away
    t0, t1 = sh("worst", "twist")
    n = ns(t1 - t0); env = np.linspace(1.0, 0.35, n)
    rat = G.rattle(t1 - t0, r, 18, env, heavy=True) * 0.35
    crk = sum(G.creak(0.6, r, 90, 140) * 0.18 for _ in range(1))
    place(b, widen(rat, r), t0)
    for k in range(int((t1 - t0) / 1.1)): place(b, pan(crk * (1 - k * 0.12), 0.2), t0 + 0.3 + k * 1.1)
    steps(b, r, t0, t1, 2.2, 0.35, 0.2, 0.2)   # the driver's footsteps
    ev(t0, "wagon wheels rattle + creak, rolling away")
    # twist: a few tired stomps while the band plays
    steps(b, r, cut(CUE["twist"]), CUE["butWe"], 4, 0.15, 0.8)
    return b


# ================================================================ voice + mix
def load_voice():
    x, sr = read_wav(os.path.join(ROOT, "voice/voice_v4.wav"))
    x = x[0] if x.ndim == 2 else x
    if sr != SR: x = signal.resample_poly(x, SR // 24000 if SR % 24000 == 0 else SR, 1 if SR % 24000 == 0 else sr)
    v = np.zeros(N); v[: min(N, len(x))] = x[: N]
    return st(v)


def speech_mask():
    m = np.zeros(N)
    for w in WORDS: m[ns(w["start"] - 0.05): ns(w["end"] + 0.1)] = 1
    k = ns(0.15); return np.convolve(m, np.ones(k) / k, "same")


def limiter(x, ceil_db=-1.8, look=0.005, rel=0.08):
    """look-ahead peak limiter: gain = min over +-look of (ceiling / peak), instant attack, smooth release"""
    from scipy.ndimage import minimum_filter1d
    c = dbg(ceil_db)
    need = np.minimum(1.0, c / np.maximum(np.max(np.abs(x), axis=0), 1e-9))
    g = minimum_filter1d(need, 2 * ns(look) + 1)
    out = np.empty_like(g); cur = 1.0; k = np.exp(-1 / (rel * SR))
    for i in range(len(g)):
        cur = g[i] if g[i] < cur else g[i] + (cur - g[i]) * k
        out[i] = cur
    return x * out


SECTIONS = ["0", "setting", "noMusic", "stage", "historians", "banned", "weddings", "worst", "twist", "END"]
MUSIC_LU = [-11, -12, -16, -7, -13, -26, -9, -12, -8]   # after the ban: only the room echo, kept low
SFX_LU = [-15, -20, -13, -15, -14, -16, -19, -14, -17]


def section_gain(x, voice, targets, ramp=0.08):
    """scale each section of x to (voice loudness + target LU) there, with short cross-ramps between sections"""
    edges = [0.0 if s == "0" else DUR if s == "END" else CUE[s] for s in SECTIONS]
    g = np.ones(N)
    for (a, b), tg in zip(zip(edges, edges[1:]), targets):
        i, j = ns(a), ns(b)
        cur, vl = integrated(x[:, i:j]), integrated(voice[:, i:j])
        if tg is None or not np.isfinite(cur) or not np.isfinite(vl): continue
        g[i:j] = dbg(np.clip(vl + tg - cur, -48, 24))
    k = ns(ramp); g = np.convolve(np.pad(g, (k, k), mode="edge"), np.ones(k) / k, "same")[k:-k]
    return x * g


def main():
    log("voice"); voice = load_voice()
    log("music"); music = build_music()
    log("sfx"); sfx = build_sfx()
    # per-section levels, LU relative to the voice in that section (bed ~ -10 = the skill's "+3 dB music";
    # SFX ~ 6 dB under the music, louder where the sound IS the joke: bare feet with no music, yawns, the gavel)
    mu = section_gain(music, voice, MUSIC_LU)
    mu *= dbg(-3.0 * speech_mask())                      # dip under speech
    fx = section_gain(sfx, voice, SFX_LU)
    mix = voice + mu + fx
    g = dbg(-15.0 - integrated(mix)); mix *= g; voice, mu, fx = voice * g, mu * g, fx * g
    log("limiter"); mix = limiter(mix)
    mix[:, -ns(0.3):] *= np.linspace(1, 0, ns(0.3))
    for name, x in [("mix", mix), ("stem_voice", voice), ("stem_music", mu), ("stem_sfx", fx)]: write_wav(os.path.join(OUT, name + ".wav"), x)
    rep = f"integrated {integrated(mix):.1f} LUFS, true peak {true_peak(mix):.1f} dBTP, length {mix.shape[1] / SR:.3f} s ({TOTAL} frames)"
    with open(os.path.join(OUT, "cues.md"), "w") as f:
        f.write("# Sound cues (Dancing Plague v4)\n\n" + rep + "\n\n| time (s) | event |\n|---|---|\n")
        for t, w in sorted(EVENTS): f.write(f"| {t:6.2f} | {w} |\n")
    log(rep)


if __name__ == "__main__":
    main()
